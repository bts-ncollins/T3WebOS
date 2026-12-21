'use strict';
const decisionTag = 'Over to ' + (tvSettings.viewer || 'you');
// The shell supplies one latest run per thread. Never infer a daily run count from it.
function eveningEdition(open, now = new Date()) {
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  const today = (date) => Date.parse(date) >= midnight && Date.parse(date) <= +now;
  const touched = open.filter(
    (t) => needsInput(t) || [t.latestRunStartedAt, t.latestRunCompletedAt, t.updatedAt].some(today),
  );
  const latest = (t) => Date.parse(t.latestRunCompletedAt || t.updatedAt) || 0;
  const ordered = touched.sort((a, b) => latest(b) - latest(a));
  const decisions = ordered.filter(needsInput);
  const closed = ordered.filter((t) => today(t.latestRunCompletedAt) && !stateOf(t));
  const wins = closed.filter((t) => t.status === 'completed');
  const losses = closed.filter((t) => t.status === 'failed');
  const teams = new Map();
  for (const t of ordered.filter((t) =>
    [t.latestRunStartedAt, t.latestRunCompletedAt, t.updatedAt].some(today),
  )) {
    if (!teams.has(t.projectId)) teams.set(t.projectId, []);
    teams.get(t.projectId).push(t);
  }
  const biggest = [...teams.values()].sort((a, b) => b.length - a.length);
  const lead = decisions[0] || losses[0] || wins[0] || ordered[0];
  const stories = [];
  const add = (tag, title, body, t) => stories.push({ tag, title, body, t });
  const count = (n, s) => n + ' ' + s + (n === 1 ? '' : 's');
  const name = (t) => projects.get(t.projectId) || 'Unassigned';
  const title = (t) => t.title || 'Untitled';
  const outcome = decisions.length
    ? 'needs your input'
    : losses.length
      ? 'reported a failed run'
      : wins.length
        ? 'finished work'
        : 'had activity';
  const brief = lead ? name(lead) + ' ' + outcome + '  /  ' + title(lead) : 'No activity recorded yet today.';
  add('Top story', tvSettings.viewer ? 'Good evening, ' + tvSettings.viewer + '.' : 'Good evening.', brief, lead);
  if (lead) {
    for (const team of biggest.slice(0, 4)) {
      const t = team.find(needsInput) || team[0];
      add('Project report', name(t), count(team.length, 'thread') + ' active today.  ' + title(t), t);
    }
    if (wins.length)
      add(
        'The finish line',
        count(wins.length, 'thread') + ' finished',
        name(wins[0]) + '  /  ' + title(wins[0]),
        wins[0],
      );
    for (const t of losses.slice(0, 3)) add('Run failed', title(t), name(t) + ' needs another look.', t);
    for (const t of decisions)
      add(decisionTag, title(t), name(t) + ' is waiting for input. Press Blue for Actions.', t);
  }
  return {
    stories,
    bars: biggest.slice(0, 4).map((team) => [name(team[0]), team.length]),
    finished: wins.length,
    waiting: decisions.length,
  };
}
function newsClips(edition, story) {
  function number(n) {
    if (n >= 1000) return ['many'];
    if (n >= 100) return ['n' + Math.floor(n / 100), 'hundred', ...(n % 100 ? number(n % 100) : [])];
    if (n >= 20 && n % 10) return ['n' + (n - (n % 10)), 'n' + (n % 10)];
    return ['n' + n];
  }
  const { waiting, finished } = edition;
  switch (story.tag) {
    case 'Top story':
      return [
        'intro',
        ...(!story.t
          ? ['quiet']
          : waiting
            ? [...number(waiting), waiting === 1 ? 'waiting' : 'decisions']
            : ['clear']),
      ];
    case 'Run failed':
      return ['error'];
    case decisionTag:
      return ['action'];
    case 'The finish line':
      return [...number(finished), finished === 1 ? 'finish' : 'finishes'];
    case 'Project report': {
      const total = parseInt(story.body, 10);
      return ['project', ...number(total), total === 1 ? 'thread' : 'threads'];
    }
    default:
      return [];
  }
}
function obstructed() {
  return document.hidden || recap.prompt.open || peek.open || actions.open || gallery.open || picker.open;
}
editions.bulletin = (() => {
  const studio = element('canvas', '');
  studio.width = 800;
  studio.height = 460;
  let presenters, animation;
  let index = 0,
    timer,
    elapsed = 0,
    last,
    edition,
    stamp = '',
    narrate = false;
  const voice = () =>
    window.speechSynthesis?.getVoices().find((v) => v.localService && v.lang.startsWith('en'));
  const player = new Audio();
  function silence() {
    window.speechSynthesis?.cancel();
    player.onended = null;
    player.pause();
  }
  function speak(story) {
    if (!narrate || obstructed()) return;
    silence();
    if (!voice() || !window.SpeechSynthesisUtterance) {
      const clips = newsClips(edition, story);
      function play() {
        if (!narrate || obstructed() || !clips.length) return;
        player.src = 'voice/' + clips.shift() + '.wav';
        player.onended = play;
        player.play().catch(() => {
          if (player.onended === play) {
            silence();
            narrate = false;
            draw();
          }
        });
      }
      play();
      return;
    }
    const line = new SpeechSynthesisUtterance(story.title + ' ' + story.body);
    line.voice = voice();
    speechSynthesis.speak(line);
  }
  function advance(delta) {
    index = (index + delta + edition.stories.length) % edition.stories.length;
    elapsed = 0;
    stamp = '';
    draw();
  }
  function show(open) {
    if (!timer) {
      timer = setInterval(() => {
        if (obstructed()) {
          if (narrate) silence();
          return;
        }
        if (edition.stories.length > 1 && ++elapsed >= 12) advance(1);
        else if (Date.now() - last > 60000) draw();
      }, 1000);
    }
    if ((!peek.open && !actions.open && !gallery.open) || !edition) {
      const next = eveningEdition(open);
      if (index && edition) {
        const prior = edition.stories[index];
        index = Math.max(
          0,
          next.stories.findIndex((s) => s.t?.id === prior.t?.id && s.tag === prior.tag),
        );
      }
      edition = next;
      last = Date.now();
    }
    const { stories, bars, finished, waiting } = edition;
    const story = stories[index];
    sceneId = story.t?.id;
    const total = stories.length;
    const available = tvSettings.clips || (!!voice() && !!window.SpeechSynthesisUtterance);
    screenKeys(
      total > 1 && ['← →', 'Story'],
      sceneId && ['OK', 'Peek'],
      available && ['1', narrate ? 'Mute' : 'Narrate', () => key(49)],
    );
    $('#activity').textContent = 'Edition   ' + (index + 1) + ' / ' + total;
    const id = JSON.stringify([index, story.title, story.body, sceneId]);
    const animate = stamp !== id;
    const stage = $('#feature');
    if (
      !animate &&
      stage.dataset.counts === JSON.stringify([total, bars, finished, waiting]) &&
      stage.children.length
    )
      return;
    stage.dataset.counts = JSON.stringify([total, bars, finished, waiting]);
    stamp = id;
    const desk = element('div', '', 'desk');
    const logo = element('div', 'T3    /    THE EVENING BULLETIN', 'newsLogo');
    logo.append(
      element(
        'span',
        new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }),
      ),
    );
    const copy = element('button', '', 'newsCopy');
    copy.append(
      element('div', story.tag.toUpperCase()),
      element('h1', story.title),
      element('p', story.body),
    );
    copy.disabled = !sceneId;
    copy.onclick = () => openPeek(sceneId);
    const chart = element('div', '', 'newsChart');
    chart.append(element('div', 'ACTIVE TODAY   /   THREADS'));
    for (const [name, n] of bars) {
      const bar = element('div', name, 'newsBar');
      bar.style.setProperty('--value', (100 * n) / bars[0][1] + '%');
      bar.append(element('span', n));
      chart.append(bar);
    }
    if (!bars.length) chart.append(element('h2', 'A quiet day'));
    const ticker = element('div', '', 'ticker');
    ticker.append(element('strong', finished + ' finished'), element('strong', waiting + ' awaiting input'));
    if (total > 1)
      for (const dir of [-1, 1]) {
        const b = element('button', dir < 0 ? '‹ Previous' : 'Next ›');
        b.onclick = () => advance(dir);
        ticker.append(b);
      }
    desk.append(logo, copy, studio, chart, ticker);
    stage.replaceChildren(desk);
    presenters ??= createCatAlley(studio);
    presenters.present(0, index % 2);
    if (!animation)
      animation = setInterval(() => {
        if (!obstructed() && !reducedMotion.matches) presenters.present(performance.now() / 1000, index % 2);
      }, 80);
    if (animate) speak(story);
  }
  function key(k) {
    if (k === 13 && sceneId) openPeek(sceneId);
    else if ([37, 39].includes(k)) advance(k === 37 ? -1 : 1);
    else if (k === 49 && (voice() || tvSettings.clips)) {
      narrate = !narrate;
      if (narrate) speak(edition.stories[index]);
      else silence();
      draw();
    } else return false;
    return true;
  }
  return {
    show,
    key,
    stop() {
      clearInterval(animation);
      animation = null;
      clearInterval(timer);
      timer = null;
      stamp = '';
      elapsed = index = 0;
      if (narrate) silence();
      narrate = false;
    },
  };
})();
