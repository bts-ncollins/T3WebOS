'use strict';
const $ = selector => document.querySelector(selector);
const list = $('#list'), messages = $('#messages'), form = $('form');
const projectModels = new Map();
let threads = [], projects = new Map(), selected, reading = false, rows = [];
let stopShell, stopThread, shellState = 'Connecting', threadState = '', refreshTimer;

function disconnect() {
  localStorage.removeItem(sessionKey);
  localStorage.removeItem(operateKey);
  location.reload();
}

function showState() {
  const status = shellState === 'Live' && selected ? threadState || shellState : shellState;
  if ($('#status').textContent === status && $('#connection').textContent === status) return;
  for (const output of [$('#status'), $('#connection')]) {
    output.textContent = status;
    output.classList.toggle('live', status === 'Live');
  }
  updateCaption();
}

messages.addEventListener('scroll',updatePosition);
panel.addEventListener('wheel', readerWheel, {passive:false});
const expanded = new Map();
const fullProjects = new Set();
let cursor, navigation = [], lastLayout;
const stateOf = t => needsInput(t) ? 'waiting' : (t.activeRunId || t.activityRunStatus === 'running' || t.status === 'running' || t.status === 'queued') ? 'running' : '';
const rank = t => ({waiting:0, running:1})[stateOf(t)] ?? (t.pinnedAt ? 2 : 3);
const groupKey = t => 'project:' + (t.projectId || '');
const threadKey = t => 'thread:' + t.id;

