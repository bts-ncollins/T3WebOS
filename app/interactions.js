'use strict';

function isSettled(t) {
  return t.settledOverride != null ? t.settledOverride === 'settled' : t.settledAt != null;
}

// Keep the shell's attention signal separate from the detailed projection.
// Only the latter contains enough information to offer a decision.
function needsInput(t) {
  return (
    !isSettled(t) && !!(t.pendingRuntimeRequest || t.hasActionableProposedPlan || t.pendingGuestMessageCount)
  );
}

const approvalKinds = new Map([
  ['command', 'Run a command'],
  ['file-read', 'Read files'],
  ['file-change', 'Change files'],
  ['permission', 'Grant permission'],
  ['mcp-elicitation', 'App request'],
]);
const decisions = {
  accept: 'Allow once',
  acceptForSession: 'Allow this session',
  acceptAlways: 'Always allow',
  decline: 'Decline',
  cancel: 'Cancel request',
};
const requestStatus = new Map([
  ['secret_request', 'secretStatus'],
  ['feedback_request', 'feedbackStatus'],
  ['handoff_request', 'handoffStatus'],
  ['link_request', 'linkStatus'],
]);

function interactionState(projection, shell) {
  const {
    thread,
    runs = [],
    messages = [],
    runtimeRequests = [],
    plans = [],
    turnItems = [],
    visibleTurnItems = [],
  } = projection;
  if (!thread || thread.id !== shell.id || thread.deletedAt || thread.archivedAt)
    throw Error('Thread unavailable. Choose another thread.');
  const items = new Map();
  for (const item of [...turnItems, ...visibleTurnItems.map((v) => v.item)])
    if (item) items.set(item.id, item);
  const all = [...items.values()];
  const requests = runtimeRequests
    .filter((r) => r.status === 'pending')
    .map((r) => ({
      ...r,
      item: all.find(
        (i) => i.requestId === r.id && ['approval_request', 'user_input_request'].includes(i.type),
      ),
    }));
  const special = all.filter((i) => requestStatus.has(i.type) && i[requestStatus.get(i.type)] === 'pending');
  const guests = thread.guestShare?.messages.filter((g) => g.status === 'pending') || [];
  const plan = plans.find((p) => p.kind === 'proposed_plan' && p.status === 'active');
  const proposal = all.find((i) => i.type === 'proposed_plan' && i.planId === plan?.id && !i.streaming);
  const active = runs.find((r) => ['preparing', 'starting', 'running', 'waiting'].includes(r.status));
  const queue = runs
    .filter((r) => r.status === 'queued')
    .sort((a, b) => a.queuePosition - b.queuePosition)
    .map((r) => ({ ...r, message: messages.find((m) => m.id === r.userMessageId) }));
  const conversations = new Map();
  for (const item of all) {
    if (item.type === 'subagent' && item.subagentId)
      conversations.set(item.subagentId, { ...item, id: item.subagentId });
  }
  for (const agent of projection.subagents || []) {
    const prior = conversations.get(agent.id);
    conversations.set(agent.id, { ...prior, ...agent, childThreadId: agent.childThreadId || prior?.childThreadId });
  }
  const children = new Set([...conversations.values()].map(a => a.childThreadId));
  for (const task of shell.pendingBackgroundTasks || []) {
    if (task.kind === 'subagent' && task.childThreadId && !children.has(task.childThreadId)) {
      children.add(task.childThreadId);
      conversations.set(task.taskId, { id: task.taskId, childThreadId: task.childThreadId,
        remoteChild: task.remoteChild, title: task.description, status: 'pending' });
    }
  }
  const agents = (projection.subagents || []).filter(
    (a) => a.runId && ['running', 'pending', 'waiting'].includes(a.status),
  );
  for (const item of all) {
    if (
      item.type === 'subagent' &&
      item.status === 'running' &&
      item.runId === active?.id &&
      !(projection.subagents || []).some((a) => a.id === item.subagentId)
    )
      agents.push({ ...item, id: item.subagentId });
  }
  const latest = runs.reduce((last, r) => (!last || r.ordinal > last.ordinal ? r : last), null);
  // Shell and detail updates can arrive in either order. Hide requests locally
  // as soon as either reports settlement, without responding to the provider.
  const settled = isSettled(thread) || isSettled(shell);
  return {
    thread,
    settled,
    requests: settled ? [] : requests,
    special: settled ? [] : special,
    guests: settled ? [] : guests,
    active,
    queue,
    agents,
    conversations: [...conversations.values()].sort((a,b) =>
      Number(['running','pending','waiting'].includes(b.status)) - Number(['running','pending','waiting'].includes(a.status)) ||
      String(b.startedAt || '').localeCompare(a.startedAt || '')),
    latest,
    plan:
      !settled && plan && shell.hasActionableProposedPlan
        ? { ...plan, markdown: proposal?.markdown || plan.markdown }
        : null,
  };
}

