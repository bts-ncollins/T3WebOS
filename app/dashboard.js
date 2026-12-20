'use strict';
const windows = [1, 2, 4, 8, 12, 24];
let hours = Number(localStorage.getItem('dashboardHours'));
if (!windows.includes(hours)) hours = 4;
let activePage = 0, recentPage = 0, activePages = 1, recentPages = 1;
let dutyId, dutyActive = [], dutyRecent = [];
const minute = 60000;
const finishedStates = new Set(['completed','failed','cancelled','interrupted']);

function dashboardData(open, now, range) {
  const active = [], recent = [];
  for (const t of open) {
    if (stateOf(t)) active.push(t);
    else {
      const end = Date.parse(t.latestRunCompletedAt);
      if (finishedStates.has(t.status) && end <= now && end >= now - range*60*minute) recent.push(t);
    }
  }
  active.sort((a,b) => rank(a)-rank(b) || Date.parse(a.latestRunStartedAt)-Date.parse(b.latestRunStartedAt));
  recent.sort((a,b) => Date.parse(b.latestRunCompletedAt)-Date.parse(a.latestRunCompletedAt));
  return {active,recent};
}

function elapsed(time, now) {
  const minutes = Math.floor((now-Date.parse(time))/minute);
  if (!Number.isFinite(minutes)) return '';
  if (minutes < 1) return '<1m';
  return minutes < 60 ? minutes+'m' : Math.floor(minutes/60)+'h '+minutes%60+'m';
}

function element(tag, text, name) {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = name || '';
  return node;
}

// Each project has a consistent flight suit. The visor changes with the run state.
function astronaut(id, waiting) {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  canvas.setAttribute('aria-hidden','true');
  const ctx = canvas.getContext('2d');
  const hash = Array.from(String(id)).reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0);
  const suit = waiting ? '#ffbe58' : ['#9d9bff','#4ae0ba','#ff8a8e','#60bcff','#f390cd'][hash%5];
  const box = (x,y,w,h,c) => {ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
  const white='#e1ebf4', silver='#8796bf', ink='#14192f';
  box(6,15,6,11,silver); box(5,17,2,6,'#506087');
  box(9,18,13,9,white); box(9,20,13,2,suit);
  box(9,26,5,4,silver); box(17,26,5,4,silver);
  box(7,29,7,2,suit); box(17,29,7,2,suit);
  box(12,22,7,4,ink); box(13,23,2,1,suit); box(16,23,2,1,white);
  box(11,3,10,16,white); box(8,5,16,12,white); box(7,8,18,6,silver);
  box(6,9,3,5,suit); box(23,9,3,5,suit);
  box(10,8,13,7,ink); box(12,7,9,9,ink); box(11,8,4,1,'#526286');
  box(13,10,2,3,suit); box(19,10,2,3,suit);
  box(9,18,13,1,silver); box(7,21,3,5,white); box(7,25,3,2,suit);
  if (waiting) {
    box(22,19,5,3,white); box(25,15,3,6,white); box(25,13,3,3,suit);
    box(28,2,2,6,suit); box(28,10,2,2,suit);
  } else {
    box(21,21,5,3,white); box(23,23,4,2,suit);
    box(18,25,11,1,silver); box(26,19,5,6,'#506087'); box(27,20,3,3,suit);
    box(3,4,1,3,white); box(2,5,3,1,white); box(29,11,1,1,white);
  }
  return canvas;
}

function job(t, live, now) {
  const waiting = !!t.pendingRuntimeRequest;
  const status = live ? waiting ? 'Needs input' : t.status==='queued' ? 'Queued' : 'Running'
    : ({completed:'Done',failed:'Failed',cancelled:'Cancelled',interrupted:'Interrupted'})[t.status];
  const button = element('button','',live ? 'duty '+stateOf(t) : 'result '+t.status);
  const text = element('div','','jobText');
  const meta = element('div','','jobMeta');
  meta.append(element('span',projects.get(t.projectId)||'No project'), element('em',status));
  text.append(meta,element('div',t.title || 'Untitled','jobTitle'));
  if (live) button.append(astronaut(t.projectId,waiting));
  const start = t.status==='queued' ? t.latestRunRequestedAt : t.latestRunStartedAt || t.latestRunRequestedAt;
  const time = elapsed(live ? start : t.latestRunCompletedAt, now);
  button.append(text,element('time',time+(live?'':' ago')));
  button.setAttribute('aria-current', String(t.id === dutyId));
  button.onclick = () => {
    dutyId = t.id;
    openPeek(t.id);
  };
  return button;
}

