"""Alert policy. Keep enabled signal identities in memory, never conversation content."""

from collections import OrderedDict
from datetime import datetime, timezone

from events import GROUPS, LABELS, REQUESTS, RUNS, signals, summary

GROUP_SECONDS = 5
COOLDOWN_SECONDS = 30
STALE_SECONDS = 90


def quiet_now(hours, now=None):
    if not hours:
        return False
    start, end = hours.split("-")
    clock = (now or datetime.now()).strftime("%H:%M")
    if start < end:
        return start <= clock < end
    return clock >= start or clock < end


def toast_text(count):
    if count == 1:
        return "T3 Code  |  A thread needs your input"
    return f"T3 Code  |  {count} threads need your input"


class Alerts:
    def __init__(self, groups=("attention",)):
        self.enabled = set(LABELS) if "all" in groups else set().union(*(GROUPS[g] for g in groups))
        self.message = None
        self.current = {}
        self.seen = OrderedDict()
        self.pending = {}
        self.next_allowed = 0
        self.started = False
        self.baseline = datetime.now(timezone.utc)

    def update(self, thread, now, silent=False):
        tid = thread["id"]
        flags = {flag for flag in signals(thread) if flag[0] in self.enabled}
        known = tid in self.current
        old = self.current.get(tid, set())
        for kind, value in flags - old:
            identity = (tid, kind, value)
            if kind in {"created", "fork"}:
                # Older settled threads can appear for the first time on resume.
                if known or not self.started:
                    continue
                try:
                    if datetime.fromisoformat(value) < self.baseline:
                        continue
                except (TypeError, ValueError):
                    continue  # No trustworthy creation timestamp.
            if (kind in GROUPS["changes"] and kind not in {"created", "fork"} or kind == "drained") and not old:
                continue
            if kind == "guests":
                # The shell supplies counts, not guest message IDs.
                if any(k == kind and n >= value for k, n in old):
                    continue
            elif kind in REQUESTS or kind in RUNS or kind in GROUPS["agents"] or kind in {"plan", "created", "fork"}:
                if identity in self.seen:
                    continue
                self.seen[identity] = None
                if len(self.seen) > 8192:
                    self.seen.popitem(last=False)
            if self.started and not silent:
                self.pending[identity] = now

        self.current[tid] = flags
        for kind, value in old - flags:
            self.pending.pop((tid, kind, value), None)

    def remove(self, tid):
        for kind, value in self.current.pop(tid, set()):
            self.pending.pop((tid, kind, value), None)

    def snapshot(self, threads, now, silent=False):
        # Only REST snapshots are complete. Stream snapshots can be partial.
        keep = set()
        for thread in threads:
            keep.add(thread["id"])
            self.update(thread, now, silent)
        for tid in self.current.keys() - keep:
            self.remove(tid)
        self.started = True

    def event(self, item, now, silent=False):
        kind = item.get("kind")
        if kind == "thread.updated":
            thread = item["thread"]
            if item.get("location") == "archive":
                return self.remove(thread["id"])
            self.update(thread, now, silent)
        elif kind == "thread.removed":
            self.remove(item["threadId"])
        elif kind == "snapshot":
            for thread in item["snapshot"]["threads"]:
                self.update(thread, now, silent)

    def due(self, now, silent=False):
        if silent:
            self.pending.clear()
        self.pending = {k: at for k, at in self.pending.items() if now - at < STALE_SECONDS}
        return bool(self.pending and now >= self.next_allowed
                    and now - min(self.pending.values()) >= GROUP_SECONDS)

    def take(self, now, silent=False):
        if not self.due(now, silent):
            return 0
        count = len({tid for tid, _, _ in self.pending})
        self.message = toast_text(count) if self.enabled == set(GROUPS["attention"]) else summary(self.pending)
        self.pending.clear()
        self.next_allowed = now + COOLDOWN_SECONDS
        return count
