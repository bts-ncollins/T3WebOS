"""Local T3 shell subscription. Never request conversation projections."""

import http.client
import json
import subprocess
from pathlib import Path
from time import monotonic
from urllib.parse import urlencode

from websockets.sync.client import connect


class FeedError(Exception):
    """A fixed message safe to display in the local status file."""


class Feed:
    def __init__(self, port, include_agents=False):
        self.omit_idle = not include_agents
        self.port = port
        self.token = None
        self.renew_at = 0

    def authorize(self):
        if self.token and monotonic() < self.renew_at:
            return
        result = subprocess.run(
            ["cmd.exe", "/d", "/c", "t3.cmd auth session issue --scope orchestration:read "
             "--ttl 1d --label T3WebOS-Notifications --token-only"],
            cwd=Path.home() / ".t3" / "bin", capture_output=True, text=True,
            creationflags=subprocess.CREATE_NO_WINDOW, timeout=25,
        )
        if result.returncode or len(result.stdout.split()) != 1:
            raise FeedError("Check the T3 CLI")
        self.token = result.stdout.strip()
        self.renew_at = monotonic() + 23 * 3600

    def api(self, path, post=False):
        headers = {"authorization": "Bearer " + self.token, "x-t3-orchestration-protocol": "2"}
        if post:
            headers["content-type"] = "application/json"
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        try:
            conn.request("POST" if post else "GET", "/api/" + path, "{}" if post else None, headers)
            response = conn.getresponse()
            if response.status != 200:
                if response.status == 401:
                    # A T3 restart can invalidate a still-unexpired session.
                    self.token = None
                raise FeedError(f"T3 HTTP {response.status}")
            return json.load(response)
        finally:
            conn.close()

    def threads(self):
        return self.api("orchestration/shell?omitOlderSettled=1" + ("&omitIdleSubagents=1" if self.omit_idle else ""))["threads"]

    def stream(self, stop):
        ticket = self.api("auth/websocket-ticket", post=True)["ticket"]
        query = urlencode({"wsTicket": ticket, "orchestrationProtocol": "2",
                           "clientSurface": "mobile", "clientDeviceType": "mobile",
                           "connectionMethod": "direct"})
        with connect(f"ws://127.0.0.1:{self.port}/ws?{query}", proxy=None, max_size=16 << 20,
                     open_timeout=8, close_timeout=1) as ws:
            ws.send(json.dumps({
                "_tag": "Request", "id": "1", "tag": "orchestration.subscribeShell",
                "payload": {"omitIdleSubagents": self.omit_idle, "omitOlderSettled": True}, "headers": [],
            }))
            first = True
            deadline = monotonic() + 15
            while not stop() and monotonic() < self.renew_at:
                try:
                    frame = json.loads(ws.recv(timeout=1))
                except TimeoutError:
                    if first:
                        if monotonic() > deadline:
                            raise FeedError("No shell snapshot")
                        continue
                    yield []
                    continue
                if frame["_tag"] == "Exit":
                    raise FeedError("Subscription ended")
                if frame["_tag"] == "Chunk":
                    ws.send(json.dumps({"_tag": "Ack", "requestId": "1"}))
                    first = False
                    yield frame["values"]
