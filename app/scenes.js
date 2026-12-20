'use strict';

const tabs = { duty: 'home', city: 'cityTab', water: 'waterTab', race: 'raceTab' };
const views = Object.keys(tabs);
const storedView = localStorage.getItem('dashboardView');
let view = views.includes(storedView) ? storedView : 'duty';
const scene = document.getElementById('scene');
const surface = scene.querySelector('canvas');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let renderer,
  frameId,
  lastFrame,
  candidates = [],
  sceneId,
  visibleJobs = [];

for (const [name, id] of Object.entries(tabs)) {
  document.getElementById(id).onclick = () => changeView(name);
}

function changeView(name) {
  view = name;
  localStorage.setItem('dashboardView', view);
  if (dashboard) draw();
  else switchView(true);
}

function cycleView() {
  changeView(views[(views.indexOf(view) + 1) % views.length]);
}

function showView() {
  for (const [name, id] of Object.entries(tabs)) {
    document.getElementById(id).setAttribute('aria-pressed', String(dashboard && view === name));
  }
  $('#browse').setAttribute('aria-pressed', String(!dashboard));
  $('main').hidden = dashboard;
  $('#dashboard').hidden = !dashboard || view !== 'duty';
  const wasHidden = city.hidden;
  city.hidden = !dashboard || view !== 'city';
  if (wasHidden !== city.hidden) wakeCity();
  scene.hidden = !dashboard || !['water', 'race'].includes(view);
  if (scene.hidden || scene.dataset.view !== view) {
    cancelAnimationFrame(frameId);
    renderer = null;
    lastFrame = 0;
    scene.dataset.view = view;
  }
}

function animateScene(now) {
  if (!renderer || document.hidden) return;
  if (!lastFrame || now - lastFrame >= 31) {
    renderer.paint(lastFrame ? Math.min(0.1, (now - lastFrame) / 1000) : 0);
    lastFrame = now;
  }
  if (!reducedMotion.matches) frameId = requestAnimationFrame(animateScene);
}

function resumeScene() {
  cancelAnimationFrame(frameId);
  lastFrame = 0;
  if (!document.hidden && renderer) frameId = requestAnimationFrame(animateScene);
}
document.addEventListener('visibilitychange', resumeScene);
reducedMotion.addEventListener('change', () => {
  if (renderer) {
    draw();
    resumeScene();
  }
});

function showScene(open) {
  const now = Date.now();
  const { active, recent } = dashboardData(open, now, hours);
  const waiting = active.filter((t) => t.pendingRuntimeRequest).length;
  candidates = active.length ? active : recent;
  let index = candidates.findIndex((t) => t.id === sceneId);
  if (index < 0) index = 0;
  sceneId = candidates[index]?.id;
  const page = Math.floor(index / 3);
  const pages = Math.ceil(candidates.length / 3);
  visibleJobs = candidates.slice(page * 3, page * 3 + 3).map((thread, i) => {
    const state = stateOf(thread);
    const label = !state
      ? thread.status
      : state === 'waiting'
        ? 'Needs input'
        : thread.status === 'queued'
          ? 'Queued'
          : 'Running';
    const when = !state
      ? thread.latestRunCompletedAt
      : thread.status === 'queued'
        ? thread.latestRunRequestedAt
        : thread.latestRunStartedAt || thread.latestRunRequestedAt;
    const age = elapsed(when, now);
    return {
      id: thread.id,
      name: projects.get(thread.projectId) || 'No project',
      title: thread.title || 'Untitled',
      status: label + (age ? ' · ' + age + (!state ? ' ago' : '') : ''),
      state,
      selected: thread.id === (peek.open ? selected : sceneId),
      peeking: peek.open && peek.dataset.mode === 'peek',
      color: state === 'waiting' ? pitColor : carColors[i],
      number: String(page * 3 + i + 1).padStart(2, '0'),
    };
  });
  const current = visibleJobs.find((j) => j.selected);
  scene.dataset.radio = current
    ? view === 'race'
      ? 'MONACO  /  ' + current.number + '   ' + (current.state === 'waiting' ? 'PIT RADIO' : 'TEAM RADIO')
      : 'DEEP WATER'
    : 'ALL QUIET';
  $('#activity').textContent =
    active.length -
    waiting +
    ' running  ·  ' +
    waiting +
    ' waiting  ·  ' +
    recent.length +
    ' finished / ' +
    hours +
    'h';
  $('#summary').textContent = current
    ? current.title
    : 'No activity in the last ' + hours + (hours === 1 ? ' hour' : ' hours');
  $('#entries').replaceChildren(
    ...visibleJobs.map((job) => {
      const b = element('button', '', job.state);
      b.style.setProperty('--car', job.color);
      b.setAttribute('aria-current', String(job.selected));
      b.append(
        element('strong', (view === 'race' ? job.number + '  ' : '') + job.name),
        element('span', job.status),
      );
      b.onclick = () => openJob(job.id);
      return b;
    }),
  );
  $('#keys').textContent =
    (pages > 1 ? page + 1 + '/' + pages + '　↑ ↓ Page　' : '') +
    (current ? '← → Thread　OK ' + (view === 'race' ? 'Team Radio' : 'Peek') + '　' : '') +
    'Green ' +
    (view === 'race' ? 'On duty' : 'Monaco');
  if (!renderer) {
    renderer = view === 'race' ? createMonaco(surface) : createWater(surface);
    resumeScene();
  }
  renderer.update(
    visibleJobs,
    reducedMotion.matches,
    new Set(recent.filter((t) => t.status === 'completed').map((t) => t.id)),
  );
  if (reducedMotion.matches) renderer.paint(0);
}

function openJob(id) {
  sceneId = id;
  openPeek(id);
}

function sceneKey(key) {
  if (!candidates.length) return;
  if (key === 13) return openJob(sceneId);
  const i = candidates.findIndex((t) => t.id === sceneId);
  const pages = Math.ceil(candidates.length / 3);
  if (pages === 1 && (key === 38 || key === 40)) return;
  const next =
    key === 38 || key === 40
      ? ((Math.floor(i / 3) + (key === 38 ? -1 : 1) + pages) % pages) * 3
      : (i + (key === 37 ? -1 : 1) + candidates.length) % candidates.length;
  sceneId = candidates[next].id;
  draw();
}
setInterval(() => {
  if (renderer && !document.hidden) draw();
}, 15000);
