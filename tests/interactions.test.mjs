import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../app/interactions.js', import.meta.url), 'utf8');
const client = readFileSync(new URL('../app/client.js', import.meta.url), 'utf8');
const { interactionState, answerQuestions, dispatchMessage, actionVersion, needsInput } = runInNewContext(
  source + '\n({interactionState,answerQuestions,dispatchMessage,actionVersion,needsInput})',
  { crypto },
);
const thread = { id: 't', hasActionableProposedPlan: true };
test('agent links merge turn items, projected agents and background tasks without duplicate readers', () => {
  const projection = {
    thread,
    turnItems: [{ id: 'i', type: 'subagent', subagentId: 'a', childThreadId: 'child' }],
    subagents: [{ id: 'a', status: 'completed', title: 'First' }],
  };
  const pendingBackgroundTasks = ['child', 'other', 'other'].map((childThreadId, i) => ({
    kind: 'subagent', taskId: 'task-' + i, childThreadId, remoteChild: true,
  }));
  const { conversations } = interactionState(projection, { ...thread, pendingBackgroundTasks });
  assert.deepEqual(Array.from(conversations, agent => agent.childThreadId), ['other', 'child']);
  assert.equal(conversations[0].remoteChild, true);
  assert.equal(conversations[1].title, 'First');
});

test('settlement suppresses attention without hiding a completed thread that still needs input', () => {
  for (const flag of [
    { pendingRuntimeRequest: { id: 'r' } },
    { hasActionableProposedPlan: true },
    { pendingGuestMessageCount: 1 },
  ]) {
    assert.equal(needsInput({ ...flag, status: 'completed' }), true);
    assert.equal(needsInput({ ...flag, settledOverride: 'settled' }), false);
    assert.equal(needsInput({ ...flag, settledAt: '2026-12-20T12:00:00Z' }), false);
    assert.equal(needsInput({ ...flag, settledOverride: 'active', settledAt: null }), true);
  }
});

test('either shell or projection settlement hides every pending request and invalidates review', async () => {
  const projection = {
    thread: { ...thread, workflowRun: { runId: 'flow' }, guestShare: { messages: [{ status: 'pending' }] } },
    runtimeRequests: [{ id: 'approval', status: 'pending' }],
    plans: [{ id: 'plan', kind: 'proposed_plan', status: 'active', markdown: 'Implement' }],
    turnItems: [{ id: 'special', type: 'handoff_request', handoffStatus: 'pending' }],
  };
  const active = actionVersion(interactionState(projection, thread));
  for (const sourceOfSettlement of ['shell', 'projection']) {
    const shell = { ...thread, pendingRuntimeRequest: { id: 'approval' } };
    const data = structuredClone(projection);
    (sourceOfSettlement === 'shell' ? shell : data.thread).settledOverride = 'settled';
    const { getInteractionState } = runInNewContext(source + '\n({getInteractionState})', {
      api: async (path) => {
        assert.match(path, /bounded/);
        return { projection: data, hasMoreHistory: true };
      },
      canOperate: () => true,
      operate: async (_args, method) => {
        assert.equal(method, 'workflows.get');
        return { run: { status: 'waiting' }, questions: [{ runId: 'flow' }] };
      },
    });
    const state = await getInteractionState(shell);
    assert.notEqual(actionVersion(state), active);
    assert.equal(state.settled, true);
    assert.equal(state.plan, null);
    assert.equal(
      state.requests.length + state.guests.length + state.special.length + state.workflow.questions.length,
      0,
    );
    assert.equal(data.runtimeRequests[0].status, 'pending');
  }
});

test('merge compact and full items, skip resolved requests and preserve the reviewed plan', () => {
  const question = { id: 'q', type: 'user_input_request', requestId: 'one' };
  const approval = { id: 'a', type: 'approval_request', requestId: 'two' };
  const projection = {
    thread,
    turnItems: [question],
    visibleTurnItems: [
      question,
      approval,
      { id: 'detail', type: 'proposed_plan', planId: 'p', markdown: 'Full plan' },
      { id: 'secret', type: 'secret_request', secretStatus: 'pending' },
      { id: 'link', type: 'link_request', linkStatus: 'linked' },
    ].map((item) => ({ item })),
    runtimeRequests: ['one', 'two', 'old'].map((id) => ({
      id,
      status: id === 'old' ? 'resolved' : 'pending',
    })),
    plans: [{ id: 'p', kind: 'proposed_plan', status: 'active', markdown: '' }],
  };
  const state = interactionState(projection, thread);
  assert.equal(state.requests.length, 2);
  assert.equal(state.requests[1].item, approval);
  assert.equal(state.plan.markdown, 'Full plan');
  assert.equal(state.special.length, 1);
  const before = actionVersion(state);
  question.questions = ['Updated'];
  assert.notEqual(before, actionVersion(interactionState(projection, thread)));
  assert.throws(() => interactionState(projection, { id: 'wrong' }), /unavailable/);
});

