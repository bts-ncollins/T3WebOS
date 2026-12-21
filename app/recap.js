'use strict';
const recap = (() => {
  const prompt = document.getElementById('returnOffer');
  let generation = 0,
    index = 0,
    timer,
    spent = 0,
    paused = false,
    prior = 'duty';
  const load = (key) => {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  };
  const save = (key, v) => {
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch {}
  };
  let latest = load('lastRecap') || { stories: [] };
  const signal = (t) =>
    needsInput(t)
      ? [
          t.pendingRuntimeRequest?.id,
          t.hasActionableProposedPlan ? t.latestRunId || 'plan' : '',
          t.pendingGuestMessageCount,
        ].join('|')
      : '';
  function leave(list) {
    generation++;
    if (prompt.open) prompt.close();
    const pending = list.filter(needsInput).map((t) => [t.id, signal(t)]);
    save('leftAt', { at: Date.now(), pending });
  }
  function digest(list, records, before, until) {
    const decisions = new Map(before.pending);
    const items = [];
    const byId = new Map(list.map((t) => [t.id, t]));
    for (const record of records) {
      const t = byId.get(record.id);
      if (!t || t.archivedAt || t.deletedAt) continue;
      function add(kind, time, priority) {
        if (time > before.at && time <= until) items.push({ id: t.id, kind, time, priority });
      }
      if (signal(t) && signal(t) !== decisions.get(t.id)) {
        const request = record.requests.find((q) => q.id === t.pendingRuntimeRequest?.id);
        const when = request?.start || Date.parse(t.updatedAt);
        add('Needs input', when > before.at ? when : until, 0);
      }
      for (const r of record.runs) {
        if (r.status === 'failed') add('Run failed', r.end, 1);
        if (r.status === 'completed') add('Completed', r.end, 2);
      }
      for (const a of record.agents) {
        add('Agent started', a.start, 3);
        add('Agent returned', a.end, 3);
      }
    }
    items.sort((a, b) => a.priority - b.priority || b.time - a.time);
    return {
      stories: items.slice(0, 6).sort((a, b) => a.time - b.time),
      count: items.length,
      partial: records.some((r) => r.partial),
      from: before.at,
      until,
    };
  }
  async function returned(list) {
    const departure = load('leftAt');
    if (!departure || document.hidden) return;
    localStorage.removeItem('leftAt');
    const until = Date.now(),
      run = ++generation;
    const changed = list.filter(
      (t) =>
        !t.archivedAt &&
        !t.deletedAt &&
        (needsInput(t) ||
          [t.updatedAt, t.latestRunCompletedAt, t.latestRunStartedAt].some(
            (d) => Date.parse(d) > departure.at,
          )),
    );
    const valid = () => run === generation && !document.hidden;
    const records = await readHistory(changed, valid);
    if (!valid()) return;
    const digestNow = digest(list, records, departure, until);
    if (!digestNow.stories.length) return;
    latest = digestNow;
    save('lastRecap', latest);
    index = spent = 0;
    paused = false;
    if (view === 'recap' && dashboard) draw();
    if (actions.open || picker.open || gallery.open || multi.editing) return;
    prompt.querySelector('p').textContent =
      latest.count +
      ' change' +
      (latest.count === 1 ? '' : 's') +
      ' since ' +
      time(latest.from) +
      (latest.partial ? ' · Partial history' : ' · Visible threads');
    keyGuide('offerKeys', ['OK', 'Watch recap', () => respond(13)], ['Back', 'Skip', () => respond(461)]);
    prompt.showModal();
  }
  function respond(k) {
    if (![13, 461, 27].includes(k)) return;
    prompt.close();
    if (k === 13) {
      if (peek.open) closePeek();
      selectDashboard('recap');
    }
  }
  prompt.oncancel = (e) => {
    e.preventDefault();
    respond(461);
  };
  const time = (ms) => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  function jump(n) {
    if (!latest.stories.length) return;
    index = (n + latest.stories.length) % latest.stories.length;
    spent = 0;
    draw();
  }
  function key(k) {
    if (k === 13 && sceneId) openPeek(sceneId);
    else if (k === 37 || k === 39) jump(index + (k === 37 ? -1 : 1));
    else if (k === 38 || k === 40 || k === 19) {
      if (spent >= duration()) {
        index = spent = 0;
        paused = false;
      } else paused = !paused;
      draw();
    } else if (k === 27 || k === 461) changeView(prior);
    else return false;
    return true;
  }
  const duration = () => 30000 / Math.max(1, latest.stories.length);
  function stitch(stories, current, colour) {
    const cloth = element('canvas', '', 'stitches');
    cloth.width = 1800;
    cloth.height = 330;
    const g = cloth.getContext('2d');
    const thread = ['#f2be65', '#ff8774', '#88dfaf', '#b6a6ff'];
    g.lineCap = 'round';
    const mid = (i) => 900 + ((i - (stories.length - 1) / 2) * 1560) / stories.length;
    function trace(c, width, dash, shift) {
      g.strokeStyle = c;
      g.lineWidth = width;
      g.setLineDash(dash);
      g.beginPath();
      g.moveTo(0, 115 + shift);
      for (let i = 0; i < stories.length; i++) {
        const x = mid(i);
        g.bezierCurveTo(x - 50, 115 + shift, x - 78, 250 + shift, x, 228 + shift);
        g.bezierCurveTo(x + 95, 206 + shift, x + 5, 122 + shift, x, 173 + shift);
        g.bezierCurveTo(x - 3, 242 + shift, x + 58, 115 + shift, x + 106, 115 + shift);
      }
      g.lineTo(1800, 115 + shift);
      g.stroke();
    }
    trace('#050409', 19, [], 6);
    trace('#916758', 12, [], 0);
    trace('#f5d2a8', 7, [8, 7], -3);
    stories.forEach((s, i) => {
      const x = mid(i),
        y = 188;
      g.fillStyle = '#120e18';
      g.beginPath();
      g.arc(x, y, 46, 0, 7);
      g.fill();
      g.strokeStyle = thread[s.priority];
      g.lineWidth = i === current ? 12 : 6;
      g.setLineDash([5, 7]);
      g.stroke();
      g.fillStyle = thread[s.priority];
      g.font = 'bold 41px Nunito';
      g.textAlign = 'center';
      g.fillText(i + 1, x, y + 14);
      if (i === current) {
        g.beginPath();
        g.moveTo(x, 125);
        g.lineTo(x + 27, 15);
        g.strokeStyle = '#f2ecdd';
        g.lineWidth = 5;
        g.setLineDash([]);
        g.stroke();
        g.fillStyle = colour;
        g.beginPath();
        g.arc(x + 28, 14, 13, 0, 7);
        g.fill();
      }
    });
    return cloth;
  }
  function show(open) {
    const stage = $('#feature'),
      stories = latest.stories;
    const item = stories[index];
    const t = item && open.find((t) => t.id === item.id);
    sceneId = t?.id;
    $('#activity').textContent = item ? time(latest.from) + '  —  ' + time(latest.until) : '';
    if (!item) {
      stage.replaceChildren(
        element('h1', 'All caught up'),
        element('p', 'Highlights appear here after you return to the app.'),
      );
      screenKeys(['Back', 'Return']);
      return;
    }
    if (!timer)
      timer = setInterval(() => {
        if (obstructed() || paused || prompt.open) return;
        spent += 200;
        stage.style.setProperty('--played', Math.min(100, (100 * spent) / duration()) + '%');
        if (spent >= duration()) {
          if (index < stories.length - 1) jump(index + 1);
          else {
            paused = true;
            draw();
          }
        }
      }, 200);
    stage.style.setProperty('--played', Math.min(100, (100 * spent) / duration()) + '%');
    const strip = element('div', '', 'moments');
    stories.forEach((s, i) => {
      const chip = element('button', time(s.time));
      chip.append(element('span', s.kind));
      chip.onclick = () => jump(i);
      chip.dataset.phase = i < index ? 'past' : i === index ? 'now' : 'future';
      strip.append(chip);
    });
    const title = element('button', t?.title || 'Thread no longer available', 'recapTitle');
    title.disabled = !t;
    title.onclick = () => openPeek(sceneId);
    stage.dataset.kind = item.priority;
    stage.replaceChildren(
      element('div', 'WHILE YOU WERE AWAY   /   ' + (index + 1) + ' OF ' + stories.length, 'recapTag'),
      element('h2', item.kind + '   ·   ' + (projects.get(t?.projectId) || 'T3')),
      title,
      element(
        'p',
        (latest.partial ? 'Partial history' : 'Visible threads') +
          '   ·   ' +
          latest.count +
          (latest.count === 1 ? ' recorded change' : ' recorded changes') +
          (paused ? '   /   Paused' : ''),
      ),
      stitch(stories, index, getComputedStyle(stage).getPropertyValue('--spot')),
      strip,
    );
    screenKeys(
      ['← →', 'Skip'],
      ['↑ ↓', paused ? (spent >= duration() ? 'Replay' : 'Resume') : 'Pause', () => key(40)],
      sceneId && ['OK', 'Peek'],
      ['Back', 'Exit', () => key(461)],
    );
  }
  return {
    leave,
    returned,
    digest,
    prompt,
    respond,
    show,
    key,
    enter(v) {
      if (v !== 'recap') prior = v;
    },
    stop() {
      clearInterval(timer);
      timer = null;
      index = spent = 0;
      paused = false;
    },
  };
})();
editions.recap = recap;
