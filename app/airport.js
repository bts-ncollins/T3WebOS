'use strict';
editions.airport = (() => {
  let flights = [],
    visible = [],
    frame,
    targets = [];
  const routes = new Map(),
    calls = new Map();
  const radar = element('canvas', ''),
    board = element('div', '', 'flightBoard');
  radar.width = 1060;
  radar.height = 820;
  const g = radar.getContext('2d');
  function callsign(id) {
    if (!calls.has(id)) {
      let n = 100 + [...id].reduce((a, v) => (a * 31 + v.charCodeAt(0)) % 900, 0);
      while ([...calls.values()].includes(n)) n++;
      calls.set(id, n);
    }
    return 'T3 ' + calls.get(id);
  }
  function phase(t) {
    if (needsInput(t)) return 'Clearance';
    if (t.status === 'failed') return 'Emergency';
    if (t.status === 'waiting' || t.blockedOnThreadWait) return 'Holding';
    if (['queued', 'starting', 'preparing'].includes(t.status)) return 'Taxi';
    if (!stateOf(t)) return t.status === 'completed' ? 'Landed' : 'Diverted';
    return 'Airborne';
  }
  const colour = {
    Clearance: '#ffd26c',
    Emergency: '#ff726e',
    Holding: '#c4a7ff',
    Airborne: '#77ffe0',
    Taxi: '#9ed2ff',
    Landed: '#a7c3c8',
    Diverted: '#ffad90',
  };
  function path(points, color, width = 2) {
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }
  function paint(now) {
    cancelAnimationFrame(frame);
    if (document.hidden || currentEdition !== editions.airport) return;
    const time = reducedMotion.matches ? 0 : now / 1000;
    g.fillStyle = '#020e16';
    g.fillRect(0, 0, 1060, 820);
    g.save();
    g.translate(515, 414);
    for (let i = -10; i <= 10; i++) {
      path(
        [
          [-550, i * 55],
          [550, i * 55],
        ],
        '#0d2b34',
        1,
      );
      path(
        [
          [i * 55, -430],
          [i * 55, 430],
        ],
        '#0d2b34',
        1,
      );
    }
    for (let r = 88; r <= 440; r += 88) {
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.strokeStyle = '#23505a';
      g.stroke();
    }
    for (let n = 0; n < 72; n++) {
      path(
        [
          [0, -365],
          [0, n % 3 ? -373 : -382],
        ],
        '#447881',
        2,
      );
      g.rotate(Math.PI / 36);
    }
    g.save();
    g.rotate(time * 0.48);
    for (let i = 0; i < 54; i++) {
      g.rotate(0.02);
      path(
        [
          [0, 0],
          [0, -405],
        ],
        'rgba(82,245,200,' + i / 420 + ')',
        9,
      );
    }
    path(
      [
        [0, 0],
        [0, -405],
      ],
      '#4bb5a9',
    );
    g.restore();
    g.rotate(-0.35);
    path(
      [
        [-166, 0],
        [166, 0],
      ],
      '#446277',
      40,
    );
    path(
      [
        [-166, 0],
        [166, 0],
      ],
      '#172533',
      35,
    );
    g.setLineDash([12, 9]);
    path(
      [
        [-160, 0],
        [160, 0],
      ],
      '#f3ddb9',
    );
    g.setLineDash([]);
    for (let i = -9; i <= 9; i++)
      for (const y of [-17, 17]) {
        g.fillStyle = '#ffc268';
        g.fillRect(i * 17, y, 4, 3);
      }
    g.restore();
    g.font = 'bold 20px Nunito';
    g.fillStyle = '#83aeb8';
    g.fillText('N   360°', 478, 26);
    g.fillText('T3  /  APPROACH', 25, 40);
    g.fillText('RWY  07  /  25', 28, 790);
    targets = [];
    visible.forEach(({ id, mode, since }, i) => {
      const color = colour[mode],
        active = sceneId === id;
      const angle = i * 2.4 + 0.3 + time * (mode === 'Holding' ? 0.26 : 0.075);
      const r = 195 + 73 * (i % 3);
      let x = 515 + Math.cos(angle) * r,
        y = 414 + Math.sin(angle) * r,
        a = angle + Math.PI / 2;
      const progress = reducedMotion.matches ? 1 : Math.min(1, (now - since) / 7200);
      const land = mode === 'Landed';
      if (land || mode === 'Taxi') {
        const tx = land ? 138 + i * 142 : 144 + i * 123,
          ty = land ? 739 : 680 - i * 12;
        x = land ? 70 + (tx - 70) * progress : tx + Math.sin(time * 0.5) * 28;
        y = land ? 260 + (ty - 260) * progress : ty;
        a = land && progress < 1 ? 0.78 : -0.35;
      } else if (mode === 'Airborne' && progress < 1) {
        x = 380 + (x - 380) * progress;
        y = 460 + (y - 460) * progress;
        a = Math.atan2(y - 460, x - 380);
      }
      targets.push({ x, y, id });
      g.save();
      g.translate(x, y);
      g.rotate(a);
      for (let k = 1; k <= 6; k++) {
        g.fillStyle = color;
        g.globalAlpha = (7 - k) / 9;
        g.fillRect(-k * 12 - 22, 0, 5, 3);
      }
      g.globalAlpha = 1;
      g.fillStyle = color;
      g.fill(
        new Path2D(
          'M26 0Q26 -4 7 -4L-6 -25H-12L-6 -4L-19 -3L-24 -11H-28L-26 0L-28 11H-24L-19 3L-6 4L-12 25H-6L7 4Q26 4 26 0',
        ),
      );
      g.restore();
      if (active) {
        g.beginPath();
        g.arc(x, y, 34, 0, 7);
        g.strokeStyle = color;
        g.lineWidth = 3;
        g.stroke();
      }
      g.font = 'bold 23px Nunito';
      g.fillStyle = '#000c';
      g.fillRect(x + 26, y - 50, 97, 33);
      g.fillStyle = color;
      g.fillText(callsign(id), x + 35, y - 26);
    });
    if (!reducedMotion.matches) frame = requestAnimationFrame(paint);
  }
  function hit(e) {
    const b = radar.getBoundingClientRect();
    return targets.find(
      (p) =>
        Math.hypot(
          ((e.clientX - b.left) * 1060) / b.width - p.x,
          ((e.clientY - b.top) * 820) / b.height - p.y,
        ) < 46,
    );
  }
  function open(id) {
    sceneId = id;
    openPeek(id);
  }
  radar.onclick = (e) => {
    const p = hit(e);
    if (p) open(p.id);
  };
  radar.onpointermove = (e) => {
    radar.style.cursor = hit(e) ? 'pointer' : 'default';
  };
  function show(openThreads) {
    if (!radar.isConnected) $('#feature').append(radar, board);
    const { active, recent } = dashboardData(openThreads, Date.now(), hours);
    flights = [
      ...active,
      ...openThreads.filter((t) => !stateOf(t) && ['waiting', 'preparing', 'starting'].includes(t.status)),
      ...recent,
    ];
    const index = Math.max(
      0,
      flights.findIndex((t) => t.id === sceneId),
    );
    sceneId = flights[index]?.id;
    const start = Math.floor(index / 6) * 6;
    visible = flights.slice(start, start + 6).map((t) => {
      const mode = phase(t);
      if (routes.get(t.id)?.mode !== mode) routes.set(t.id, { id: t.id, mode, since: performance.now() });
      return { ...routes.get(t.id), thread: t };
    });
    for (const id of routes.keys()) if (!flights.some((t) => t.id === id)) routes.delete(id);
    $('#activity').textContent = flights.length + ' flights   ·   ' + hours + 'h';
    board.replaceChildren(
      element(
        'div',
        'CONTROL TOWER   /   ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        'tower',
      ),
      element('h2', flights.length ? 'Flight board' : 'Clear skies'),
    );
    for (const { thread: t, id, mode } of visible) {
      const row = element('button', '');
      row.style.setProperty('--flight', colour[mode]);
      row.setAttribute('aria-pressed', String(sceneId === id));
      row.append(
        element('strong', callsign(id)),
        element('span', projects.get(t.projectId) || 'Unassigned'),
        element('em', mode),
        element('small', t.title),
      );
      row.onclick = () => open(id);
      board.append(row);
    }
    screenKeys(
      ['↑ ↓', 'Flight'],
      flights.length > 6 && ['← →', 'Page ' + (start / 6 + 1) + '/' + Math.ceil(flights.length / 6)],
      sceneId && ['OK', 'Peek'],
    );
    paint(performance.now());
  }
  function key(k) {
    if (k === 13 && sceneId) openPeek(sceneId);
    else if ([37, 38, 39, 40].includes(k) && flights.length) {
      const i = flights.findIndex((t) => t.id === sceneId);
      sceneId = flights[(i + { 37: -6, 38: -1, 39: 6, 40: 1 }[k] + flights.length * 6) % flights.length].id;
      draw();
    } else return false;
    return true;
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && view === 'airport') draw();
  });
  return {
    show,
    key,
    phase,
    stop() {
      cancelAnimationFrame(frame);
    },
  };
})();