test('structured answers use option values, enforce minima, preserve optional skips and allow custom choices', () => {
  const multiple = {
    question: { id: 'a', header: 'Fruits', question: 'Choose', multiSelect: true, minSelections: 2 },
    picks: new Set([{ label: 'Apple', value: 'fruit-a' }]),
  };
  assert.throws(() => answerQuestions([multiple]), /at least 2/);
  multiple.custom = { value: '  Pear ' };
  const { answers } = answerQuestions([
    multiple,
    { question: { id: 'skip', required: false }, picks: [] },
    { question: { id: '__proto__' }, picks: [{ label: 'Other' }] },
  ]);
  assert.deepEqual([...answers.a], ['fruit-a', 'Pear']);
  assert.equal('skip' in answers, false);
  assert.equal(answers.__proto__, 'Other');
});

test('steer and restart carry a specific run, queue uses explicitQueue and all sends get unique IDs', () => {
  const active = { id: 'run' };
  const ids = new Set();
  for (const mode of ['start_immediately', 'queue_after_active', 'steer_active', 'restart_active']) {
    const message = dispatchMessage('text', mode, active);
    ids.add(message.messageId);
    assert.equal(
      message.dispatchMode.targetRunId,
      mode.endsWith('_active') && mode !== 'queue_after_active' ? 'run' : undefined,
    );
    assert.equal(!!message.explicitQueue, mode === 'queue_after_active');
  }
  assert.equal(ids.size, 4);
});

test('retrieve older request details when the compact view is missing the matching item', async () => {
  const paths = [];
  const { getInteractionState } = runInNewContext(source + '\n({getInteractionState})', {
    api: async (path) => {
      paths.push(path);
      return {
        projection: {
          thread,
          runtimeRequests: [{ id: 'a', status: 'pending' }],
          turnItems: paths.length === 1 ? [] : [{ id: 'i', type: 'approval_request', requestId: 'a' }],
        },
      };
    },
  });
  const state = await getInteractionState(thread);
  assert.equal(state.requests[0].item.id, 'i');
  assert.equal(paths.length, 2);
});

test('pairing scopes are exact, read sessions cannot send and an ambiguous write is never retried', async () => {
  const storage = new Map([['t3-c4-read', 'legacy']]);
  let scope = 'orchestration:read settings:write';
  const sent = [];
  let result = 'drop';
  class Socket {
    constructor() {
      queueMicrotask(() => this.onopen());
    }
    close() {}
    send(frame) {
      sent.push(JSON.parse(frame));
      if (result === 'drop') this.onclose();
      else
        this.onmessage({
          data: JSON.stringify({
            _tag: 'Exit',
            requestId: '1',
            exit: { _tag: result, value: { sequence: 42 } },
          }),
        });
    }
  }
  const { pair, canOperate, operate } = runInNewContext(client + '\n({pair,canOperate,operate})', {
    crypto,
    URLSearchParams,
    AbortSignal,
    setTimeout,
    clearTimeout,
    document: { hidden: false },
    WebSocket: Socket,
    localStorage: {
      getItem: (k) => storage.get(k),
      setItem: (k, v) => storage.set(k, v),
      removeItem: (k) => storage.delete(k),
    },
    fetch: async () => ({
      ok: true,
      json: async () => ({ scope, access_token: 'demo', ticket: 'demo-ticket' }),
    }),
  });
  assert.equal(canOperate(), false);
  await assert.rejects(pair('code'), /pairing code/);
  assert.equal(storage.get('t3-c4-read'), 'legacy');
  await assert.rejects(operate({}), /Pair/);
  assert.equal(sent.length, 0);
  scope = 'orchestration:operate orchestration:read';
  await pair('code');
  assert.equal(canOperate(), true);
  assert.equal(storage.has('t3-c4-read'), false);
  await assert.rejects(operate({ type: 'thread.pin' }), /No receipt/);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].tag, 'orchestration.dispatchCommand');
  assert.equal(sent[0].payload.type, 'thread.pin');
  result = 'Failure';
  await assert.rejects(operate({}), /declined/);
  result = 'Success';
  assert.equal((await operate({})).sequence, 42);
  scope = 'orchestration:read';
  await pair('code');
  assert.equal(canOperate(), false);
});
