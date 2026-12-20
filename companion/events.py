"""Only static labels and counts can cross the TV boundary. Order is priority."""

GROUPS = {
    "connection": {"offline": "T3 connection lost", "online": "T3 connection restored"},
    "attention": {
        "question": "Question waiting", "command": "Command approval",
        "file-read": "File read approval", "file-change": "File change approval",
        "permission": "Permission request", "mcp-elicitation": "App request",
        "request": "Input needed", "plan": "Plan ready", "guests": "Guest message",
    },
    "problems": {
        "failed": "Run failed", "interrupted": "Run interrupted", "cancelled": "Run cancelled",
        "limit": "Usage limit reached", "error": "Thread error", "waiting": "Run waiting",
        "blocked": "Waiting for another thread",
    },
    "agents": {
        "agent-failed": "Agent failed", "agent-waiting": "Agent waiting",
        "agent-interrupted": "Agent interrupted", "agent-cancelled": "Agent cancelled",
        "agent-completed": "Agent finished", "agent-running": "Agent started",
        "agent-queued": "Agent queued",
    },
    "work": {
        "completed": "Run finished", "running": "Run started", "queued": "Run queued",
        "preparing": "Preparing workspace", "starting": "Run starting",
        "stopping": "Stop requested", "rolled_back": "Run rolled back",
        "recovery": "Limit recovery scheduled",
    },
    "background": {
        "subagent": "Agent task pending", "command-task": "Background command pending",
        "monitor": "Monitor pending", "background_task": "Background job pending",
        "drained": "Background tasks cleared",
    },
    "changes": {
        "created": "New thread", "fork": "Thread forked", "model": "Model changed",
        "mode": "Interaction mode changed", "runtime": "Runtime mode changed",
        "pinned": "Thread pinned", "unpinned": "Thread unpinned",
        "branch": "Branch changed", "snoozed": "Thread snoozed", "awake": "Snooze cleared",
        "goal": "Goal updated", "pr": "Pull request linked",
        "pr-merged": "Pull request merged", "pr-closed": "Pull request closed",
        "pr-ready": "Pull request ready for review", "pr-draft": "Pull request draft",
    },
}
LABELS = {name: label for group in GROUPS.values() for name, label in group.items()}
REQUESTS = set(GROUPS["attention"]) - {"guests", "plan"}
RUNS = {"queued", "preparing", "starting", "running", "waiting", "completed",
        "failed", "interrupted", "cancelled", "rolled_back"}


def signals(t):
    override = t.get("settledOverride")
    settled = override == "settled" if override is not None else t.get("settledAt") is not None
    if settled or t.get("archivedAt") or t.get("deletedAt"):
        return set()

    run = t.get("activeRunId") or t.get("latestRunId")
    flags = set()
    request = t.get("pendingRuntimeRequest")
    if request and request.get("kind") not in {"auth_refresh", "dynamic_tool_call"}:
        kind = request.get("kind")
        if kind == "user_input":
            kind = "question"
        flags.add((kind if kind in REQUESTS else "request", request["id"]))
    if t.get("hasActionableProposedPlan"):
        flags.add(("plan", t.get("latestRunId")))
    if t.get("pendingGuestMessageCount"):
        flags.add(("guests", t["pendingGuestMessageCount"]))

    relation = (t.get("lineage") or {}).get("relationshipToParent")
    status = t.get("status")
    if status in RUNS and run:
        kind = "agent-" + status if relation == "subagent" else status
        if kind in LABELS:
            flags.add((kind, run))
    for field, name in [("blockedOnThreadWait", "blocked"), ("latestRunStopRequested", "stopping"),
                        ("lastError", "error"), ("usageLimitResetAt", "limit"),
                        ("limitRecovery", "recovery")]:
        if t.get(field):
            flags.add((name, run))
    tasks = t.get("pendingBackgroundTasks") or []
    for task in tasks:
        kind = task.get("kind")
        if kind == "command":
            kind = "command-task"
        if kind in GROUPS["background"]:
            flags.add((kind, task.get("taskId")))
    if not tasks:
        flags.add(("drained", None))

    flags.add(("fork" if relation == "fork" else "created", t.get("createdAt")))
    flags.add(("pinned" if t.get("pinnedAt") else "unpinned", None))
    flags.add(("snoozed" if t.get("snoozedUntil") else "awake", None))
    model = t.get("modelSelection") or {}
    flags.add(("model", (model.get("instanceId"), model.get("model"))))
    flags.add(("mode", t.get("interactionMode")))
    flags.add(("runtime", t.get("runtimeMode")))
    flags.add(("branch", t.get("branch")))
    flags.add(("goal", (t.get("goal") or {}).get("status")))
    for pr in t.get("pullRequests") or []:
        ref = pr.get("url")
        flags.add(("pr", ref))
        snapshot = pr.get("snapshot") or {}
        if snapshot:
            kind = "pr-merged" if snapshot.get("mergedAt") else "pr-closed" if snapshot.get("closedAt") else (
                "pr-draft" if snapshot.get("isDraft") else "pr-ready")
            flags.add((kind, ref))
    return flags


def summary(pending):
    counts = {}
    for tid, kind, _ in pending:
        counts.setdefault(kind, set()).add(tid)
    parts = [LABELS[k] + (f" ×{len(counts[k])}" if len(counts[k]) > 1 else "")
             for k in LABELS if k in counts]
    return "T3 Code  |  " + " · ".join(parts[:3]) + (f" · +{len(parts)-3} more" if len(parts) > 3 else "")


class Connection:
    """Report an established feed dropping, never a slow Windows startup."""
    def __init__(self):
        self.last_live = None
        self.reported = False

    def change(self, live, now, quiet):
        if live:
            self.last_live = now
            restore = self.reported
            self.reported = False
            if restore and not quiet:
                return "T3 Code  |  " + LABELS["online"]
        elif self.last_live is not None and now - self.last_live >= 60 and not self.reported:
            self.last_live = None
            if not quiet:
                self.reported = True
                return "T3 Code  |  " + LABELS["offline"]
