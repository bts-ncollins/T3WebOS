'use strict';

// T3 sends whole messages and mirrored turn items. Treat both as revisions of
// the same message. Never print raw tool input, internal reasoning or tool results.
function createConversation(threadId, changed) {
  let sequence = -1;
  const entries = new Map();
  const work = new Map();
  const actions = {
    command_execution: 'Running a command',
    web_search: 'Searching the web',
    file_change: 'Editing files',
    dynamic_tool: 'Using a tool',
    mcp_tool_call: 'Using a tool',
    image_generation: 'Creating an image',
  };

  function upsert(message) {
    if (!message || message.id == null || (message.threadId && message.threadId !== threadId)) return false;
    if (!['user','assistant'].includes(message.role) || !message.text) return false;
    const id = String(message.id);
    const old = entries.get(id);
    if (old?.text === message.text && old.streaming === message.streaming && old.createdAt === message.createdAt) return false;
    entries.set(id, message);
    return true;
  }

  function turn(item) {
    if (!item || (item.threadId && item.threadId !== threadId)) return false;
    if (item.type === 'assistant_message' && item.messageId != null) {
      const old = entries.get(String(item.messageId));
      return upsert({id:item.messageId, role:'assistant', text:item.text,
        createdAt:old?.createdAt || item.startedAt, streaming:item.streaming ?? item.status==='running'});
    }
    if (!Object.hasOwn(actions,item.type)) return false;
    if (item.status !== 'running') return work.delete(item.id);
    work.set(item.id,actions[item.type]);
    return true;
  }

  function publish() {
    const recent = [...entries.values()].sort((a,b)=>Date.parse(a.createdAt)-Date.parse(b.createdAt)).slice(-30);
    if (entries.size>30) {
      entries.clear();
      for (const row of recent) entries.set(String(row.id),row);
    }
    changed(recent,[...work.values()].at(-1) || '');
  }

  function snapshot(data) {
    if (!data?.projection || data.snapshotSequence < sequence) return;
    sequence = data.snapshotSequence ?? sequence;
    entries.clear();
    work.clear();
    for (const message of data.projection.messages || []) upsert(message);
    for (const {item} of data.projection.visibleTurnItems || []) {
      if (item?.status === 'running' && item.type !== 'assistant_message') turn(item);
    }
    publish();
  }

  function update(item) {
    if (item.kind === 'snapshot') return snapshot(item);
    if (!item.event || item.sequence <= sequence) return;
    sequence = item.sequence ?? sequence;
    const {type,payload} = item.event;
    if (type === 'message.updated' && upsert(payload)) publish();
    if (type === 'turn-item.updated' && turn(payload)) publish();
    if (type === 'run.updated' && ['completed','cancelled','interrupted','failed'].includes(payload.status)) {
      work.clear();
      publish();
    }
  }
  return {snapshot,update};
}

const latest = document.getElementById('latest');
const progressLine = document.getElementById('progressLine');
let pendingPaint, following = true;
const messageBlocks = new Map();

// Multi-view and the reader can share a thread. Replay its last frame when
// opening Focus and release the socket only after the last viewer leaves.
const feeds = new Map();
function subscribeConversation(id, render, status) {
  let feed = feeds.get(id);
  const viewer = {render, status};
  if (!feed) {
    feed = {viewers:new Set([viewer]), state:'Connecting'};
    feeds.set(id, feed);
    const conversation = createConversation(id, (recent, work) => {
      feed.frame = [recent, work];
      for (const listener of feed.viewers) listener.render(recent, work);
    });
    feed.stop = watch(id, conversation.snapshot, conversation.update, state => {
      feed.state = state;
      for (const listener of feed.viewers) listener.status(state);
    });
  } else {
    feed.viewers.add(viewer);
    status(feed.state);
    if (feed.frame) render(...feed.frame);
  }
  return () => {
    if (!feed.viewers.delete(viewer) || feed.viewers.size) return;
    feeds.delete(id);
    feed.stop();
  };
}