async function getInteractionState(shell) {
  const path = 'orchestration/threads/' + encodeURIComponent(shell.id);
  const { projection, hasMoreHistory } = await api(path + '/bounded?compactTurnItems=1');
  let state = interactionState(projection, shell);
  // Old pending questions and long plans can fall outside the compact history.
  if (
    state.requests.some((r) => !r.item) ||
    state.queue.some((q) => !q.message || q.message.textOmitted) ||
    (!state.settled && shell.hasActionableProposedPlan && !state.plan?.markdown) ||
    (!state.settled &&
      hasMoreHistory &&
      shell.pendingRuntimeRequest &&
      ![...state.requests, ...state.special].some((r) => r.id === shell.pendingRuntimeRequest.id))
  ) {
    state = interactionState((await api(path)).projection, shell);
  }
  const runId = state.thread.workflowRun?.runId;
  if (state.special.some((item) => item.type === 'handoff_request') && canOperate()) {
    try {
      const { options } = await operate({ threadId: shell.id }, 'threadHandoff.options');
      state.destinations = options.filter((option) => !option.reason);
    } catch {
      state.destinations = [];
    }
  }
  if (runId && canOperate()) {
    try {
      const { run, questions = [] } = await operate({ runId }, 'workflows.get');
      state.workflow = {
        runId,
        status: run.status,
        title: run.title,
        questions: state.settled ? [] : questions.filter((q) => q.runId === runId),
      };
    } catch {
      state.workflowUnavailable = true;
    }
  }
  return state;
}

function answerQuestions(fields) {
  const answers = Object.create(null),
    lines = [];
  for (const { question: q, picks, custom } of fields) {
    const free = custom?.value.trim();
    const values = [...picks].map((o) => o.value ?? o.label);
    const labels = [...picks].map((o) => o.label);
    if (free) {
      values.push(free);
      labels.push(free);
    }
    const min = q.minSelections ?? (q.required === false ? 0 : 1);
    if (values.length < min || (!q.multiSelect && values.length > 1))
      throw Error(q.header + ' · ' + (q.multiSelect ? 'Choose at least ' + min : 'Give one answer'));
    if (values.length || q.multiSelect) answers[q.id] = q.multiSelect ? values : values[0];
    lines.push(q.question + '\n' + (labels.join(' · ') || 'Skipped'));
  }
  return { answers, summary: lines.join('\n\n') };
}

function actionId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join(
    '',
  );
}
const author = { createdBy: 'user', creationSource: 'mobile' };
function dispatchMessage(text, mode, active, extras = {}) {
  const targeted = mode === 'steer_active' || mode === 'restart_active';
  return {
    type: 'message.dispatch',
    messageId: actionId(),
    text,
    attachments: [],
    ...author,
    dispatchMode: { type: mode, ...(targeted ? { targetRunId: active.id } : {}) },
    ...(mode === 'queue_after_active' ? { explicitQueue: true } : {}),
    ...extras,
  };
}

// Exclude streaming text and timestamps. A new answer, target or queue must
// invalidate the review even when another client changed it while we typed.
function actionVersion(s) {
  return JSON.stringify([
    s.thread.id,
    s.thread.projectId,
    s.thread.title,
    s.thread.runtimeMode,
    s.thread.interactionMode,
    s.thread.modelSelection,
    s.settled,
    s.thread.pinnedAt,
    s.thread.settledAt,
    s.thread.snoozedUntil,
    s.thread.handoff,
    s.active?.id,
    s.latest?.id,
    s.latest?.status,
    s.queue.map((q) => [q.id, q.queueHeld, q.message?.text]),
    s.requests.map((r) => [r.id, r.responseCapability, r.item]),
    s.plan,
    s.guests,
    s.special,
    s.destinations,
    s.workflow,
    s.agents.map((a) => [a.id, a.runId]),
  ]);
}