function groupThreads(open) {
  const groups = new Map();
  open.sort((a,b) => rank(a) - rank(b) ||
    (a.pinnedAt && b.pinnedAt ? (a.pinOrderKey || '').localeCompare(b.pinOrderKey || '') : 0) ||
    Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  for (const t of open) {
    const key = groupKey(t);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  }
  return groups;
}

function move(row, enter = false) {
  if (!row) return;
  cursor = row.key;
  if (row.more && enter) {
    fullProjects.add(row.parent);
    cursor = row.nextKey;
  } else if (row.id) {
    choose(row.id);
    reading = enter;
  } else if (enter) {
    expanded.set(cursor, !expanded.get(cursor));
    fullProjects.delete(cursor);
  }
  draw();
  if (reading) messages.focus();
}

function makeButton(row) {
  const button = document.createElement('button');
  const label = document.createElement('span');
  label.textContent = row.title;
  button.append(label);
  if (row.more) button.className = 'more';
  else if (row.id) {
    button.className = 'thread ' + row.state;
    button.setAttribute('aria-current', String(row.current));
  } else {
    button.className = 'group';
    button.setAttribute('aria-expanded', String(row.expanded));
    const count = document.createElement('small');
    count.textContent = row.count;
    button.append(count);
  }
  button.onclick = () => { reading = false; move(row, true); };
  return button;
}

let dashboard = true, previousThread;
function switchView(home, id) {
  if (home === dashboard) return;
  dashboard = home;
  reading = false;
  if (home) {
    previousThread = selected;
    choose(undefined);
  } else {
    const thread = threads.find(t => t.id === (id || previousThread));
    if (thread) {
      expanded.set(groupKey(thread),true);
      cursor = threadKey(thread);
      choose(thread.id);
    }
  }
  draw();
}

$('#browse').onclick = () => switchView(false, view === 'multi' ? multi.threadId : undefined);
function showThreadHeading(current) {
  $('#title').textContent = current ? current.title || 'Untitled' : 'No open threads';
  $('#project').textContent = current ? projects.get(current.projectId) || 'No project' : '';
  const state = current && stateOf(current);
  $('#phase').className = state || '';
  $('#phase').textContent = !current ? '' : state === 'waiting' ? 'Needs input' : state === 'running' ? 'Running' :
    finishedStates.has(current.status) ? current.status[0].toUpperCase()+current.status.slice(1) : 'Idle';
}

function draw() {
  const open = threads.filter(t => !t.archivedAt && !t.deletedAt);

  const running = open.filter(t => stateOf(t) === 'running').length;
  const waiting = open.filter(t => stateOf(t) === 'waiting').length;
  actions.update(waiting);
  showView();
  if (dashboard) {
    if (currentEdition) currentEdition.show(open);
    else if (view === 'multi') multi.draw(open);
    else if (view === 'city') showCity(open,running,waiting);
    else if (view === 'duty') showDashboard(open);
    else showScene(open);
    if (peek.open) refreshPeek(open.find(t => t.id === selected));
    return;
  }
  const groups = groupThreads(open);
  const current = open.find(t => t.id === selected) || open[0];
  if (!current) reading = false;
  if (current && selected !== current.id) {
    expanded.set(groupKey(current), true);
    cursor = threadKey(current);
  }
  choose(current?.id);
  $('#count').textContent = groups.size;
  $('#activity').textContent = running + ' running   ·   ' + waiting + ' awaiting input';
  showThreadHeading(current);
  const next = [];
  for (const [key, items] of groups) {
    const first = items[0];
    if (!expanded.has(key)) expanded.set(key, rank(first) < 3);
    const active = items.filter(t => stateOf(t)).length;
    next.push({key, title:projects.get(first.projectId) || 'No project', expanded:expanded.get(key),
      count:active ? active + ' active' : String(items.length)});
    if (expanded.get(key)) {
      const visible = items.filter((t,i) => fullProjects.has(key) || i < 4 || rank(t)<3 || t===current);
      for (const t of visible) {
        next.push({key:threadKey(t), parent:key, id:t.id, title:(t.pinnedAt ? '★ ' : '') + (t.title || 'Untitled'),
          state:stateOf(t), current:t === current});
      }
      if (visible.length < items.length) {
        next.push({key:'more:'+key, parent:key, more:true, nextKey:threadKey(items.find(t=>!visible.includes(t))),
          title:'Show '+(items.length-visible.length)+' more threads'});
      }
    }
  }
  if (!next.some(r => r.key === cursor)) cursor = current && groupKey(current);
  const layout = JSON.stringify(next);
  if (layout !== lastLayout) {
    lastLayout = layout;
    navigation = next;
    list.replaceChildren(...navigation.map(makeButton));
  }
  const index = navigation.findIndex(r => r.key === cursor);
  const row = navigation[index];
  if (reading) screenKeys(['↑ ↓', 'Scroll'], ['OK / →', 'Latest'], ['← / Back', 'List']);
  else if (!row) screenKeys(['← / Back', 'Dashboard']);
  else screenKeys(['↑ ↓', 'Browse'],
    row.parent ? ['OK / →', row.more ? 'Show all' : 'Read'] :
      [row.expanded ? 'OK' : 'OK / →', row.expanded ? 'Collapse' : 'Expand'],
    row.expanded && ['→', 'Threads'],
    row.parent && ['←', 'Project'], [row.parent ? 'Back' : '← / Back', 'Dashboard']);
  const button = list.children[index];
  if (!picker.open && !actions.open && !reading && button && document.activeElement !== button) {
    button.focus({preventScroll:true});
    button.scrollIntoView({block:'nearest'});
  }
}

function snapshot(data) {
  projectModels.clear();
  for (const p of data.projects) projectModels.set(p.id,p.defaultModelSelection);
  projects = new Map(data.projects.map(p => [p.id, p.title]));
  threads = data.threads;
  draw();
  recap.returned(threads);
}

function change(item) {
  if (item.kind === 'snapshot') {
    // Later shell snapshots can contain only project metadata.
    const all = new Map(threads.map(t => [t.id, t]));
    for (const t of item.snapshot.threads) all.set(t.id, t);
    for (const p of item.snapshot.projects) {
      projects.set(p.id, p.title);
      projectModels.set(p.id,p.defaultModelSelection);
    }
    threads = [...all.values()];
  } else if (item.kind === 'thread.updated') {
    threads = threads.filter(t => t.id !== item.thread.id);
    if (item.location !== 'archive') threads.push(item.thread);
  } else if (item.kind === 'thread.removed') threads = threads.filter(t => t.id !== item.threadId);
  else if (item.kind === 'project.updated') {
    projects.set(item.project.id, item.project.title);
    projectModels.set(item.project.id,item.project.defaultModelSelection);
  }
  else return;
  if (!refreshTimer) refreshTimer = setTimeout(() => { refreshTimer = null; draw(); }, 350);
}

function start() {
  form.hidden = true;
  for (const button of document.querySelectorAll('header button')) button.hidden = false;
  $('footer').hidden = false;
  showView();
  stopShell = watch(null, snapshot, change, state => { shellState = state; showState(); });
}

form.onsubmit = async event => {
  event.preventDefault();
  const input = $('input'), code = input.value;
  input.value = '';
  $('form button').disabled = true;
  try { await pair(code); start(); }
  catch (error) { $('#error').textContent = error.message; input.focus(); }
  finally { $('form button').disabled = false; }
};

document.addEventListener('keydown', event => {
  if (!token) return;
  const key = event.keyCode;
  if(recap.prompt.open){event.preventDefault();if(!event.repeat)recap.respond(key);return;}
  if (gallery.open) {event.preventDefault(); galleryKey(key,event.repeat); return;}
  if (multi.editing) { multi.editKey(event); return; }
  if (!picker.open && actions.key(event)) return;
  if (!picker.open && key===404) {event.preventDefault();if(!event.repeat)openGallery();return;}
  if (peek.open && !picker.open && [13,27,37,38,39,40,461,403,404].includes(key)) {
    event.preventDefault();
    if (!event.repeat || key === 38 || key === 40) peekKey(key);
    return;
  }
  if (picker.open || key === 405 || key === 84) {
    event.preventDefault();
    if (!event.repeat) appearanceKey(key);
    return;
  }
  if (!peek.open && multi.key(event)) return;
  if(dashboard && view==='cats' && key===49) {
    const agent=visibleJobs.find(j=>j.id===sceneId)?.kittens[0];
    if(agent) actions.kitten(sceneId,agent);
    return;
  }
  if (!peek.open && currentEdition && currentEdition.key(key)) {event.preventDefault();return;}
  if (dashboard && key === 403) { event.preventDefault(); if (!event.repeat) $('#browse').click(); return; }
  if (dashboard) {
    if ([13,37,38,39,40].includes(key)) { event.preventDefault(); if (view==='city') cityKey(key); else if (view==='duty') dashboardKey(key); else sceneKey(key); }
    return;
  }
  if (!reading && [461,27,403].includes(key)) { event.preventDefault(); switchView(true); return; }
  const index = navigation.findIndex(row => row.key === cursor);
  const row = navigation[index];
  if (!row && key===37) return switchView(true);
  if (!row) return;
  if (reading && [13,39].includes(key)) jumpToLatest();
  else if (reading && [37,461,27].includes(key)) { reading = false; draw(); }
  else if ([38,40].includes(key)) {
    const delta = key === 38 ? -1 : 1;
    if (reading) {
      scrollConversation(delta);
    }
    else move(navigation[index + delta]);
  } else if (!reading && key === 37) {
    if (row.parent) move(navigation.find(r => r.key === row.parent));
    else switchView(true);
  } else if (!reading && key === 39 && row.expanded) move(navigation[index + 1]);
  else if (!reading && [13,39].includes(key)) move(row, true);
  else return;
  event.preventDefault();
});

document.addEventListener('visibilitychange', () => {
  if (!token) return;
  if (document.hidden) {
    recap.leave(threads);
    if (gallery.open) gallery.close();
    multi.suspend();
    stopShell?.(); stopThread?.(); clearTimeout(refreshTimer); refreshTimer = null;
  } else {
    const previous = selected;
    selected = null;
    choose(previous);
    start();
  }
});
for (const dot of '11111011111 00100000001 00100000001 00100001111 00100000001 00100000001 00100011111'.replaceAll(' ', '')) {
  const pixel = document.createElement('i');
  if (dot === '0') pixel.className = 'off';
  $('header b').append(pixel);
}
if (token) start();
else { form.hidden = false; $('#status').textContent = 'Not paired'; $('input').focus(); }