function atBottom() {
  return messages.scrollTop + messages.clientHeight >= messages.scrollHeight - 5;
}

function jumpToLatest() {
  following = true;
  messages.scrollTop = messages.scrollHeight;
  latest.hidden = true;
}

function updatePosition() {
  following = atBottom();
  latest.hidden = following;
}

function scrollConversation(direction) {
  messages.scrollTop += direction * messages.clientHeight * .65;
  updatePosition();
}

// The message list already scrolls natively. Also accept the wheel over the
// title and the reader margins, without hijacking a list or an overlay.
function readerWheel(event) {
  if (messages.contains(event.target) || !event.deltaY || event.ctrlKey) return;
  event.preventDefault();
  const unit = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? messages.clientHeight : 1;
  messages.scrollTop += event.deltaY * unit;
  updatePosition();
}

latest.onclick = jumpToLatest;

function renderMessages() {
  pendingPaint = undefined;
  const previousTop = messages.scrollTop;
  const anchor = !following && [...messages.children].find(block =>
    block.getBoundingClientRect().bottom > messages.getBoundingClientRect().top);
  const before = anchor && anchor.getBoundingClientRect().top;
  const ids = new Set(rows.map(row=>String(row.id)));
  for (const [id,entry] of messageBlocks) {
    if (!ids.has(id)) {
      entry.block.remove();
      messageBlocks.delete(id);
    }
  }
  if (!rows.length) {
    messages.textContent = 'No messages yet';
    updateCaption();
    return jumpToLatest();
  }
  if (!messages.children.length) messages.replaceChildren();
  rows.forEach((row,index)=>{
    const id = String(row.id);
    let entry = messageBlocks.get(id);
    if (!entry) {
      const block = document.createElement('div');
      const label = document.createElement('small');
      const body = document.createElement('span');
      block.append(label,body);
      entry = {block,label,body};
      messageBlocks.set(id,entry);
    }
    const {block,label,body} = entry;
    if (messages.children[index] !== block) messages.insertBefore(block,messages.children[index] || null);
    if (entry.row === row) return;
    if (!entry.row || entry.row.streaming !== row.streaming || entry.row.createdAt !== row.createdAt) {
      label.className = row.role;
      label.textContent = row.role === 'user' ? 'You' : row.streaming ? 'Agent · writing' : 'Agent';
      if (row.createdAt) {
        const time = document.createElement('time');
        time.textContent = new Date(row.createdAt).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
        label.append(time);
      }
    }
    const oldText = entry.row?.text;
    if (oldText && row.text.startsWith(oldText)) body.firstChild.appendData(row.text.slice(oldText.length));
    else body.textContent = row.text;
    block.classList.toggle('writing',!!row.streaming);
    entry.row = row;
  });
  if (following) jumpToLatest();
  else if (anchor?.isConnected) messages.scrollTop = previousTop + anchor.getBoundingClientRect().top - before;
  else messages.scrollTop = 0;
  updateCaption();
}

function choose(id) {
  if (id === selected) return;
  stopThread?.();
  stopThread = undefined;
  cancelAnimationFrame(pendingPaint);
  pendingPaint = undefined;
  selected = id;
  rows = [];
  threadState = id ? 'Connecting' : '';
  following = true;
  latest.hidden = true;
  messageBlocks.clear();
  peek.classList.remove('transmitting');
  progressLine.textContent = '';
  messages.textContent = id ? 'Loading conversation…' : '';
  showState();
  if (!id) return;
  stopThread = subscribeConversation(id,(recent,work)=>{
    if (selected !== id) return;
    rows = recent;
    progressLine.textContent = recent.at(-1)?.streaming ? 'Writing' : work;
    peek.classList.toggle('transmitting', !!recent.at(-1)?.streaming);
    pendingPaint ??= requestAnimationFrame(renderMessages);
  },state=>{
    if (selected !== id) return;
    threadState = state;
    showState();
  });
}
