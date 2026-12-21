'use strict';
const HOUR = 3600000;
function summarise(records, now, span, provider, prices) {
  const since = now - span * HOUR,
    inRange = (t) => since <= t && t <= now;
  const bins = Array(24).fill(0),
    times = [],
    byThread = new Set(),
    models = new Map();
  let completed = 0,
    failed = 0,
    wait = 0,
    live = 0,
    partial = false,
    detailed = 0;
  for (const record of records) {
    const runs = record.runs.filter((r) => !provider || r.provider === provider);
    if (provider && !runs.length) continue;
    const runIds = new Set(runs.map((r) => r.id));
    partial ||= record.partial;
    if (record.detailed) detailed++;
    for (const r of runs) {
      if (
        !inRange(r.start) &&
        !inRange(r.end) &&
        !(r.start < since && (r.end > since || ['running', 'waiting'].includes(r.status)))
      )
        continue;
      byThread.add(record.id);
      if (inRange(r.start)) bins[new Date(r.start).getHours()]++;
      if (inRange(r.end) && r.status === 'completed') completed++;
      if (inRange(r.end) && r.status === 'failed') failed++;
      const turns = r.usage || [{ model: r.model }];
      for (const u of turns) {
        if (Number.isFinite(u.at) && !inRange(u.at)) continue;
        const name = u.model || 'Unknown model';
        const m = models.get(name) || {
          name,
          runs: new Set(),
          tokens: null,
          cost: null,
          partial: false,
          unpriced: false,
        };
        models.set(name, m);
        m.runs.add(r.id || record.id);
        const rates = prices[name];
        if (!u.complete) m.partial = true;
        if (Number.isFinite(u.input) && Number.isFinite(u.output)) {
          m.tokens = (m.tokens || 0) + u.input + u.output;
          if (
            Array.isArray(rates) &&
            [2, 4].includes(rates.length) &&
            rates.every((v) => Number.isFinite(v) && v >= 0) &&
            (!(u.cached || u.write) || rates.length === 4)
          ) {
            // Optional rates use separate input, output, cache-read and cache-write buckets.
            const [input, output, read = 0, write = 0] = rates;
            m.cost =
              (m.cost || 0) +
              (u.input * input + u.output * output + (u.cached || 0) * read + (u.write || 0) * write) / 1e6;
          } else m.unpriced = true;
        } else m.unpriced = true;
      }
    }
    for (const a of record.agents) {
      if (provider && !runIds.has(a.runId)) continue;
      const end = a.active ? now : a.end;
      if (!(a.start < end && end > since && a.start <= now)) continue;
      times.push([Math.max(a.start, since), 1], [Math.min(end, now), -1]);
      if (a.active) live++;
      byThread.add(record.id);
    }
    for (const q of record.requests) {
      if (provider && !runIds.has(q.runId)) continue;
      const end = q.pending ? now : q.end;
      if (!(q.start < end && end > since && q.start <= now)) continue;
      wait += Math.min(now, end) - Math.max(q.start, since);
      byThread.add(record.id);
    }
  }
  let count = 0,
    peak = 0;
  times.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const [, step] of times) {
    count += step;
    peak = Math.max(peak, count);
  }
  return {
    completed,
    failed,
    bins,
    byThread,
    partial,
    detailed,
    wait,
    live,
    peak,
    models: [...models.values()].sort((a, b) => b.runs.size - a.runs.size),
  };
}
function ridgeline(bins) {
  const canvas = element('canvas', '');
  canvas.width = 1680;
  canvas.height = 304;
  const g = canvas.getContext('2d');
  const max = Math.max(...bins, 1);
  for (let i = 0; i < 24; i++) {
    const x = i * 70,
      h = (174 * bins[i]) / max;
    const left = ((174 * Math.min(bins[i], bins[i - 1] || 0)) / max) * 0.67;
    const right = ((174 * Math.min(bins[i], bins[i + 1] || 0)) / max) * 0.67;
    function face(points, color) {
      g.fillStyle = color;
      g.beginPath();
      for (const [dx, dy] of points) g.lineTo(x + dx, 222 - dy);
      g.fill();
    }
    face(
      [
        [0, 0],
        [0, left],
        [35, h],
        [49, 0],
      ],
      '#aa5736',
    );
    face(
      [
        [35, h],
        [70, right],
        [70, 0],
        [49, 0],
      ],
      '#573333',
    );
    face(
      [
        [0, left],
        [35, h],
        [22, h * 0.49],
      ],
      '#efa45a',
    );
    face(
      [
        [35, h],
        [60, h * 0.24],
        [70, right],
      ],
      '#cb7754',
    );
    g.fillStyle = bins[i]
      ? 'hsl(' + (16 + (26 * bins[i]) / max) + ' 83% ' + (34 + (39 * bins[i]) / max) + '%)'
      : '#262324';
    g.fillRect(x + 2, 227, 66, 17);
    g.font = 'bold 25px Nunito';
    g.textAlign = 'center';
    g.fillStyle = '#dbc7b0';
    g.fillText(String(i).padStart(2, '0'), x + 35, 282);
    if (bins[i]) {
      g.fillStyle = '#fff0cd';
      g.fillText(bins[i], x + 35, 210 - h);
    }
  }
  canvas.setAttribute('aria-label', bins.map((v, i) => i + 'h ' + v).join(', '));
  return canvas;
}
editions.observatory = (() => {
  const ranges = [6, 24, 168],
    cache = new Map();
  let range = 1,
    project,
    provider,
    rows = [],
    projectIds = [],
    providers = [],
    modelPage = 0,
    modelCount = 0;
  let generation = 0,
    fetching = false,
    timer,
    done = 0,
    total = 0;
  function refresh(list) {
    if (fetching || document.hidden || typeof api !== 'function') return;
    const queue = list.filter((t) => {
      const prior = cache.get(t.id);
      return (
        !prior ||
        (prior.version !== t.updatedAt && Date.now() - prior.at > 30000) ||
        Date.now() - prior.at > 300000
      );
    });
    if (!queue.length) return;
    fetching = true;
    done = 0;
    total = queue.length;
    const run = ++generation;
    const valid = () => run === generation && !document.hidden;
    const versions = new Map(queue.map((t) => [t.id, t.updatedAt]));
    readHistory(queue, valid, (n, total, record) => {
      done = n;
      cache.set(record.id, { version: versions.get(record.id), at: Date.now(), record });
      if (n % 8 === 0) draw();
    }).then(() => {
      if (run !== generation) return;
      fetching = false;
      if (!valid()) return;

      if (cache.size > 300)
        for (const id of cache.keys()) if (!list.some((t) => t.id === id)) cache.delete(id);
      draw();
    });
  }
  function option(label, k) {
    const b = element('button', label);
    b.onclick = () => key(k);
    return b;
  }
  function show(open) {
    timer ??= setInterval(() => {
      if (!document.hidden) draw();
    }, 30000);
    const stage = $('#feature'),
      now = Date.now(),
      hours = ranges[range];
    const list = open.filter(
      (t) =>
        stateOf(t) ||
        [t.updatedAt, t.latestRunStartedAt, t.latestRunCompletedAt].some(
          (d) => Date.parse(d) >= now - hours * HOUR,
        ),
    );
    list.sort((a, b) => rank(a) - rank(b) || Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    projectIds = [...new Set(list.map((t) => t.projectId).filter(Boolean))].sort((a, b) =>
      String(projects.get(a)).localeCompare(String(projects.get(b))),
    );
    if (!projectIds.includes(project)) project = undefined;
    const group = list.filter((t) => !project || project === t.projectId);
    refresh(group);
    const records = group.map((t) => cache.get(t.id)?.record || historyRecord(t));
    providers = [
      ...new Set(records.flatMap((r) => r.runs.map((run) => run.provider)).filter(Boolean)),
    ].sort();
    if (!providers.includes(provider)) provider = undefined;
    const s = summarise(records, now, hours, provider, tvSettings.prices);
    rows = group.filter((t) => s.byThread.has(t.id) || (!provider && stateOf(t)));
    if (!rows.some((t) => t.id === sceneId)) sceneId = rows[0]?.id;
    const selectedRow = rows.find((t) => t.id === sceneId);
    const index = rows.indexOf(selectedRow);
    const filters = element('div', '', 'filters');
    filters.append(
      option(hours === 168 ? 'Last 7 days' : 'Last ' + hours + ' hours', 39),
      option(project ? projects.get(project) : 'All projects', 49),
      option(provider || 'All providers', 50),
    );
    const note = fetching
      ? 'Reading history   ' + done + ' / ' + total
      : s.partial
        ? 'Partial history'
        : 'Visible threads';
    filters.append(element('span', note));
    const stats = element('div', '', 'measurements');
    const time =
      s.wait >= HOUR
        ? (s.wait / HOUR).toFixed(1) + 'h'
        : s.wait >= 60000
          ? Math.round(s.wait / 60000) + 'm'
          : s.wait > 0
            ? Math.max(1, Math.round(s.wait / 1000)) + 's'
            : '0m';
    for (const [value, label] of [
      [s.completed, 'Completed runs'],
      [s.failed, 'Failed runs'],
      [s.detailed ? s.live + ' / ' + s.peak : '—', 'Agents now / peak'],
      [s.detailed ? time : '—', 'Request wait · total'],
    ]) {
      const unit = element('div', '');
      unit.append(element('strong', value), element('span', label));
      stats.append(unit);
    }
    const split = element('div', '', 'scopeFoot');
    const roll = element('div', '', 'usage');
    modelCount = Math.ceil(s.models.length / 3);
    if (modelPage >= modelCount) modelPage = 0;
    const tableHead = element('div', '', 'usageRow scopeLabel');
    for (const label of ['MODEL  /  RUNS', 'TOKENS', 'EST. USD']) tableHead.append(element('span', label));
    roll.append(tableHead);
    for (const m of s.models.slice(3 * modelPage, 3 * modelPage + 3)) {
      const line = element('div', '', 'usageRow');
      const tokens = m.tokens == null ? '—' : m.tokens.toLocaleString() + (m.partial ? '+' : '');
      const cost =
        m.cost == null
          ? '—'
          : (m.cost > 0 && m.cost < 0.01 ? '<0.01' : m.cost.toFixed(2)) +
            (m.unpriced || m.partial ? '+' : '');
      line.append(
        element('span', m.name + '   × ' + m.runs.size),
        element('span', tokens),
        element('span', cost),
      );
      roll.append(line);
    }
    if (!s.models.length) roll.append(element('p', 'No model records in this range.'));
    const selection = element('div', '', 'scopeThread');
    const b = element('button', selectedRow?.title || 'No threads in this range');
    b.disabled = !selectedRow;
    b.onclick = () => openPeek(sceneId);
    selection.append(
      element(
        'div',
        selectedRow
          ? index + 1 + ' / ' + rows.length + '    ' + (projects.get(selectedRow.projectId) || 'Thread')
          : 'THREADS',
        'scopeLabel',
      ),
      b,
    );
    split.append(roll, selection);
    stage.replaceChildren(
      filters,
      stats,
      element('div', 'RUN STARTS BY LOCAL HOUR', 'scopeLabel'),
      ridgeline(s.bins),
      split,
      element(
        'div',
        '—  Unavailable      +  Partial total      ·      Brighter hours have more starts',
        'legend',
      ),
    );
    $('#activity').textContent = rows.length + ' threads';
    screenKeys(
      ['← →', 'Range'],
      ['1', 'Project'],
      ['2', 'Provider'],
      modelCount > 1 && ['3', 'Models', () => key(51)],
      rows.length > 1 && ['↑ ↓', 'Thread', () => key(40)],
      selectedRow && ['OK', 'Peek'],
    );
  }
  function next(list, current) {
    return [undefined, ...list][(list.indexOf(current) + 2) % (list.length + 1)];
  }
  function key(k) {
    if (k === 13 && sceneId) {
      openPeek(sceneId);
      return true;
    }
    if (k === 37 || k === 39) range = (range + (k === 37 ? 2 : 1)) % 3;
    else if (k === 49) {
      project = next(projectIds, project);
      provider = undefined;
    } else if (k === 50) provider = next(providers, provider);
    else if (k === 51 && modelCount) modelPage = (modelPage + 1) % modelCount;
    else if ((k === 38 || k === 40) && rows.length) {
      const i = rows.findIndex((t) => t.id === sceneId);
      sceneId = rows[(i + (k === 38 ? -1 : 1) + rows.length) % rows.length].id;
    } else return false;
    if ([37, 39, 49, 50].includes(k)) modelPage = 0;
    draw();
    return true;
  }
  return {
    show,
    key,
    stop() {
      generation++;
      fetching = false;
      clearInterval(timer);
      timer = null;
    },
  };
})();