function pages(selector, page, total, change) {
  const bar = $(selector);
  bar.replaceChildren();
  if (total < 2) return;
  const prev = element('button','‹'), next = element('button','›');
  prev.onclick = () => change(-1);
  next.onclick = () => change(1);
  bar.append(prev, element('span',(page+1)+' / '+total),next);
}

function showDashboard(open) {
  const now = Date.now();
  const {active,recent} = dashboardData(open,now,hours);
  activePages = Math.max(1,Math.ceil(active.length/3));
  recentPages = Math.max(1,Math.ceil(recent.length/5));
  activePage %= activePages;
  recentPage %= recentPages;
  dutyActive = active;
  dutyRecent = recent;
  if (![...active,...recent].some(t => t.id === dutyId)) dutyId = (active[0] || recent[0])?.id;
  const activeIndex = active.findIndex(t => t.id === dutyId);
  const recentIndex = recent.findIndex(t => t.id === dutyId);
  if (activeIndex >= 0) activePage = Math.floor(activeIndex / 3);
  if (recentIndex >= 0) recentPage = Math.floor(recentIndex / 5);
  const waiting = active.filter(t=>t.pendingRuntimeRequest).length;
  $('#activity').textContent = (active.length-waiting)+' in progress   ·   '+waiting+' awaiting input';
  $('#activeCount').textContent = active.length;
  $('#finishedCount').textContent = recent.length;
  $('#hours').textContent = hours===1 ? 'Last hour' : 'Last '+hours+' hours';
  // Keep the current canvas and its animation timeline during live shell updates.
  const crew = $('#crew');
  const visible = active.slice(activePage*3,activePage*3+3);
  for (const [i,t] of visible.entries()) {
    const key = JSON.stringify([t.id,t.projectId,projects.get(t.projectId),t.title,t.status,stateOf(t)]);
    const existing = crew.children[i];
    if (existing?.dataset.key === key) {
      const start = t.status==='queued' ? t.latestRunRequestedAt : t.latestRunStartedAt || t.latestRunRequestedAt;
      existing.setAttribute('aria-current', String(t.id === dutyId));
      existing.querySelector('time').textContent = elapsed(start,now);
    } else {
      const node = job(t,true,now);
      node.dataset.key = key;
      if (existing) existing.replaceWith(node);
      else crew.append(node);
    }
  }
  if (visible.length || !crew.querySelector('.rest')) {
    while (crew.children.length>visible.length) crew.lastElementChild.remove();
  }
  $('#log').replaceChildren(...recent.slice(recentPage*5,recentPage*5+5).map(t=>job(t,false,now)));
  if (!active.length && !crew.children.length) {
    const rest = element('div','','rest');
    rest.append(astronaut('rest',false),element('span','No active threads'));
    $('#crew').append(rest);
  }
  if (!recent.length) $('#log').append(element('div','No threads finished in this window.','rest'));
  pages('#paging',activePage,activePages,step=>turnPage(true,step));
  pages('#historyPages',recentPage,recentPages,step=>turnPage(false,step));
  $('#keys').textContent = '← → Hours　 ↑ ↓ Thread　 OK ' + (dutyId ? 'Peek' : 'Threads') + '　 Green Cityscape';
}

function turnPage(live, step) {
  if (live) activePage=(activePage+step+activePages)%activePages;
  else recentPage=(recentPage+step+recentPages)%recentPages;
  dutyId = live ? dutyActive[activePage*3]?.id : dutyRecent[recentPage*5]?.id;
  draw();
}

function adjustHours(step) {
  hours = windows[(windows.indexOf(hours)+step+windows.length)%windows.length];
  localStorage.setItem('dashboardHours',String(hours));
  recentPage = 0;
  if (dutyRecent.some(t => t.id === dutyId)) dutyId = undefined;
  draw();
}

function dashboardKey(key) {
  if (key===13) return dutyId ? openPeek(dutyId) : switchView(false);
  if (key===37 || key===39) return adjustHours(key===37?-1:1);
  const step = key===38?-1:1;
  const all = [...dutyActive,...dutyRecent];
  if (!all.length) return;
  const i = all.findIndex(t => t.id === dutyId);
  dutyId = all[(i + step + all.length) % all.length].id;
  draw();
}
document.querySelector('#shorter').onclick=()=>adjustHours(-1);
document.querySelector('#longer').onclick=()=>adjustHours(1);
setInterval(()=>{
  if (dashboard && token && !document.hidden && !$('#dashboard').hidden) draw();
},15000);
