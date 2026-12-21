'use strict';

const views = Object.keys(catalogue);
const storedView = localStorage.getItem('dashboardView');
let view = Object.hasOwn(catalogue, storedView) || storedView === 'multi' ? storedView : 'duty';
const scene = document.getElementById('scene');
const surface = scene.querySelector('canvas');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let renderer,
  catExpiry,
  frameId,
  lastFrame,
  candidates = [],
  sceneId,
  visibleJobs = [];

function changeView(name) {
  if (name !== 'multi') localStorage.setItem('lastScene', name);
  editions[name]?.enter?.(view);
  view = name;
  localStorage.setItem('dashboardView', view);
  if (dashboard) draw();
  else switchView(true);
}

function showView() {
  clearTimeout(catExpiry);
  $('#dashboards').setAttribute('aria-pressed', String(dashboard && view !== 'multi'));
  $('#tuned').textContent = dashboard ? catalogue[view]?.[0] || '' : '';
  const feature = dashboard && editions[view];
  $('#feature').hidden = !feature;
  if (currentEdition !== feature) {
    currentEdition?.stop?.();
    currentEdition = feature;
    $('#feature').replaceChildren();
    $('#feature').className = view;
  }
  $('#browse').setAttribute('aria-pressed', String(!dashboard));
  multi.setVisible(dashboard && view === 'multi');
  $('main').hidden = dashboard;
  $('#dashboard').hidden = !dashboard || view !== 'duty';
  const wasHidden = city.hidden;
  city.hidden = !dashboard || view !== 'city';
  if (wasHidden !== city.hidden) wakeCity();
  scene.hidden = !dashboard || !['water', 'race', 'cats'].includes(view);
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

const pageSize = () => (view === 'cats' ? 6 : 3);
function showScene(open) {
  const now = Date.now();
  const alley = view === 'cats';
  const size = pageSize();
  const parents = alley
    ? open.filter(
        (t) =>
          t.lineage?.relationshipToParent !== 'subagent' ||
          !open.some((p) => p.id === t.lineage.parentThreadId && stateOf(p)),
      )
    : open;
  const { active, recent } = dashboardData(parents, now, alley ? 0.5 : hours);
  if (alley && recent.length) {
    const expiry = Date.parse(recent.at(-1).latestRunCompletedAt) + 30 * 60000;
    catExpiry = setTimeout(
      () => {
        if (!document.hidden) draw();
      },
      expiry - now + 1,
    );
  }
  const waiting = active.filter(needsInput).length;
  candidates = alley ? alleyRoster(active, recent) : active.length ? active : recent;
  let index = candidates.findIndex((t) => t.id === sceneId);
  if (index < 0) index = 0;
  sceneId = candidates[index]?.id;
  const page = Math.floor(index / size);
  const pages = Math.ceil(candidates.length / size);
  visibleJobs = candidates.slice(page * size, page * size + size).map((thread, i) => {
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
    const cat = alley ? alleyCat(alleyCoats.get(thread.id)) : null;
    return {
      id: thread.id,
      name: projects.get(thread.projectId) || 'No project',
      title: thread.title || 'Untitled',
      status: label + (age ? ' · ' + age + (!state ? ' ago' : '') : ''),
      state,
      selected: thread.id === (peek.open ? selected : sceneId),
      peeking: peek.open && peek.dataset.mode === 'peek',
      cat,
      projectId: thread.projectId,
      kittens: alley && state ? litter(thread, open) : [],
      longRun: now - Date.parse(when) >= 15 * minute,
      failed: thread.status === 'failed',
      color: cat ? cat.tag : state === 'waiting' ? pitColor : carColors[i],
      number: String(page * size + i + 1).padStart(2, '0'),
    };
  });
  const current = visibleJobs.find((j) => j.selected);
  scene.dataset.radio =
    alley && current
      ? current.cat.name +
        '  /  ' +
        current.cat.breed +
        (current.kittens.length ? '  ·  ' + current.kittens.length + ' kittens' : '')
      : current
        ? view === 'race'
          ? 'MONACO  /  ' +
            current.number +
            '   ' +
            (current.state === 'waiting' ? 'PIT RADIO' : 'TEAM RADIO')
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
    (alley ? '30m' : hours + 'h');
  $('#summary').textContent = current
    ? current.title
    : alley
      ? 'No activity in the last 30 minutes'
      : 'No activity in the last ' + hours + (hours === 1 ? ' hour' : ' hours');
  $('#entries').replaceChildren(
    ...visibleJobs.map((job) => {
      const b = element('button', '', job.state);
      b.style.setProperty('--car', job.color);
      b.setAttribute('aria-current', String(job.selected));
      b.append(
        element('strong', (view === 'race' || alley ? job.number + '  ' : '') + (job.cat?.name || job.name)),
        element('span', job.status),
      );
      if (alley) b.firstChild.after(element('span', job.name, 'catProject'));
      b.onclick = () => openJob(job.id);
      return b;
    }),
  );
  screenKeys(
    candidates.length > 1 && ['← →', 'Thread'],
    pages > 1 && ['↑ ↓', 'Page ' + (page + 1) + '/' + pages],
    current?.kittens.length && ['1', 'Kitten'],
    current && ['OK', view === 'race' ? 'Team Radio' : 'Peek'],
  );
  if (!renderer) {
    renderer = alley
      ? createCatAlley(surface)
      : view === 'race'
        ? createMonaco(surface)
        : createWater(surface);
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

function subjectAt(event) {
  if (!renderer?.hit) return;
  const bounds = surface.getBoundingClientRect();
  return renderer.hit(
    (event.clientX - bounds.left) / bounds.width,
    (event.clientY - bounds.top) / bounds.height,
  );
}
surface.onpointermove = (event) => {
  surface.style.cursor = subjectAt(event) ? 'pointer' : 'default';
};
surface.onclick = (event) => {
  const id = subjectAt(event);
  if (id?.agent) {
    sceneId = id.parent;
    draw();
    actions.kitten(id.parent, id.agent);
  } else if (id) openJob(id);
};

function sceneKey(key) {
  if (!candidates.length) return;
  if (key === 13) return openJob(sceneId);
  const i = candidates.findIndex((t) => t.id === sceneId);
  const size = pageSize();
  const pages = Math.ceil(candidates.length / size);
  if (pages === 1 && (key === 38 || key === 40)) return;
  const next =
    key === 38 || key === 40
      ? ((Math.floor(i / size) + (key === 38 ? -1 : 1) + pages) % pages) * size
      : (i + (key === 37 ? -1 : 1) + candidates.length) % candidates.length;
  sceneId = candidates[next].id;
  draw();
}
setInterval(() => {
  if (renderer && !document.hidden) draw();
}, 15000);
