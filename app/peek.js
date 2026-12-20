'use strict';

const peek = document.getElementById('peek');
const panel = document.querySelector('article');
const channels = { duty: 'Mission control', city: 'Cityscape', water: 'Deep Water', race: 'Team Radio', cats: 'Cat Alley', multi: 'Multi-view' };
const signal = document.getElementById('signal');
for (const [index, height] of [22, 45, 72, 36, 88, 56, 100, 63, 32, 74, 51, 21].entries()) {
  const bar = document.createElement('i');
  bar.style.height = height + '%';
  bar.style.animationDelay = -index * 0.17 + 's';
  signal.append(bar);
}

// Move the existing reader so opening Threads can keep its socket and message nodes.
function openPeek(id, mode = 'peek') {
  if (!id || peek.open) return;
  setReaderMode(mode);
  peek.insertBefore(panel, $('#peekKeys'));
  peek.showModal();
  choose(id);
  draw();
  messages.focus({ preventScroll: true });
}

function refreshPeek(thread) {
  if (!thread) return closePeek();
  peek.dataset.view = view;
  $('#channel').textContent = channels[view];
  showThreadHeading(thread);
  if (view === 'duty') {
    $('#dashboard').classList.toggle(
      'showFinished',
      dutyRecent.some((t) => t.id === thread.id),
    );
  } else if (view === 'race') {
    const job = visibleJobs.find((j) => j.id === thread.id);
    $('#carNumber').textContent = job ? job.number : '';
    peek.style.setProperty('--car', job?.color || 'var(--night)');
  } else if (view === 'city') {
    // Pan far-side buildings into the uncovered portion of the skyline.
    city.style.setProperty('--pan', -Math.max(0, focusLot - offset - 2) * 14 + 'vw');
  }
  if (peek.dataset.mode === 'follow') {
    $('#readerGreen span').textContent = nextViewLabel(true);
    $('#captionProject').textContent = $('#project').textContent;
    $('#captionTitle').textContent = $('#title').textContent;
    updateCaption();
  }
}

function updateCaption() {
  if (!peek.open || peek.dataset.mode !== 'follow') return;
  const row = rows.at(-1);
  const connection = $('#connection').textContent;
  const state = $('#phase');
  const label = state.classList.contains('waiting')
    ? state.textContent
    : progressLine.textContent || state.textContent;
  $('#captionState').textContent = connection === 'Live' ? label : connection;
  $('#captionState').classList.toggle('waiting', state.classList.contains('waiting'));
  const text = $('#captionText');
  // Bound layout work even for very long code blocks. CSS sets a three-line viewport.
  const line = row
    ? (row.role === 'user' ? 'You · ' : '') +
      row.text
        .slice(-1200)
        .trimEnd()
        .replace(/\n\s*\n/g, '\n')
    : messages.textContent;
  if (text.textContent !== line) text.textContent = line;
  text.classList.toggle('onAir', !!row?.streaming);
  text.scrollTop = text.scrollHeight;
}

// Keep the visible passage in place when line wrapping changes between readers.
function setReaderMode(mode) {
  const follow = following;
  const top = messages.getBoundingClientRect().top;
  const anchor =
    peek.open &&
    !follow &&
    [...messages.children].find((block) => block.getBoundingClientRect().bottom > top);
  const fraction = anchor && (top - anchor.getBoundingClientRect().top) / anchor.offsetHeight;
  peek.dataset.mode = mode;
  document.body.classList.toggle('subtitles', mode === 'follow');
  if (mode === 'peek') document.body.dataset.peek = view;
  else delete document.body.dataset.peek;
  const captions = mode === 'follow';
  const grid = view === 'multi';
  const back = captions ? 'Stop' : grid ? 'Multi-view' : mode === 'focus' ? 'Peek' : 'Close';
  const ok = captions ? (grid ? 'Focus' : 'Peek') : 'Latest';
  keyGuide('readerNav', ['← / Back', back, backReader], !captions && ['↑ ↓', 'Scroll'],
    [captions && grid ? 'OK / →' : 'OK', ok, () => peekKey(13)],
    !(captions && grid) && ['→', mode === 'focus' ? 'Follow' : 'Focus', () => peekKey(39)]);
  $('#readerGreen span').textContent = captions ? nextViewLabel(true) : 'To ' + nextViewLabel();
  if (!peek.open) return;
  draw();
  if (mode === 'follow') {
    $('#readerNav button:nth-child(2)').focus({ preventScroll: true });
    return;
  }
  messages.focus({ preventScroll: true });
  if (follow) jumpToLatest();
  else if (anchor) {
    messages.scrollTop +=
      anchor.getBoundingClientRect().top -
      messages.getBoundingClientRect().top +
      fraction * anchor.offsetHeight;
    updatePosition();
  }
}

function backReader() {
  if (view !== 'multi' && peek.dataset.mode === 'focus') setReaderMode('peek');
  else closePeek();
}

function closePeek(full = false) {
  const id = selected;
  const follow = following || peek.dataset.mode === 'follow';
  const top = messages.scrollTop;
  peek.close();
  document.body.classList.remove('subtitles');
  $('#captionText').textContent = '';
  delete document.body.dataset.peek;
  $('main').append(panel);
  wakeCity();
  if (full) {
    switchView(false, id);
    reading = true;
    draw();
    messages.focus({ preventScroll: true });
    if (follow) jumpToLatest();
    else {
      messages.scrollTop = top;
      updatePosition();
    }
  } else {
    choose(undefined);
    draw();
  }
}

function peekKey(key) {
  if (peek.dataset.mode === 'follow') {
    if (key === 13 || key === 39) {
      following = true;
      setReaderMode(key === 13 && view !== 'multi' ? 'peek' : 'focus');
    } else if (key === 404) {
      // Stay on the original subscription, even if the thread leaves the active page.
      sceneId = selected;
      dutyId = selected;
      target = threads.find((t) => t.id === selected);
      const fromGrid = view === 'multi';
      cycleView();
      if (fromGrid && peek.open) setReaderMode('follow');
    } else if (key === 403) closePeek(true);
    else if ([27, 37, 461].includes(key)) closePeek();
    return;
  }
  if (key === 13) jumpToLatest();
  else if (key === 38 || key === 40) scrollConversation(key === 38 ? -1 : 1);
  else if (key === 39) setReaderMode(peek.dataset.mode === 'peek' ? 'focus' : 'follow');
  else if (key === 403) closePeek(true);
  else if (key !== 404) backReader();
  else {
    closePeek();
    cycleView();
  }
}

peek.oncancel = (event) => {
  event.preventDefault();
  backReader();
};
peek.onclick = (event) => {
  if (event.target !== peek) return;
  const box = peek.getBoundingClientRect();
  if (
    event.clientX < box.left ||
    event.clientX >= box.right ||
    event.clientY < box.top ||
    event.clientY >= box.bottom
  )
    closePeek();
};
document.getElementById('closePeek').onclick = () => closePeek();
document.getElementById('fullThread').onclick = () => closePeek(true);
