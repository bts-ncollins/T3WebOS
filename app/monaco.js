'use strict';

const pitColor = '#ffcb43';
const carColors = ['#ff5239', '#4eecff', '#bc93ff'];
// Adapted Monaco circuit geometry. See CIRCUIT-LICENSE.txt.
function createMonaco(screenCanvas) {
  const staticLayer = document.createElement('canvas');
  staticLayer.width = 1600;
  staticLayer.height = 900;
  let g = staticLayer.getContext('2d'),
    seed = 711;
  const TAU = 2 * Math.PI,
    white = '#f5f7ef',
    yellow = pitColor,
    ink = '#070b10';
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function rect(x, y, w, h, c) {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  }
  function circle(x, y, r, c) {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fillStyle = c;
    g.fill();
  }
  function glow(x, y, r, c) {
    let p = g.createRadialGradient(x, y, 0, x, y, r);
    p.addColorStop(0, c);
    p.addColorStop(1, 'transparent');
    rect(x - r, y - r, r * 2, r * 2, p);
  }
  function line(p, c, w) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.stroke(p);
  }
  function poly(s, c) {
    g.fillStyle = c;
    g.fill(new Path2D(s));
  }
  function local(x, y, a, fn) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    fn();
    g.restore();
  }
  function label(v, x, y, size, c = white, bold = 'bold', align = 'left', font = 'Nunito, Arial') {
    g.fillStyle = c;
    g.font = bold + ' ' + size + 'px ' + font;
    g.textAlign = align;
    g.fillText(v, x, y);
  }
  function checks(x, y, w, h, size) {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++)
        rect(x + size * i, y + size * j, size, size, (i + j) % 2 ? '#151a24' : '#e3e4d8');
  }
  function route(points, closed = true) {
    const p = new Path2D(),
      samples = [],
      marks = [];
    let len = 0;
    const get = (i) =>
      points[closed ? (i + points.length) % points.length : Math.min(points.length - 1, Math.max(0, i))];
    for (let i = 0; i < points.length - (closed ? 0 : 1); i++) {
      marks.push(len);
      const a = get(i - 1),
        b = get(i),
        c = get(i + 1),
        d = get(i + 2);
      for (let j = 0; j <= 90; j++) {
        let u = j / 90;
        const [x, y] = b.map(
          (v, k) =>
            v +
            0.5 *
              u *
              (c[k] -
                a[k] +
                u * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + u * (-a[k] + 3 * v - 3 * c[k] + d[k]))),
        );
        if (samples.length) {
          const last = samples.at(-1);
          let dist = Math.hypot(last.x - x, last.y - y);
          if (dist < 0.001) continue;
          len += dist;
          p.lineTo(x, y);
        } else p.moveTo(x, y);
        samples.push({ x, y, len });
      }
    }
    function point(l) {
      l = closed ? ((l % len) + len) % len : Math.min(len, Math.max(0, l));
      let i = 0,
        j = samples.length - 1;
      while (j - i > 1) {
        let k = (i + j) >> 1;
        if (samples[k].len < l) i = k;
        else j = k;
      }
      let a = samples[i],
        b = samples[j],
        f = (l - a.len) / (b.len - a.len);
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, angle: Math.atan2(b.y - a.y, b.x - a.x) };
    }
    return { p, len, point, marks };
  }
  const coordinates = [
    [1098, 414],
    [1105, 404],
    [1115, 399],
    [1130, 393],
    [1142, 391],
    [1174, 388],
    [1346, 367],
    [1358, 366],
    [1367, 372],
    [1373, 384],
    [1374, 396],
    [1370, 409],
    [1354, 420],
    [1341, 427],
    [1330, 435],
    [1322, 446],
    [1318, 457],
    [1313, 477],
    [1309, 493],
    [1308, 502],
    [1312, 508],
    [1331, 514],
    [1337, 518],
    [1345, 518],
    [1358, 514],
    [1365, 506],
    [1368, 495],
    [1376, 450],
    [1380, 441],
    [1383, 436],
    [1384, 433],
    [1384, 431],
    [1394, 436],
    [1411, 447],
    [1421, 453],
    [1431, 458],
    [1445, 466],
    [1457, 477],
    [1460, 487],
    [1452, 499],
    [1393, 553],
    [1326, 601],
    [1280, 628],
    [1244, 643],
    [1197, 655],
    [1152, 659],
    [1093, 660],
    [1028, 641],
    [993, 627],
    [926, 599],
    [885, 576],
    [829, 537],
    [796, 510],
    [778, 496],
    [770, 497],
    [766, 501],
    [760, 505],
    [754, 507],
    [745, 502],
    [734, 494],
    [730, 476],
    [725, 470],
    [634, 403],
    [588, 365],
    [545, 330],
    [534, 320],
    [526, 314],
    [515, 313],
    [492, 321],
    [469, 317],
    [449, 326],
    [435, 335],
    [413, 351],
    [380, 383],
    [372, 391],
    [369, 400],
    [368, 410],
    [370, 429],
    [370, 443],
    [366, 453],
    [357, 465],
    [297, 546],
    [288, 562],
    [285, 567],
    [279, 572],
    [272, 572],
    [261, 570],
    [251, 566],
    [245, 569],
    [236, 580],
    [220, 611],
    [209, 635],
    [203, 656],
    [196, 687],
    [195, 719],
    [199, 737],
    [205, 757],
    [208, 766],
    [208, 773],
    [200, 788],
    [192, 792],
    [183, 789],
    [152, 769],
    [137, 756],
    [128, 746],
    [121, 736],
    [120, 727],
    [120, 720],
    [128, 712],
    [133, 705],
    [139, 694],
    [143, 662],
    [150, 634],
    [155, 612],
    [172, 579],
    [221, 492],
    [238, 465],
    [258, 439],
    [288, 400],
    [329, 353],
    [358, 324],
    [381, 304],
    [407, 284],
    [427, 273],
    [446, 264],
    [457, 258],
    [466, 251],
    [477, 239],
    [484, 232],
    [491, 230],
    [499, 234],
    [517, 233],
    [529, 247],
    [548, 263],
    [575, 286],
    [600, 306],
    [669, 349],
    [707, 373],
    [739, 411],
    [759, 430],
    [779, 441],
    [842, 467],
    [868, 480],
    [902, 504],
    [927, 525],
    [952, 545],
    [969, 554],
    [993, 561],
    [1020, 562],
    [1039, 558],
    [1055, 549],
    [1067, 536],
    [1078, 522],
    [1087, 503],
    [1093, 484],
    [1092, 466],
    [1092, 447],
    [1092, 438],
    [1092, 429],
  ];
  const track = route(coordinates);
  const pit = route(
    [coordinates[92], [185, 657], [190, 607], [228, 531], [271, 461], [325, 388], coordinates[121]],
    false,
  );
  const startLine = track.marks[114],
    pitOut = track.marks[121];
  function stands(x, y, w, h, a) {
    local(x, y, a, () => {
      rect(-w / 2 - 7, -h / 2 - 7, w + 14, h + 14, '#050a0e');
      for (let i = 0; i < h; i += 9) {
        rect(-w / 2, -h / 2 + i, w, 7, '#263542');
        for (let j = 0; j < w; j += 5)
          if (rnd() < 0.69)
            rect(
              j - w / 2,
              i - h / 2,
              3,
              4,
              ['#b15644', '#527a89', '#79766c', '#beae98', '#354e62'][Math.floor(rnd() * 5)],
            );
      }
      rect(-w / 2, h / 2, w, 3, '#c9efff');
      for (let j = -w / 2; j < w / 2; j += 76) {
        rect(j, -h / 2, 5, h, '#091117');
        glow(j, h / 2, 48, '#b7ddff59');
      }
    });
  }
  function grad(a, b, ...c) {
    const f = g.createLinearGradient(0, a, 0, b);
    c.forEach((v, i) => f.addColorStop(i / (c.length - 1), v));
    return f;
  }
  function scene() {
    rect(0, 0, 1600, 900, grad(0, 900, '#101524', '#05111c', '#002c40'));
    poly(
      'M0 0H1600V447L1490 493L1310 665L1125 700L935 637L657 495L517 404L427 458L375 586L289 636L265 854L0 866Z',
      '#111922',
    );
    for (let i = 0; i < 1800; i++) {
      let x = rnd() * 1600,
        y = 100 + rnd() * 800;
      if ((x < 290 || y < 415 || (x > 899 && y < 586)) && (x < 800 || y > 355 || x > 1510)) {
        local(x, y, Math.floor(x / 250) * 0.6, () => {
          let w = 12 + rnd() * 41,
            h = 10 + rnd() * 26;
          rect(-1, 3, w + 6, h + 5, '#050b12');
          rect(0, 0, w, h, ['#202836', '#292e3a', '#303443', '#1b2632'][i % 4]);
          rect(2, 2, w - 4, 2, '#414552');
          for (let a = 3; a < w - 4; a += 6) if (rnd() < 0.45) rect(a, h - 3, 3, 2, '#ffda91');
        });
      } else if (y > 530) rect(x, y, rnd() * 24, 1.5, '#76e8ff22');
    }
    const quay = new Path2D(
      'M291 900L303 718L340 613L411 551L449 464L508 436L659 535L919 664L1115 717L1330 691L1533 514L1600 510',
    );
    line(quay, '#112435', 21);
    line(quay, '#778897', 3);
    function marina(x, y, a, count) {
      local(x, y, a, () => {
        rect(-6, -12, 12, count * 29 + 15, '#8198a8');
        for (let i = 0; i < count; i++) {
          for (let side of [-1, 1])
            local(side * 12, i * 29, side === 1 ? 0 : Math.PI, () => {
              let w = 0.65 + rnd() * 0.6;
              g.scale(w, 0.85);
              poly('M0 -10 L42 -10 Q63 -8 77 0 Q63 8 42 10 H0Z', '#b4c9d1');
              rect(8, -8, 38, 16, '#4d6377');
              rect(18, -6, 23, 12, '#dce7e6');
              rect(41, -7, 6, 14, '#152237');
              rect(3, -7, 4, 14, '#ffe4ae');
            });
        }
      });
    }
    marina(476, 534, -0.55, 7);
    marina(699, 610, -0.4, 6);
    marina(892, 693, -0.19, 4);
    marina(1430, 674, -0.76, 5);
    stands(113, 480, 246, 43, -1.06);
    stands(592, 233, 166, 32, 0.67);
    stands(1211, 324, 164, 30, -0.13);
    g.lineJoin = 'round';
    for (let [w, c] of [
      [42, '#02070c'],
      [36, '#79818a'],
      [32, '#0c1018'],
      [29, '#efeee6'],
    ])
      line(track.p, c, w);
    g.setLineDash([9, 9]);
    line(track.p, '#f34d3c', 29);
    g.setLineDash([]);
    line(track.p, '#161e28', 22);
    line(track.p, '#343d48', 18);
    line(pit.p, '#07121a', 21);
    line(pit.p, '#d6a436', 16);
    line(pit.p, '#332e20', 12);
    for (let i = 0; i < track.len; i += 62) {
      let p = track.point(i);
      local(p.x, p.y, p.angle, () => {
        for (let y of [-21, 21]) {
          glow(0, y, 34, '#b7ddff60');
          rect(-4, y - 1, 8, 2, '#efffff');
        }
      });
    }
    const flag = track.point(startLine);
    local(flag.x, flag.y, flag.angle, () => checks(-6, -17, 3, 8, 4));
    function place(s, x, y, a = 0) {
      local(x, y, a, () => {
        g.shadowColor = '#000';
        g.shadowBlur = 8;
        rect(-7 * s.length, -24, 14 * s.length, 30, '#030911cc');
        label(s, 0, 0, 22, '#e8eee8', 'bold', 'center');
      });
    }
    place('SAINTE DÉVOTE', 493, 170);
    place('CASINO', 1188, 377);
    place('HAIRPIN', 1474, 360);
    place('TUNNEL', 1155, 609);
    place('TABAC', 479, 391);
    place('SWIMMING POOL', 380, 666, -0.84);
    place('RASCASSE', 164, 849);
    place('PORT HERCULE', 598, 854);
    place('START', 98, 576, -1.05);
  }
  scene();
  g = screenCanvas.getContext('2d');
  let cars = [],
    time = 0,
    finishers = [];
  function car(p, c, still = false) {
    const { x, y, angle } = p;
    local(x, y, angle, () => {
      g.scale(0.49, 0.49);
      const fill = c.color;
      glow(0, 0, 59, fill + '55');
      rect(-47, -19, 89, 42, '#03050888');
      for (let a of [-1, 1]) {
        rect(-35, a * 16 - 6, 19, 12, '#030505');
        rect(18, a * 16 - 6, 16, 12, '#030505');
        rect(-32, a * 16 - 6, 3, 12, '#484b4e');
        rect(21, a * 16 - 6, 3, 12, '#484b4e');
        line(new Path2D('M10 0L27 ' + 16 * a + 'L18 0'), '#080a0c', 4);
      }
      rect(-44, -18, 9, 36, fill);
      rect(-41, -17, 3, 34, ink);
      poly('M-37 -5 L-13 -9 L-5 -16 L12 -14 L16 -6 L43 -3 L43 3 L16 6 L12 14 L-5 16 L-13 9 L-37 5 Z', fill);
      rect(36, -20, 7, 40, fill);
      rect(40, -17, 3, 34, white);
      poly('M-32 -2 L-9 -5 L-9 5 L-32 2 Z', '#202331');
      rect(12, -2, 24, 4, white);
      circle(3, 0, 8, ink);
      circle(4, 0, 5, white);
      rect(5, -4, 3, 8, '#22415a');
      rect(-45, -3, 3, 6, '#ff1d11');
      glow(-43, 0, 20, '#ff1800bb');
      if (!still) {
        poly('M44 -16 L116 -30 L116 30 L44 16Z', '#cdedff0d');
        glow(54, 0, 34, '#fff8ce44');
      }
    });
  }

  function runner(c) {
    for (let i = 1; i < 58; i++) {
      let p = track.point(c.d - i * 2 - 21);
      g.globalAlpha = (1 - i / 58) * 0.5;
      circle(p.x, p.y, 4 - i * 0.05, c.color);
    }
    g.globalAlpha = 1;
    const p = track.point(c.d);
    car(p, c);
    local(p.x, p.y, 0, () => {
      let x = p.x > 1420 ? -51 : 48,
        y = p.y < 295 ? 45 : -42;
      if (p.x < 333) x = -46;
      if (p.y < 420 && p.x > 845) y = 48;
      if (p.y < 260 && p.x < 800) y = 48;
      c.targets = [p, { x: p.x + x, y: p.y + y }];
      line(new Path2D('M0 0L' + x + ' ' + y), c.color, 2);
      circle(x, y, 24, ink);
      circle(x, y, 21, c.color);
      label(c.number, x, y + 8, 23, ink, '900', 'center');
    });
  }

  function update(jobs, still, completed) {
    if (still) finishers = [];
    if (!still)
      for (const car of cars) {
        if (car.state && completed.has(car.id) && !jobs.some((j) => j.id === car.id && j.state)) {
          finishers.push({ ...car, d: startLine - 155 });
        }
      }
    const waiting = jobs.filter((j) => j.state === 'waiting');
    cars = jobs.map((job, i) => {
      const old = cars.find((c) => c.id === job.id);
      const stop = pit.len * (0.5 + 0.225 * (waiting.indexOf(job) - (waiting.length - 1) / 2));
      const staged = job.state === 'waiting';
      const departing = !still && old?.state === 'waiting' && job.state === 'running';
      return {
        ...job,
        stop,
        color: job.color,
        speed: 208 + i * 12,
        d: old?.d ?? track.len * (0.11 + i * 0.32),
        lane: staged ? stop : departing ? old.stop : still ? null : (old?.lane ?? null),
      };
    });
  }
  function pitStop(c) {
    const p = pit.point(c.lane);
    c.targets = [p, { x: p.x + 75, y: p.y + 20 }];
    if (c.state === 'waiting') {
      local(p.x, p.y, p.angle, () => {
        line(new Path2D('M-36 -18H36V18H-36Z'), yellow, 2);
        for (let i = 0; i < 6; i++) {
          const x = ((i % 3) - 1) * 17 + Math.sin(time * 4 + i) * 1.6,
            y = (i < 3 ? 1 : -1) * 18;
          circle(x, y, 7, ink);
          circle(x, y, 5, yellow);
        }
      });
      glow(p.x, p.y, 65, '#ffb23044');
      label('PIT ' + c.number, p.x + 37, p.y + 28, 24, yellow, 'italic 900');
    }
    car(p, c, true);
  }
  function paint(dt) {
    time += dt;
    g.save();
    g.scale(1, 900 / 790);
    g.translate(0, -110);
    g.drawImage(staticLayer, 0, 0);
    for (const c of cars) {
      if (!c.state) continue;
      if (c.lane !== null) {
        if (c.state === 'running') {
          c.lane += dt * 220;
          if (c.lane >= pit.len) {
            if (cars.some((o) => o !== c && o.state && o.lane === null && Math.abs(o.d - pitOut) < 90))
              c.lane = pit.len - 65;
            else {
              c.lane = null;
              c.d = pitOut;
            }
          }
        }
        if (c.lane !== null) {
          pitStop(c);
          continue;
        }
      }
      const curve = Math.abs(Math.sin(track.point(c.d + 16).angle - track.point(c.d - 16).angle));
      const gap = Math.min(
        ...cars
          .filter((o) => o !== c && o.state && o.lane === null)
          .map((o) => (o.d - c.d + track.len) % track.len),
      );
      c.d =
        (c.d + dt * c.speed * (curve > 0.42 ? 0.46 : 1) * Math.min(1, Math.max(0, (gap - 90) / 70))) %
        track.len;
      runner(c);
    }
    finishers = finishers.filter((c) => c.d < startLine + 75);
    for (const c of finishers) {
      c.d += dt * 170;
      runner(c);
    }
    g.restore();
  }
  function hit(x, y) {
    // Undo the track's vertical crop and choose the nearest car or number.
    let nearest = 46, id;
    for (const car of cars) {
      for (const p of car.targets || []) {
        const distance = Math.hypot(x * 1600 - p.x, y * 790 + 110 - p.y);
        if (distance < nearest) {
          nearest = distance;
          id = car.id;
        }
      }
    }
    return id;
  }
  return { paint, update, hit };
}
