'use strict';
function createWater(c) {
  const g = c.getContext('2d'),
    pi = Math.PI;
  let t = 0,
    seed = 77,
    swimmers = [];
  function rand() {
    return (seed = (seed * 16807) % 2147483647) / 2147483647;
  }
  const snow = Array.from({ length: 410 }, () => [rand() * 1600, rand() * 1000, rand(), rand()]);
  function haze(x, y, r, col) {
    let f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, col);
    f.addColorStop(1, 'transparent');
    g.fillStyle = f;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function jelly(x, y, r, hue, phase, tilt) {
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    g.scale(r, r);
    let beat = Math.sin(phase * 2),
      w = 1 + 0.08 * beat,
      h = 0.88 - 0.09 * beat;
    g.globalCompositeOperation = 'lighter';
    let col = (l, b) => 'hsla(' + hue + ',94%,' + l + '%,' + b + ')';
    haze(0, -0.2, 1.65, col(42, 0.24));
    for (let j = 0; j < 42; j++) {
      let q = j * 0.78,
        k = 0.14 + 0.86 * (0.5 + 0.5 * Math.sin(q * 63)),
        len = 1.2 + 2.4 * k,
        u = 0.75 * Math.sin(q);
      g.beginPath();
      for (let i = 0; i < 85; i++) {
        let s = i / 84,
          d = s * len;
        let X =
          u * (0.82 + 0.13 * Math.cos(d * 2 + q)) +
          0.1 * Math.sin(phase + q + d * 6) * s +
          0.24 * s * Math.cos(d * 3 - phase) +
          0.28 * s * s * Math.sin(phase * 0.55 + q * 0.05);
        let Y = d - 0.12 + 0.07 * Math.sin(phase + q) + Math.abs(u) * 0.16;
        g.lineTo(X, Y);
      }
      g.strokeStyle = col(60, 0.12 + k * 0.16);
      g.lineWidth = 0.004 + 0.008 * (j % 3);
      g.stroke();
    }
    for (let j = 0; j < 7; j++) {
      for (let i = 0; i < 280; i++) {
        let s = i / 280,
          y = s * (1.7 + 0.56 * Math.cos(j * 59));
        let x =
          (j - 3) * 0.107 +
          0.13 * Math.sin(y * 5 + phase + j) +
          0.15 * s * Math.sin(y * 8 - phase) +
          0.08 * Math.sin(i * 0.74 + j + phase);
        g.fillStyle = col(72, 0.36 * (1 - s));
        g.fillRect(x, y, 0.017, 0.011);
      }
    }
    for (let j = 0; j < 100; j++) {
      const lon = j * 0.062832 + phase * 0.06,
        ca = Math.cos(lon),
        sa = Math.sin(lon);
      g.beginPath();
      for (let i = 0; i <= 38; i++) {
        let v = i / 38,
          p = v * 1.82,
          b = Math.sin(p) * w * (1 + 0.027 * Math.cos(14 * lon) * v);
        g.lineTo(
          b * ca,
          -Math.cos(p) * h - 0.12 + 0.18 * b * sa + 0.055 * Math.sin(14 * lon + phase) * v ** 5,
        );
      }
      g.strokeStyle = col(62, 0.04 + 0.16 * Math.pow(0.5 + 0.5 * Math.cos(14 * lon), 4));
      g.lineWidth = 0.007;
      g.stroke();
    }
    for (let j = 0; j < 44; j++) {
      let p = (j / 43) * 1.82,
        v = j / 43;
      g.beginPath();
      for (let i = 0; i <= 160; i++) {
        let l = (2 * pi * i) / 160 + phase * 0.06,
          b = Math.sin(p) * w * (1 + 0.027 * Math.cos(14 * l) * v);
        let x = b * Math.cos(l),
          y = -Math.cos(p) * h - 0.12 + 0.18 * b * Math.sin(l) + 0.055 * Math.sin(14 * l + phase) * v ** 5;
        g.lineTo(x, y);
        if ((i * 17 + j * 21) % 23 === 0) {
          g.fillStyle = col(78, 0.88);
          g.fillRect(x, y, 0.014, 0.014);
        }
      }
      g.lineWidth = j === 43 ? 0.019 : 0.006;
      g.strokeStyle = col(72, j === 43 ? 0.95 : 0.08 + 0.2 * v ** 9);
      g.stroke();
    }
    for (let j = 0; j < 14; j++) {
      let q = (j * pi) / 7 + phase * 0.06;
      haze(0.71 * Math.cos(q), -0.23 + 0.17 * Math.sin(q), 0.15, col(62, 0.28));
    }
    g.restore();
  }

  function update(jobs, still) {
    swimmers = jobs.map((job, i) => {
      const before = swimmers.find((x) => x.id === job.id);
      const goal = job.state === 'waiting' ? 1 : 0;
      const focus = job.peeking ? 1 : 0;
      return { ...job, goal, lift: still ? goal : (before?.lift ?? goal), phase: before?.phase ?? i * 2,
        focus, zoom: still ? focus : (before?.zoom ?? 0) };
    });
  }
  function paint(dt) {
    t += dt;
    g.fillStyle = '#010609';
    g.fillRect(0, 0, 1600, 900);
    haze(770, -220, 1000, '#073e51');
    haze(50, 430, 570, '#021027');
    for (let [x, y, r, k] of snow) {
      g.fillStyle = 'rgba(135,227,253,' + (0.06 + 0.48 * k) + ')';
      g.fillRect(
        x + 12 * Math.sin(y + t * 0.3),
        (y + 1000 - ((t * (5 + 15 * k)) % 1000)) % 1000,
        r * 3,
        r * 3,
      );
    }

    swimmers.forEach((s, i) => {
      s.zoom += (s.focus - s.zoom) * (1 - Math.exp(-dt * 5));
      const origin = 800 + (i - (swimmers.length - 1) / 2) * 505;
      const x = s.selected ? origin + (456 - origin) * s.zoom : origin;
      s.lift += (s.goal - s.lift) * (1 - Math.exp(-dt * 3));
      const drift = 1 - s.lift;
      const y = 315 + drift * (112 + Math.sin(t * 0.8 + s.phase) * 31);
      const hue = [184, 267, 147][i];
      g.globalAlpha = (s.state ? 1 : 0.45) * (s.selected ? 1 : 1-s.zoom);
      s.x = x + drift * 40 * Math.sin(t * 0.53 + s.phase);
      s.y = y;
      jelly(
        s.x,
        y,
        139 + 10 * s.lift + (s.selected ? 25 * s.zoom : 0),
        hue + (29 - hue) * s.lift,
        t * 0.78 + s.phase,
        0.2 * drift * Math.cos(s.phase + t * 0.32),
      );
      g.globalAlpha = 1;
    });
    const fade = g.createLinearGradient(0, 570, 0, 890);
    fade.addColorStop(0, 'transparent');
    fade.addColorStop(0.82, '#010609ed');
    g.fillStyle = fade;
    g.fillRect(0, 570, 1600, 330);
  }
  function hit(x, y) {
    return swimmers.find(s => Math.hypot((x * 1600 - s.x) / 155, (y * 900 - s.y - 35) / 185) <= 1)?.id;
  }
  return { update, paint, hit };
}
