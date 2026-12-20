"""Per-user Windows listener for T3 attention notifications."""

import ipaddress
import json
import msvcrt
import os
import sys
from datetime import datetime
from pathlib import Path
from time import monotonic, sleep

from alerts import Alerts, STALE_SECONDS, quiet_now
from feed import Feed, FeedError
from events import Connection
from tv import TV, TVError

HOME = Path(os.environ["LOCALAPPDATA"]) / "T3WebOS"
ROOT = HOME / "companion"
STOP = ROOT / "stop"


def timestamp():
    return datetime.now().astimezone().isoformat(timespec="seconds")


def status(data, state):
    data.update(state=state, updated=timestamp())
    temp = ROOT / "status.tmp"
    try:
        temp.write_text(json.dumps(data))
        temp.replace(ROOT / "status.json")
    except OSError:
        pass  # A locked file or full disk must not interrupt the live feed.


def deliver(tv, message, data):
    try:
        tv.toast(message)
        data["accepted"] += 1
        result = "Accepted"
    except TVError as exc:
        result = str(exc)
    except Exception as exc:
        # A timeout may mean the acknowledgement was lost. Never replay a toast.
        result = "Unconfirmed (" + type(exc).__name__ + ")"
    data.update(lastToast=result, lastAttempt=timestamp())


def listen(feed, tv, hours, groups=("attention",)):
    data = dict(pid=os.getpid(), started=timestamp(), accepted=0, quietHours=hours, events=groups)
    alerts = Alerts(groups)
    connection = Connection() if "offline" in alerts.enabled else None
    delay = 2
    last_live = 0
    while not STOP.exists():
        status(data, "Connecting")
        try:
            feed.authorize()
            threads = feed.threads()
            now = monotonic()
            if now - last_live >= STALE_SECONDS:
                alerts = Alerts(groups)
            alerts.snapshot(threads, now, quiet_now(hours))
            del threads
            heartbeat = 0
            for items in feed.stream(STOP.exists):
                delay = 2
                last_live = monotonic()
                silent = quiet_now(hours)
                if connection and (message := connection.change(True, last_live, silent)):
                    deliver(tv, message, data)
                for item in items:
                    alerts.event(item, last_live, silent)
                if alerts.due(last_live, silent):
                    # Confirm outstanding work before interrupting the viewer.
                    alerts.snapshot(feed.threads(), monotonic(), quiet_now(hours))
                    count = alerts.take(monotonic(), quiet_now(hours))
                    if count and not STOP.exists():
                        deliver(tv, alerts.message, data)
                        heartbeat = 0
                if monotonic() >= heartbeat:
                    status(data, "Live")
                    heartbeat = monotonic() + 15
        except Exception as exc:
            # Raw errors may contain ticket URLs or private shell data.
            reason = str(exc) if isinstance(exc, FeedError) else type(exc).__name__
            if connection and not STOP.exists() and (message := connection.change(False, monotonic(), quiet_now(hours))):
                deliver(tv, message, data)
            status(data, "Retrying - " + reason)
            for _ in range(delay):
                if STOP.exists():
                    break
                sleep(1)
            delay = min(delay * 2, 60)
    status(data, "Stopped")


def main():
    if len(sys.argv) == 3 and sys.argv[1] == "pair":
        tv = TV(str(ipaddress.IPv4Address(sys.argv[2])), HOME)
        with tv.connect() as ws:
            tv.register(ws, pair=True)
        return

    config = json.loads((ROOT / "settings.json").read_text(encoding="utf-8-sig"))
    tv = TV(str(ipaddress.IPv4Address(config["tv"])), HOME)
    if sys.argv[1:] == ["test"]:
        tv.toast("T3 Code  |  Notification companion ready")
        return

    with (ROOT / "listener.lock").open("a+b") as lock:
        lock.seek(0)
        try:
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        except OSError:
            return  # Already running in this Windows account.
        groups = config.get("events", ["attention"])
        feed = Feed(config["port"], include_agents=bool({"agents", "all"}.intersection(groups)))
        listen(feed, tv, config["quiet"], groups)


if __name__ == "__main__":
    try:
        main()
    except TVError as error:
        sys.exit(str(error))
    except Exception as error:
        sys.exit("Companion failed (" + type(error).__name__ + ")")
