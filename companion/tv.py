"""LG remote controller restricted to informational system toasts."""

import hashlib
import json
import ssl
import subprocess

from websockets.sync.client import connect


class TVError(Exception):
    """Safe to display in status. Never include a response or credentials."""


def protect(value, encrypt):
    script = '$ErrorActionPreference="Stop";$v=[Console]::In.ReadToEnd();'
    if encrypt:
        script += "ConvertFrom-SecureString (ConvertTo-SecureString $v -AsPlainText -Force)"
    else:
        script += "ConvertFrom-SecureString (ConvertTo-SecureString $v) -AsPlainText"
    result = subprocess.run(
        ["pwsh.exe", "-NoProfile", "-NonInteractive", "-Command", script],
        input=value, text=True, capture_output=True, timeout=15,
        creationflags=subprocess.CREATE_NO_WINDOW,
    )
    if result.returncode:
        raise TVError("Windows credential storage failed")
    return result.stdout.strip()


class TV:
    def __init__(self, host, folder):
        self.host = host
        self.store = folder / (host + ".dpapi")
        self.cached = None

    def connect(self):
        # LG uses a self-signed certificate. Check the paired fingerprint
        # in register() before transmitting anything from the key store.
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE
        return connect(f"wss://{self.host}:3001", ssl=ctx, proxy=None,
                       open_timeout=5, close_timeout=1, ping_interval=None)

    def register(self, ws, pair=False):
        cert = hashlib.sha256(ws.socket.getpeercert(binary_form=True)).hexdigest()
        payload = {
            "forcePairing": False, "pairingType": "PROMPT",
            "manifest": {"manifestVersion": 1, "appVersion": "0.10.1",
                         "permissions": ["WRITE_NOTIFICATION_TOAST"]},
        }
        if self.store.exists():
            # Reuse the decrypted record only while the encrypted file is unchanged.
            encrypted = self.store.read_text()
            if not self.cached or self.cached[0] != encrypted:
                self.cached = (encrypted, json.loads(protect(encrypted, False)))
            saved = self.cached[1]
            if cert != saved["cert"]:
                self.cached = None
                raise TVError("TV certificate changed")
            payload["client-key"] = saved["key"]
        else:
            self.cached = None
            if not pair:
                raise TVError("Pair the TV first")

        ws.send(json.dumps({"type": "register", "id": "join", "payload": payload}))
        for _ in range(3):
            reply = json.loads(ws.recv(timeout=65 if pair else 5))
            if reply.get("type") == "registered":
                key = reply.get("payload", {}).get("client-key")
                if key and key != payload.get("client-key"):
                    encrypted = protect(json.dumps({"key": key, "cert": cert}), True)
                    temp = self.store.with_suffix(".tmp")
                    temp.write_text(encrypted)
                    temp.replace(self.store)
                    self.cached = None
                if self.store.exists():
                    return
            if not pair or reply.get("type") != "response":
                break
        self.cached = None
        raise TVError("TV registration declined")

    def toast(self, message):
        with self.connect() as ws:
            self.register(ws)
            ws.send(json.dumps({
                "id": "toast", "type": "request",
                "uri": "ssap://system.notifications/createToast",
                "payload": {"message": message},
            }))
            reply = json.loads(ws.recv(timeout=5))
            if (reply.get("id") != "toast" or reply.get("type") != "response"
                    or reply.get("payload", {}).get("returnValue") is not True):
                raise TVError("Toast not confirmed")
