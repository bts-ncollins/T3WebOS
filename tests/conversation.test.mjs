import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../app/conversation.js', import.meta.url), 'utf8');
const createConversation = runInNewContext(source + '\ncreateConversation', {
  document: {getElementById: () => ({})}
});

function viewer() {
  const state = {};
  const feed = createConversation('thread', (rows, activity) => Object.assign(state, {rows, activity}));
  return {
    state,
    snapshot: (snapshotSequence, messages) => feed.snapshot({snapshotSequence, projection:{messages}}),
    send: (sequence, type, payload) => feed.update({sequence, event:{type,payload}}),
    update: feed.update
  };
}

const first = {id:'a', role:'assistant', text:'Start', streaming:true};

test('a mirrored turn extends one reply and older events cannot undo completion', () => {
  const {state, snapshot, send} = viewer();
  snapshot(4, [first]);
  send(5, 'turn-item.updated', {type:'assistant_message', messageId:'a', text:'Starting', streaming:true});
  assert.equal(state.rows.length, 1);
  assert.equal(state.rows[0].text, 'Starting');
  send(6, 'message.updated', {...first, text:'Finished', streaming:false});
  send(5, 'message.updated', first);
  snapshot(3, [first]);
  assert.equal(state.rows[0].text, 'Finished');
  assert.equal(state.rows[0].streaming, false);
});

test('a socket snapshot replaces history and resets activity', () => {
  const {state, snapshot, send, update} = viewer();
  snapshot(1, [first]);
  send(2, 'turn-item.updated', {id:'x', type:'command_execution', status:'running', input:'private'});
  assert.equal(state.activity, 'Running a command');
  update({kind:'snapshot', snapshotSequence:5, projection:{messages:[]}});
  send(4, 'message.updated', first);
  send(6, 'message.updated', {...first, threadId:'another'});
  send(7, 'turn-item.updated', {type:'reasoning', text:'private'});
  assert.equal(state.rows.length, 0);
  assert.equal(state.activity, '');
});

test('the latest 30 messages remain in chronological order as new replies arrive', () => {
  const {state, snapshot, send} = viewer();
  const message = id => ({...first, id, createdAt:new Date(id * 1000).toISOString()});
  snapshot(1, Array.from({length:35}, (_, i) => message(34-i)));
  send(2, 'message.updated', message(35));
  assert.equal(state.rows.length, 30);
  assert.equal(state.rows[0].id, 6);
  assert.equal(state.rows.at(-1).id, 35);
});
