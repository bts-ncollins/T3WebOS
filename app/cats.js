'use strict';

let forecast,
  nextForecast = 0;
function localSky() {
  const config = tvSettings.climate;
  if (config && Date.now() > nextForecast && !document.hidden) {
    nextForecast = Date.now() + 15 * 60000;
    const query = new URLSearchParams({
      ...config,
      current: 'weather_code,temperature_2m',
      daily: 'sunrise,sunset',
      timeformat: 'unixtime',
      forecast_days: '1',
    });
    fetch('https://api.open-meteo.com/v1/forecast?' + query, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(8000),
    })
      .then((r) => r.json())
      .then(({ current, daily }) => {
        forecast = {
          code: current.weather_code,
          temp: Math.round(current.temperature_2m),
          dawn: daily.sunrise[0] * 1000,
          dusk: daily.sunset[0] * 1000,
          at: Date.now(),
        };
        if (dashboard && view === 'cats') draw();
      })
      .catch(() => {
        nextForecast = Date.now() + 5 * 60000;
      });
  }
  return forecast && Date.now() - forecast.at < 3600000 ? forecast : null;
}
// Each coat stays with its thread while the cat lives in the alley.
const catCoats = [
  {
    name: 'Aristotle',
    breed: 'Siberian forest cat',
    fur: '#b78661',
    shade: '#5b3938',
    light: '#efbe8b',
    bib: '#fff0d0',
    eyes: '#aee677',
    tag: '#ffd37b',
    tabby: true,
    long: true,
  },
  {
    name: 'Primrose',
    breed: 'Grey & white',
    fur: '#8992a8',
    shade: '#414862',
    light: '#bfc9db',
    bib: '#fffaf1',
    eyes: '#83e1c0',
    tag: '#98e4ff',
    blaze: true,
  },
  {
    name: 'Toast',
    breed: 'Ginger tabby',
    fur: '#f08a41',
    shade: '#ab4c2e',
    light: '#ffc174',
    bib: '#ffefd5',
    eyes: '#9cda7c',
    tag: '#ff956f',
    tabby: true,
  },
  {
    name: 'Fig',
    breed: 'Tuxedo',
    fur: '#34344c',
    shade: '#171627',
    light: '#696586',
    bib: '#fff6e9',
    eyes: '#f6cb60',
    tag: '#d2a4ff',
    blaze: true,
  },
  {
    name: 'Mochi',
    breed: 'Seal point',
    fur: '#edcfab',
    shade: '#664348',
    light: '#fff1d9',
    bib: '#fff4e3',
    eyes: '#90deff',
    tag: '#88efc8',
    mask: true,
  },
  {
    name: 'Clover',
    breed: 'Silver tabby',
    fur: '#b6afab',
    shade: '#655e72',
    light: '#ede6dc',
    bib: '#fff6e3',
    eyes: '#eac054',
    tag: '#ffaccc',
    tabby: true,
  },
];
function memory(key) {
  try {
    return new Map(JSON.parse(localStorage.getItem(key) || '[]'));
  } catch {
    return new Map();
  }
}
function remember(key, map) {
  while (map.size > 200) map.delete(map.keys().next().value);
  try {
    localStorage.setItem(key, JSON.stringify([...map]));
  } catch {}
}
const alleyCoats = memory('coats'),
  spots = memory('spots'),
  friends = memory('bonds');
const bond = (a, b) => JSON.stringify([a.projectId || a.id, b.projectId || b.id].sort());
const kittenCache = new Map();
function litter(t, open) {
  const kids = new Map();
  for (const k of open)
    if (k.lineage?.parentThreadId === t.id && k.lineage.relationshipToParent === 'subagent' && stateOf(k))
      kids.set(k.id, { childThreadId: k.id, title: k.title, status: k.status });
  for (const k of t.pendingBackgroundTasks || [])
    if (k.kind === 'subagent' && k.childThreadId && !k.remoteChild)
      kids.set(k.childThreadId, { childThreadId: k.childThreadId, title: k.description, status: 'pending' });
  // Some providers expose their linked children only on the parent projection.
  let cached = kittenCache.get(t.id);
  if (typeof api === 'function' && (!cached || Date.now() - cached.at > 30000)) {
    const item = { at: Date.now(), kids: cached?.kids || [] };
    kittenCache.set(t.id, item);
    if (kittenCache.size > 60) kittenCache.delete(kittenCache.keys().next().value);
    api('orchestration/threads/' + encodeURIComponent(t.id) + '/bounded?compactTurnItems=1')
      .then(({ projection }) => {
        const next = (projection.subagents || [])
          .filter(
            (a) => a.childThreadId && !a.remoteChild && ['running', 'pending', 'waiting'].includes(a.status),
          )
          .map(({ childThreadId, title, status }) => ({ childThreadId, title, status }));
        if (JSON.stringify(item.kids) === JSON.stringify(next)) return;
        item.kids = next;
        if (!document.hidden && dashboard && view === 'cats') draw();
      })
      .catch(() => {
        item.kids = [];
      });
  }
  for (const a of cached?.kids || []) kids.set(a.childThreadId, a);
  return [...kids.values()];
}
function alleyCat(index) {
  if (index < catCoats.length) return catCoats[index];
  const extra = [
    'Pepper',
    'Marmalade',
    'Misty',
    'Bean',
    'Basil',
    'Pebble',
    'Willow',
    'Pumpkin',
    'Bramble',
    'Luna',
    'Sage',
    'Biscuit',
  ];
  const n = index - catCoats.length;
  const name = extra[n % extra.length] + (n >= extra.length ? ' ' + (1 + Math.floor(n / extra.length)) : '');
  return { ...catCoats[2 + (n % 4)], name };
}
function alleyRoster(active, recent) {
  const eligible = new Map([...active, ...recent].map((t) => [t.id, t]));
  for (const id of alleyCoats.keys()) if (!eligible.has(id)) alleyCoats.delete(id);
  const used = new Set(alleyCoats.values());
  let coat = 0;
  for (const id of eligible.keys()) {
    if (alleyCoats.has(id)) continue;
    while (used.has(coat)) coat++;
    alleyCoats.set(id, coat);
    used.add(coat);
  }
  if (eligible.size) remember('coats', alleyCoats);
  // Preserve positions during handovers. Fill earlier streets with live work first.
  const ordered = Array.from(alleyCoats.keys(), (id) => eligible.get(id));
  for (let i = 6; i < ordered.length; i++) {
    if (!stateOf(ordered[i])) continue;
    const free = ordered.findIndex((t) => !stateOf(t));
    if (free >= 0 && Math.floor(free / 6) < Math.floor(i / 6))
      [ordered[free], ordered[i]] = [ordered[i], ordered[free]];
  }
  return ordered;
}

function createCatAlley(surface) {
  const g = surface.getContext('2d');
  const ground = 540,
    wall = 354,
    fence = 328;
  const pi = Math.PI,
    sin = Math.sin,
    cos = Math.cos;
  let cats = [],
    clock = 0,
    scale = 1,
    round = 0,
    rest = 3,
    still = false,
    meeting = null;
  const ink = '#241c32',
    blush = '#ec9a94';
  const mix = (a, b, t) => a + (b - a) * t;
  function oval(x, y, w, h, color, angle = 0) {
    g.beginPath();
    g.ellipse(x, y, w, h, angle, 0, 2 * pi);
    g.fillStyle = color;
    g.fill();
  }
  function shape(d, fill, stroke, width = 2) {
    const p = new Path2D(d);
    if (fill) {
      g.fillStyle = fill;
      g.fill(p);
    }
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = width;
      g.stroke(p);
    }
  }
  function gradient(y, end, ...colors) {
    const ramp = g.createLinearGradient(0, y, 0, end);
    colors.forEach((c, i) => ramp.addColorStop(i / (colors.length - 1), c));
    return ramp;
  }
  function local(x, y, angle, draw) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    draw();
    g.restore();
  }
  function glow(x, y, r, color) {
    const halo = g.createRadialGradient(x, y, 0, x, y, r);
    halo.addColorStop(0, color);
    halo.addColorStop(1, 'transparent');
    oval(x, y, r, r, halo);
  }
  function scenery() {
    // Coping stones and an uneven timber fence, both with a level landing rail.
    oval(190, 477, 318, 20, '#110d2480');
    g.fillStyle = '#31233b';
    g.fillRect(0, wall + 5, 486, 117);
    const bricks = ['#754052', '#854955', '#6b3e50', '#623950', '#724253'];
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 7; j++) {
        const x = j * 88 - (i % 2) * 44;
        if (x > 482) continue;
        const w = Math.min(84, 482 - x);
        g.fillStyle = gradient(372 + i * 25, 395 + i * 25, bricks[(j * 3 + i) % 5], '#452c46');
        g.fillRect(x, 372 + i * 25, w, 22);
        g.fillStyle = '#ffb77833';
        g.fillRect(x + 2, 372 + i * 25, w - 5, 2);
      }
    for (let i = 0; i < 5; i++) {
      g.fillStyle = gradient(wall - 2, wall + 17, '#efae78', '#b67266', '#6e3d50');
      g.fillRect(i * 100 - 6, wall - 2, 98, 17);
      g.fillStyle = '#ffd19a';
      g.fillRect(i * 100 - 6, wall - 3, 98, 3);
    }
    oval(1390, 479, 302, 20, '#110d2480');
    g.fillStyle = '#301e33';
    g.fillRect(1118, 411, 482, 22);
    for (let i = 0; i < 12; i++)
      local(1133 + i * 43, fence + 6, 0.018 * sin(i * 4), () => {
        const h = 142 + sin(i * 3) * 4;
        shape('M-18 0H18V' + h + 'H-18Z', gradient(0, 142, '#382337', '#8b554e', '#452b40'), ink, 3);
        shape('M-13 10Q-18 69 -11 130M7 11Q4 44 10 91T9 133', null, '#e193633e', 2);
        oval(-4, 84, 4, 4, ink);
        oval(-5, 83, 2, 1, '#f6c07e');
      });
    g.fillStyle = gradient(fence - 2, fence + 22, '#f9b66c', '#9e5945', '#4f2c3c');
    g.fillRect(1102, fence - 2, 498, 24);
    g.fillStyle = '#ffcd89';
    g.fillRect(1103, fence - 3, 497, 3);
    for (const [x, y, sign] of [
      [75, wall, 1],
      [412, wall, -1],
      [1190, fence, 1],
      [1532, fence, -1],
    ]) {
      for (let j = 0; j < 36; j++) {
        const dx = sign * (j % 4) * 20 + sin(j * 2) * 12,
          dy = 13 + (j % 4) * 7 + Math.floor(j / 4) * 8;
        oval(x + dx, y + dy, 15, 7, ['#253645', '#244747', '#396053', '#54724f'][j % 4], sin(j * 5) * 1.1);
        if (j % 7 === 2) oval(x + dx, y + dy, 5, 4, '#ff8873');
      }
    }
  }
  function bowl() {
    local(800, ground + 3, 0, () => {
      oval(0, 2, 67, 11, '#170f27aa');
      shape('M-47 -28H47L38 0Q0 9 -38 0Z', gradient(-28, 3, '#ffb570', '#e45e48', '#8e3341'), ink, 3);
      oval(0, -27, 49, 10, '#ffdb9f');
      oval(0, -27, 44, 7, '#692c32');
      for (let i = 0; i < 24; i++) {
        const h = 1.5 + sin(i * 6 + 1);
        oval(
          ((i % 8) - 3.5) * 10 + cos(i) * 2,
          -24 - Math.floor(i / 8) * 5 - h,
          5,
          4,
          i % 2 ? '#b85b32' : '#e99c55',
        );
      }
      shape('M-9 -12Q-2 -21 8 -12L15 -17V-7L8 -12Q0 -3 -9 -12', '#ffe3ac');
    });
  }

  // The rail and the wall stay at their original heights so paws touch the snow.
  function winterTrim() {
    for (const [x, y] of [
      [-5, wall],
      [1101, fence],
    ]) {
      local(x, y, 0, () => {
        shape(
          'M0 2Q12 -10 44 -3T120 -5T210 -4T310 -5T415 -3T500 -4L500 12Q478 18 445 12T350 13T244 14T128 13T0 12Z',
          gradient(-6, 18, '#fffefe', '#d6e4ff', '#8698d4'),
        );
        for (let i = 0; i < 27; i++) {
          const left = 7 + i * 18.5,
            tip = 16 + 14 * (1 + sin(i * 7.45));
          shape(
            'M' + (left - 4) + ' 10L' + left + ' ' + tip + 'L' + (left + 5) + ' 10Z',
            gradient(10, tip, '#c7dbfa', '#faffff'),
          );
        }
        for (let n = 0; n < 2; n++)
          local(n * 250, 0, 0, () => {
            shape('M0 25Q125 111 250 25', null, '#092737', 15);
            for (let i = 0; i <= 42; i++) {
              const f = i / 42;
              const h = 25 + 172 * f * (1 - f);
              oval(f * 250, h, 15, 7, i % 2 ? '#14604e' : '#1c8061', sin(i * 5) * 0.9);
              if (i % 7 === 0) {
                oval(f * 250, h + 6, 8, 9, i % 14 ? '#ffc353' : '#d82843');
                oval(f * 250 - 2, h + 3, 2.5, 2.5, '#fff6b4');
              }
            }
          });
      });
    }
  }
  function snow() {
    for (let i = 0; i < 186; i++) {
      const size = 1 + (i % 7) * 0.36;
      const x = ((i * 313.7 + clock * 9 + sin(clock * 0.7 + i) * size * 12) % 1640) - 20;
      const y = ((i * 97.73 + clock * (14 + size * 12)) % 750) - 15;
      oval(x, y, size, size, i % 3 ? '#e4f4ff96' : '#ffffffdf');
    }
    for (const [x, y] of [
      [-5, wall],
      [1101, fence],
    ]) {
      for (let i = 0; i < 20; i++) {
        const f = ((i % 10) + 0.5) / 10;
        const bx = x + 25 * i + 12.5,
          by = y + 25 + 172 * f * (1 - f);
        g.globalAlpha = 0.76 + 0.23 * sin(clock * 2 + i * 3.9);
        glow(bx, by, 20, '#ffaf42cf');
        oval(bx, by, 3.7, 4.2, '#fff7b9');
      }
    }
    g.globalAlpha = 1;
  }
  function scarf(c) {
    const red = Number(c.number) % 2 === 1;
    const wool = red ? '#db2342' : '#128062';
    local(-24, 0, 0.18 * sin(clock * 2 + c.seed) + 0.45 * c.air, () => {
      shape('M0 -4Q-5 13 -24 24L-12 37Q6 25 13 2Z', wool, ink);
      shape('M-17 18L-5 30M-10 12L2 22', null, '#fff3d7', 4);
      for (let k = 0; k < 4; k++) shape('M' + (-24 + k * 3.7) + ' ' + (24 + k * 4) + 'l-5 4', null, wool, 3);
    });
    shape('M-31 -10Q-4 5 27 -7', null, ink, 19);
    shape('M-31 -10Q-4 5 27 -7', null, wool, 16);
    shape('M-21 -11l-4 10M-10 -7l-3 10M13 -6l3 10M23 -10l4 10', null, '#fff4d9', 4);
    oval(4, 7, 7, 7, '#ffb339');
    oval(2, 4, 3, 3, '#fff4ae');
  }
  const stage = document.createElement('canvas');
  stage.width = 1600;
  stage.height = 720;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, 1600, 900);
  g.lineJoin = 'round';
  scenery();
  stage.getContext('2d').drawImage(surface, 0, 0);
  g.clearRect(0, 0, 1600, 900);
  winterTrim();
  const trim = document.createElement('canvas');
  trim.width = stage.width;
  trim.height = stage.height;
  trim.getContext('2d').drawImage(surface, 0, 0);
  g.clearRect(0, 0, 1600, 900);
  g.restore();
  function head(c, nap, eat, hello) {
    const p = c.cat,
      t = clock + c.seed;
    const blink = nap > 0.6 || eat > 0.45 || hello || (t % 4.2 < 0.14 && !still);
    const face = gradient(-49, 39, p.light, p.fur, p.fur);
    const tilt = 0.04 * sin(t * 1.3) + 0.18 * nap + 0.32 * eat;
    local(
      52 + nap * 6 + eat * 11 + hello * 5,
      -98 + nap * 66 + eat * (44 + 4 * sin(t * 12)) + c.bob,
      tilt,
      () => {
        for (const side of [-1, 1])
          local(side * 29, -26, side * (0.2 + 0.09 * sin(2 * t + side)), () => {
            g.scale(side, 1);
            shape('M-23 2Q-8 -23 12 -39Q21 -25 17 14Z', p.mask ? p.shade : p.fur, ink, 3);
            shape('M-9 -7L10 -31L13 2Z', blush);
            if (p.long) shape('M3 -27L16 -48L13 -32L22 -37L16 -16Z', p.shade);
          });
        shape('M-46 -16Q-37 -44 0 -41Q39 -43 46 -13Q61 35 4 40Q-55 40 -46 -16Z', face, ink, 3);
        if (p.mask) oval(4, 5, 39, 32, p.shade);
        if (p.blaze) shape('M2 -31Q-3 1 -21 11L-36 19Q-27 37 3 39Q35 35 40 18Q12 14 2 -31', '#fffaf1');
        if (p.tabby) {
          shape('M-19 -37L-9 -14L-9 -38M-4 -40L3 -17L9 -40M15 -38L14 -17L26 -34', p.shade);
          for (const s of [-1, 1]) {
            g.save();
            g.scale(s, 1);
            shape('M46 -7L32 -2L46 0M47 6L29 10L46 15', p.shade);
            g.restore();
          }
        }
        if (p.long)
          for (const s of [-1, 1]) {
            g.save();
            g.scale(s, 1);
            shape('M41 -15L56 2L48 1L60 15L49 13L54 24L40 22L43 32L19 29L23 18L34 10Z', p.light);
            shape('M38 8L52 14L39 15L44 23L28 19Z', p.shade);
            g.restore();
          }
        for (const side of [-1, 1]) {
          const x = side * 21 + 4;
          if (blink) shape('M' + (x - 9) + ' 1q9 ' + (nap > 0.6 ? 9 : -9) + ' 18 0', null, ink, 4);
          else {
            oval(x, -1, 11, 13, ink);
            oval(x, -1, 9, 10.5, p.eyes);
            oval(x + 1, -2, 6.7, 10, '#17152b');
            oval(x - 2, -6, 3.4, 3.5, '#fffce0');
            oval(x + 4, 3, 1.4, 1.6, '#f6fff4');
          }
          oval(side * 11 + 5, 18, 15, 11, p.bib);
          for (let j = 0; j < 3; j++) {
            shape(
              'M' +
                (side * 18 + 4) +
                ' ' +
                (15 + j * 4) +
                'q' +
                side * 19 +
                ' -4 ' +
                side * 40 +
                ' ' +
                (-6 + j * 6),
              null,
              '#ffedd2bf',
              1.55,
            );
          }
        }
        shape('M-2 11Q4 8 11 11Q12 14 5 18Q-3 14 -2 11', blush, ink, 1.7);
        shape('M5 18Q3 25 -4 22M5 18Q8 25 14 21', null, ink, 1.8);
        if (eat > 0.5 && sin(t * 12) > 0.2) oval(6, 25, 4, 4, blush);
      },
    );
  }

  function tail(c, p, nap) {
    const wave = sin(clock * 1.7 + c.seed);
    const tipX = mix(-130 + wave * 16, -37, nap),
      tipY = mix(-133, -13, nap);
    const path =
      'M-47 ' +
      mix(-64, -37, nap) +
      ' C-154 ' +
      mix(22, -37, nap) +
      ' ' +
      mix(-73, -97, nap) +
      ' ' +
      mix(-190, -9, nap) +
      ' ' +
      tipX +
      ' ' +
      tipY;
    const w = p.long ? 40 : 23;
    shape(path, null, ink, w + 5);
    shape(path, null, p.mask ? p.shade : p.fur, w);
    shape(path, null, p.long ? p.light : '#ffead82b', w * 0.45);
    if (p.tabby) {
      g.setLineDash([9, 18]);
      g.lineCap = 'butt';
      shape(path, null, p.shade, w);
      g.setLineDash([]);
      g.lineCap = 'round';
    }
    oval(tipX, tipY, w * 0.51, w * 0.51, p.shade);
  }

  function cat(c) {
    const p = c.cat,
      nap = c.nap,
      air = c.air,
      eat = c.eat;
    const hello = meeting?.cats.includes(c) && meeting.greeting ? 1 : 0;
    const breath = sin(clock * 2.7 + c.seed);
    c.bob = breath * 1.4 + Math.abs(sin(c.step)) * c.walk * 4 + nap * 3;
    const y = -61 + nap * 28 + c.bob;
    local(c.x, c.y, 0, () => {
      g.scale(c.dir * scale, scale);
      g.lineJoin = 'round';
      g.lineCap = 'round';
      tail(c, p, nap);
      function leg(front, far) {
        const a = c.step + (front ? 0 : pi * 0.75) + (far ? pi : 0);
        const x = (front ? 40 : -40) + (far ? 12 : -7);
        const swing = sin(a) * 16 * c.walk + air * (front ? 20 : -19);
        const lift = Math.max(0, cos(a)) * 13 * c.walk;
        const foot = -7 - lift - air * (front ? 25 : 19);
        const color = far ? p.shade : p.fur;
        const line =
          'M' +
          x +
          ' ' +
          (y + 3) +
          'Q' +
          (x + (front ? -5 : 11)) +
          ' ' +
          y * 0.48 +
          ' ' +
          (x + swing) +
          ' ' +
          foot;
        shape(line, null, ink, 22);
        shape(line, null, color, 17);
        oval(x + swing + 4, foot, 13, 7.3, far ? p.light : p.bib);
      }
      if (nap < 0.85) {
        leg(false, true);
        leg(true, true);
      }
      g.save();
      g.translate(0, y);
      g.rotate(c.pitch);
      const radius = (p.long ? 43 : 37) - nap * 7 + breath;
      oval(0, 0, 73, radius + 2, ink);
      oval(0, 0, 71, radius, gradient(-radius, radius, p.light, p.fur, p.fur, p.shade));
      if (p.tabby)
        for (let i = -2; i <= 2; i++) {
          const start = -radius + Math.abs(i) * 2.5;
          shape('M' + (i * 15 - 10) + ' ' + start + 'q-5 13 9 26q-4 -16 1 -26', p.shade);
        }
      if (p.long) shape('M-60 -20L-75 -12L-65 -8L-79 4L-67 4L-70 19L-49 24Z', p.fur);
      g.restore();
      if (nap < 0.85) {
        leg(false, false);
        leg(true, false);
      }
      if (nap > 0.2) {
        oval(47, -7, 24, 7, p.bib);
        shape('M-68 -28Q-64 -5 -3 -10', null, p.shade, 20);
        shape('M-60 -23Q-40 -11 -22 -11', null, p.fur, 15);
      }
      if (nap < 0.78) {
        local(45, y - 7, 0, () => {
          shape(
            p.long
              ? 'M-37 -25L-42 -4L-31 -8L-33 13L-25 6L-18 30L-11 21L-1 37L8 24L14 30L26 10L33 15L30 -14L11 -31Z'
              : 'M-21 -24Q-25 9 4 31Q31 12 25 -21Z',
            gradient(-20, 30, p.bib, p.bib, p.light),
          );
          if (christmas) return scarf(c);
          shape('M-27 -13Q0 1 24 -14', null, p.tag, 7);
          oval(4, -3, 6.3, 6.3, '#f0a446');
          oval(3, -5, 3, 3, '#ffe697');
        });
      }
      head(c, nap, c.wash ? 0.5 : eat, hello);
      if (c.tap || c.wash) {
        const x = c.wash ? 79 : 119 + Math.abs(sin(clock * 7)) * 13,
          h = c.wash ? -85 + sin(clock * 8) * 14 : -65;
        shape('M42 -44Q60 -26 ' + x + ' ' + h, null, ink, 20);
        shape('M42 -44Q60 -26 ' + x + ' ' + h, null, p.fur, 16);
        oval(x, h, 12, 10, p.bib);
      }
    });
    if (nap > 0.72) {
      for (let i = 0; i < 3; i++) {
        const phase = (clock * 0.43 + i / 3) % 1;
        g.globalAlpha = sin(phase * pi);
        g.font = 'italic bold ' + (16 + phase * 16) + 'px Georgia';
        g.fillStyle = '#fff3c8';
        g.fillText('z', c.x + c.dir * (77 + phase * 25), c.y - 76 - phase * 64);
      }
      g.globalAlpha = 1;
    }
  }
  // Seats 0 and 2 are on the wall and fence. Seats 1 and 3 share the bowl.
  function seat(i) {
    const x = [
      cats.length > 4 ? 159 : 257,
      800 - 107 * scale,
      cats.length > 5 ? 1441 : 1342,
      800 + 107 * scale,
      385,
      1215,
    ][i];
    const y = [wall, ground, fence, ground, wall, fence][i];
    return { x, y, dir: x < 800 ? 1 : -1 };
  }
  function move(c, x, y, seconds) {
    c.route.push({ x, y, seconds });
  }
  function walk(c, x, y) {
    const from = c.route.at(-1) || c;
    move(c, x, y, Math.max(0.23, Math.hypot(x - from.x, y - from.y) / (c.cat.long ? 145 : 188)));
  }
  function descend(c) {
    if (c.y < ground) move(c, c.x < 800 ? 492 : 1108, ground, 0.94);
  }
  function goHome(c) {
    const spot = seat(c.seat);
    if (round % 3 === 0) {
      spots.set(c.cat.name, c.seat);
      remember('spots', spots);
    }
    if (spot.y < ground) {
      walk(c, spot.x < 800 ? 505 : 1095, ground);
      move(c, spot.x, spot.y, 0.93);
    } else walk(c, spot.x, spot.y);
  }
  function travel(c, dt) {
    const leg = c.route[0];
    c.air = 0;
    c.pitch = 0;
    c.walk = 0;
    if (!leg) return;
    if (leg.time === undefined) {
      leg.time = 0;
      leg.x0 = c.x;
      leg.y0 = c.y;
      leg.jump = Math.abs(leg.y0 - leg.y) > 90;
      if (leg.x !== c.x) c.dir = Math.sign(leg.x - c.x);
    }
    leg.time += dt;
    const u = Math.min(1, leg.time / leg.seconds);
    const x = mix(leg.x0, leg.x, u);
    c.step += (Math.abs(x - c.x) * pi) / 45;
    c.x = x;
    c.y = mix(leg.y0, leg.y, u);
    if (leg.jump) {
      c.y -= 4 * 135 * u * (1 - u);
      c.air = sin(u * pi);
      c.pitch = (u - 0.5) * 0.95 * c.air;
    } else c.walk = 1;
    if (u === 1) {
      c.route.shift();
      if (!c.route.length) c.dir = seat(c.seat).dir;
    }
  }

  // A pair descends, meets on the paving and swaps destinations. A lone
  // explorer visits both heights and the bowl, leaving occupied beds alone.
  function plan() {
    const awake = cats.filter((c) => c.state && !c.wash && !c.tap);
    if (!awake.length) return;
    const first = awake[round % awake.length];
    if (awake.length === 1) {
      const vacant = [1, 0, 3, 2, 4, 5].filter(
        (i) => i < Math.max(4, cats.length) && !cats.some((c) => c !== first && c.seat === i),
      );
      const next = vacant[(vacant.indexOf(first.seat) + 1) % vacant.length];
      descend(first);
      if (next === first.seat) walk(first, first.x < 800 ? 580 : 1020, ground);
      first.seat = next;
      goHome(first);
    } else {
      const choices = awake.filter((c) => c !== first);
      if (round % 2)
        choices.sort((a, b) => (friends.get(bond(first, b)) || 0) - (friends.get(bond(first, a)) || 0));
      const other = choices[round % 2 ? 0 : (round / 2) % choices.length];
      const pair = [first, other].sort((a, b) => a.x - b.x);
      const mid = round % 2 ? 1210 : 390;
      pair.forEach((c, i) => {
        descend(c);
        walk(c, mid + (i ? 1 : -1) * 103 * scale, ground + 32);
      });
      meeting = { cats: pair, mid, greeting: false, time: 0 };
    }
    round++;
  }

  function advance(dt) {
    clock += dt;
    if (meeting && meeting.cats.every((c) => !c.route.length)) {
      const [left, right] = meeting.cats;
      left.dir = 1;
      right.dir = -1;
      meeting.greeting = true;
      meeting.time += dt;
      if (meeting.time > 1.8) {
        const key = bond(left, right);
        friends.set(key, Math.min(99, (friends.get(key) || 0) + 1));
        remember('bonds', friends);
        // On a two-cat street take turns exploring the opposite ledge.
        if (cats.length === 2) {
          left.seat = round % 2 ? 2 : 1;
          right.seat = round % 2 ? 3 : 0;
        } else [left.seat, right.seat] = [right.seat, left.seat];
        // Pass each other at different depths instead of colliding.
        walk(left, meeting.mid + 86, ground + 48);
        walk(right, meeting.mid - 86, ground - 24);
        goHome(left);
        goHome(right);
        meeting = null;
      }
    }
    if (!meeting && cats.every((c) => !c.route.length)) {
      rest -= dt;
      if (rest <= 0) {
        plan();
        rest = 3.2 + 1.4 * cos(round * 2);
      }
    }
    for (const c of cats) {
      travel(c, dt);
      const settled = !c.route.length && !meeting?.cats.includes(c);
      c.tap = settled && c.state === 'waiting' && clock % 11 > 6;
      c.wash = settled && c.longRun && c.state === 'running' && (clock + c.seed) % 15 < 4;
      const eating =
        !c.tap &&
        !c.wash &&
        settled &&
        c.state &&
        c.y === ground &&
        Math.abs(800 - c.x) < 140 &&
        sin(clock * 1.5 + c.seed) > 0.05;
      c.eat = mix(c.eat, eating ? 1 : 0, 1 - Math.exp(-dt * 7));
      c.nap = mix(c.nap, !c.state && settled ? 1 : 0, 1 - Math.exp(-dt * 4));
    }
  }

  function update(jobs, reduced) {
    still = reduced;
    const old = cats;
    const changed = jobs.length !== old.length || jobs.some((j, i) => old[i]?.id !== j.id);
    if (changed) {
      meeting = null;
      rest = 2.8;
    }
    scale = jobs.length <= 3 ? 1.19 : jobs.length <= 4 ? 1.03 : 0.91;
    cats = jobs.map((job, i) => {
      const existing = old.find((c) => c.id === job.id);
      const c = existing || {
        seat: i,
        step: 0,
        seed: 1 + i * 1.3,
        nap: job.state ? 0 : 1,
        eat: 0,
        route: [],
        walk: 0,
        air: 0,
        pitch: 0,
      };
      if (job.failed && !c.failed) c.fellAt = still ? -1 : clock;
      return Object.assign(c, job);
    });
    if (changed || still || cats.some((c) => c.resting !== !c.state)) {
      const free = new Set([0, 1, 2, 3, 4, 5]);
      if (cats.some((c) => !c.state) && cats.filter((c) => c.state).length <= 4) {
        free.delete(1);
        free.delete(3);
      }
      meeting = null;
      cats.forEach((c, i) => {
        c.resting = !c.state;
        const fav = spots.get(c.cat.name);
        c.seat = !c.state ? i : free.has(fav) ? fav : free.has(i) ? i : free.values().next().value;
        if (c.state) free.delete(c.seat);
        if (!spots.has(c.cat.name)) spots.set(c.cat.name, c.seat);
        Object.assign(c, seat(c.seat), {
          route: [],
          walk: 0,
          air: 0,
          pitch: 0,
          eat: 0,
          nap: c.state ? 0 : 1,
        });
      });
      remember('spots', spots);
      const beds = cats.filter((c) => !c.state);
      beds.forEach((c, i) => {
        c.x = 800 + (i - (beds.length - 1) / 2) * 214;
        c.y = 541;
        c.dir = c.x < 800 ? 1 : -1;
      });
    }
    if (still) meeting = null;
    if (meeting?.cats.some((c) => !c.state)) {
      for (const c of meeting.cats) {
        if (c.route[0]?.jump) c.route.length = 1;
        else c.route = [];
        goHome(c);
      }
      meeting = null;
    }
  }

  function badge(c) {
    const color = c.state === 'waiting' ? '#ffbf55' : c.cat.tag;
    const x = c.x,
      y = Math.max(95, c.y - (199 - 79 * c.nap) * scale);
    local(x, y, 0, () => {
      if (c.selected) {
        glow(0, 0, 57, color + '66');
        shape('M-10 19L0 34L10 19Z', color);
      }
      oval(0, 0, 23, 23, ink);
      oval(0, 0, 21, 21, color);
      if (!c.selected) oval(0, 0, 18, 18, ink);
      g.fillStyle = c.selected ? ink : color;
      g.font = 'bold 20px Nunito, Arial';
      g.textAlign = 'center';
      g.fillText(c.number, 0, 7);
      if (c.state === 'waiting') {
        oval(25, -15, 14, 14, ink);
        oval(25, -15, 12, 12, color);
        g.fillStyle = ink;
        g.fillText('!', 25, -8);
      }
    });
  }
  let kittens = [];
  function nursery(c) {
    for (const [i, agent] of (c.kittens || []).slice(0, 4).entries()) {
      const x = Math.max(60, Math.min(1540, c.x + (i % 2 ? -1 : 1) * (111 + Math.floor(i / 2) * 67) * scale));
      const y = c.y + 24 - Math.max(0, sin(clock * 4 + i)) * 14;
      local(x, y, 0, () => {
        g.scale(0.43, 0.43);
        cat({
          ...c,
          dir: x > c.x ? -1 : 1,
          x: 0,
          y: 0,
          nap: 0,
          wash: false,
          tap: false,
          walk: 0.5,
          step: clock * 6,
        });
      });
      kittens.push({ x, y: y - 30, agent, parent: c.id });
    }
  }
  function streetLife() {
    const date = new Date(),
      month = date.getMonth(),
      day = date.getDate(),
      hour = date.getHours();
    const season = Math.floor(((month + 1) % 12) / 3);
    const sky = localSky();
    const daylight = sky
      ? Math.max(0, sin(((Date.now() - sky.dawn) * pi) / (sky.dusk - sky.dawn))) * (sky.code >= 3 ? 0.5 : 1)
      : Math.max(0, sin(((hour - 6) * pi) / 12));
    if (sky) {
      g.fillStyle = '#fff';
      g.font = 'bold 20px Nunito';
      g.textAlign = 'right';
      g.fillText(sky.temp + '°C   ·   Open-Meteo', 1564, 47);
    }
    if (daylight) {
      g.globalAlpha = daylight;
      g.fillStyle = gradient(0, 445, '#84cfff80', '#ffd2853a', '#ffd28500');
      g.fillRect(0, 0, 1600, 445);
      g.globalAlpha = 1;
    }
    if (!christmas) {
      const flurries = sky && ((sky.code >= 71 && sky.code <= 77) || [85, 86].includes(sky.code));
      if (flurries) snow();
      const rain = sky ? sky.code >= 51 && !flurries : (day + hour + month) % 5 === 0;
      for (let i = 0; i < 48; i++) {
        const x = (i * 239 + sin(clock + i) * 24) % 1600,
          y = (i * 107 + clock * (rain ? 255 : 30)) % 534;
        if (rain) {
          g.fillStyle = '#bde2ff77';
          g.fillRect(x, y, 1.6, 17);
        } else if (!sky || season !== 0)
          oval(
            x,
            y,
            season === 0 ? 2 : 5,
            2,
            ['#ffffffaa', '#ffbfdaab', '#ffdf6c77', '#ff9755aa'][season],
            clock + i,
          );
      }
    }
    const festival =
      christmas || (month === 11 && day === 25)
        ? 'Merry Christmas'
        : month === 0 && day === 1
          ? 'Happy New Year'
          : month === 9 && day === 31
            ? 'Happy Halloween'
            : month === 1 && day === 14
              ? 'Happy Valentine’s Day'
              : '';
    if (festival) {
      g.fillStyle = '#ffebad';
      g.font = 'bold 23px Nunito';
      g.textAlign = 'left';
      g.fillText(festival, 45, 53);
    }
    const beds = cats.filter((c) => !c.state);
    if (beds.length) {
      const w = beds.length * 214 + 42;
      local(800 - w / 2, 420, 0, () => {
        g.fillStyle = '#43243d';
        g.fillRect(0, 0, w, 132);
        g.fillStyle = gradient(0, 115, '#ffc86c', '#952d38');
        g.fillRect(10, 0, w - 20, 118);
        for (let i = 0; i < w - 18; i += 24) {
          g.fillStyle = (i / 24) % 2 ? '#b04650' : '#ffdea5';
          g.fillRect(i, -24, 24, 28);
          oval(i + 12, 4, 12, 10, g.fillStyle);
        }
        g.fillStyle = ink;
        g.fillRect(w / 2 - 76, -59, 152, 35);
        g.fillStyle = '#ffd690';
        g.font = 'bold 23px Nunito';
        g.textAlign = 'center';
        g.fillText('Cat Café', w / 2, -34);
      });
    }
    for (const c of cats) {
      if (c.tap || (still && c.state === 'waiting'))
        local(c.x + c.dir * 132 * scale, c.y - 122 * scale, 0, () => {
          g.fillStyle = '#4a3047';
          g.fillRect(-11, -8, 88, 110);
          g.fillStyle = '#ffce77';
          for (const x of [0, 35]) for (const y of [0, 47]) g.fillRect(x, y, 30, 43);
          glow(0, 55, 40, '#ffd16777');
        });
      if (c.failed)
        local(
          c.x - 100,
          c.y - 3,
          -1.35 * Math.min(1, Math.max(0, (clock - c.fellAt) * 1.8)) + sin(clock * 4) * 0.06,
          () => {
            shape('M-15 0L-22 -36H22L15 0Z', '#de724e', ink, 3);
            g.fillStyle = '#ffa05a';
            g.fillRect(-25, -40, 50, 9);
            oval(-10, -52, 9, 17, '#89c979', -0.6);
            oval(8, -51, 8, 18, '#56a784', 0.5);
            oval(0, -75, 12, 12, '#ff89ab');
          },
        );
    }
  }
  function paint(dt) {
    if (!still) advance(dt);
    g.save();
    g.setTransform(1, 0, 0, 1.25, 0, 0);
    g.clearRect(0, 0, 1600, 720);
    g.drawImage(stage, 0, 0);
    streetLife();
    if (christmas) {
      g.drawImage(trim, 0, 0);
      snow();
    } else
      for (let i = 0; i < 21; i++) {
        const x = 70 + i * 74 + sin(i + clock * 0.57) * 27,
          y = 403 + sin(i * 17 + clock * 0.6) * 97;
        g.globalAlpha = 0.45 + 0.42 * sin(clock * 1.5 + i);
        glow(x, y, 12, '#ffc86e99');
        oval(x, y, 2, 2, '#ffeb8f');
      }
    g.globalAlpha = 1;
    for (const c of cats) {
      const base = c.air ? ground : c.y;
      oval(c.x, base, 91 * scale, 11, '#120d2166');
      oval(c.x, base, 72 * scale, 6, '#120d2188');
    }
    const order = cats.slice().sort((a, b) => a.y - b.y);
    kittens = [];
    for (const c of order) {
      cat(c);
      nursery(c);
    }
    if (!cats.some((c) => !c.state)) bowl();
    const ari = cats.find((c) => c.cat.long);
    if (ari && peek.open && peek.dataset.mode === 'peek' && !still && clock % 42 < 9)
      local(-110 + (clock % 42) * 202, 635, 0, () => {
        g.scale(0.54, 0.54);
        cat({
          ...ari,
          x: 0,
          y: 0,
          step: clock * 8,
          dir: 1,
          walk: 1,
          nap: 0,
          eat: 0,
          tap: false,
          wash: false,
        });
      });
    if (meeting?.greeting)
      local(meeting.mid, ground - 155 * scale - meeting.time * 28, 0, () => {
        g.globalAlpha = sin((pi * meeting.time) / 1.8);
        shape('M0 15C-51 -17 -10 -34 0 -15C10 -34 51 -17 0 15Z', '#ff7185', '#ffe3bc', 2);
      });
    for (const c of order) badge(c);
    g.restore();
  }
  function hit(x, y) {
    const kitten = kittens.find((k) => Math.hypot(k.x - x * 1600, k.y - y * 720) < 48);
    if (kitten) return kitten;
    const distance = (c) => Math.hypot(c.x - x * 1600, c.y - 77 * scale - y * 720);
    const closest = cats.slice().sort((a, b) => distance(a) - distance(b))[0];
    if (closest && distance(closest) < 135 * scale) return closest.id;
  }
  // Reuse the same coats, markings and blinks in the news studio.
  function present(time, lead) {
    clock = time;
    g.clearRect(0, 0, 800, 460);
    for (const i of [0, 1]) {
      const p = catCoats[i];
      local(i ? 555 : 232, 360, 0, () => {
        const size = i ? 2.25 : 2.65;
        g.scale(size, size);
        oval(0, -4, 49, 57, p.fur);
        oval(0, 0, 34, 46, p.bib);
        local(-52, 37, 0, () =>
          head({ cat: p, bob: lead === i ? sin(time * 6) * 1.2 : 0, seed: i * 2 }, 0, 0, 0),
        );
        shape('M-30 -19L0 -8L30 -19L29 5L0 -6L-29 5Z', p.tag, ink, 1.5);
        oval(0, -7, 6, 7, p.shade);
      });
    }
    g.fillStyle = '#122846';
    g.fillRect(0, 377, 800, 83);
    g.fillStyle = '#50d2ed';
    g.fillRect(0, 377, 800, 5);
    for (const [i, x] of [232, 555].entries()) {
      for (const j of [-1, 1]) oval(x + j * 55, 381, 34, 15, catCoats[i].bib);
      g.fillStyle = lead === i ? '#a5f9fc' : '#9eb3ce';
      g.font = 'bold 31px Nunito';
      g.textAlign = 'center';
      g.fillText(catCoats[i].name, x, 436);
      if (i === lead) oval(x - 98, 424, 8, 8, '#74ffe7');
    }
    shape('M396 377V325L370 301', null, '#060f1b', 12);
    oval(361, 294, 26, 18, '#070f1a', 0.6);
  }
  return { update, paint, hit, present };
}
