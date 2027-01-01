/* 색종이 조각을 캔버스에 그린다. 모양은 paper.js 의 cut/card/pts 를 쓰고, 결은 grain.png 를 입힌다. */
(function () {
  'use strict';
  const P = window.Paper, { INK, WHITE, THICK, BUTTER, CREAM } = P;
  const ORANGE = '#f58a1f', DUCK = '#ffd84a', WING = '#f2b92c';
  let grain = null;
  const setGrain = img => { grain = img; };
  const path = s => { const p = new Path2D(); s.split(' ').forEach((q, i) => { const [x, y] = q.split(','); i ? p.lineTo(+x, +y) : p.moveTo(+x, +y); }); p.closePath(); return p; };
  /** 결은 200px 마다 되풀이된다 */
  function tone(c, p, a = .72) {
    if (!grain) return;
    const t = c.createPattern(grain, 'repeat'); t.setTransform(new DOMMatrix().scale(200 / grain.width)); c.save(); c.globalAlpha *= a; c.fillStyle = t; c.fill(p); c.restore();
  }
  function fill(c, s, color, a) { const p = typeof s === 'string' ? path(s) : s; c.fillStyle = color; c.fill(p); tone(c, p, a); }
  function pen(c, d, w = 2.6, col = INK) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(new Path2D(d)); }
  /** 종이 한 장마다 얇은 그림자 */
  function lift(c, s, color, q) { const p = path(s); c.save(); c.shadowColor = 'rgba(59,42,30,.3)'; c.shadowBlur = 2 * q; c.shadowOffsetY = 2 * q; c.fillStyle = color; c.fill(p); c.restore(); tone(c, p); }

  /** 미리 그려 두는 조각. (ax, ay) = 땅에 닿는 점 */
  function make(w, h, ax, ay, draw, q = 2.5) {
    const c = document.createElement('canvas'); c.width = Math.ceil(w * q); c.height = Math.ceil(h * q);
    const g = c.getContext('2d'); g.scale(q, q); draw(g, q); return { c, w, h, ax, ay };
  }
  /** 흰 테두리 스티커: shapes [점, 색][] */
  function stick(w, h, ax, ay, shapes, marks, b = 4, q = 2.5) {
    return make(w, h, ax, ay, g => {
      g.lineJoin = 'round'; g.lineWidth = b * 2;
      for (const [dy, col] of [[3, THICK], [0, WHITE]]) { g.save(); g.translate(0, dy); if (dy) { g.shadowColor = 'rgba(59,42,30,.28)'; g.shadowBlur = 2 * q; g.shadowOffsetY = 2 * q; } g.fillStyle = g.strokeStyle = col; for (const [s] of shapes) { const p = path(s); g.fill(p); g.stroke(p); } g.restore(); }
      for (const [s, col] of shapes) fill(g, s, col);
      if (marks) marks(g);
    }, q);
  }

  // ---------- 아기 오리 (앞모습). swim = 물에 떠서 발이 안 보인다
  function duck(n, swim) {
    P.reseed(60 + n);
    const feet = swim ? [] : [[P.pts([[22, 78], [34, 76], [37, 88], [30, 85], [26, 90], [21, 86], [15, 88]]), ORANGE], [P.pts([[46, 76], [58, 78], [65, 88], [59, 86], [54, 90], [50, 85], [43, 88]]), ORANGE]];
    const body = [[P.cut(40, 58, 27, 23, 15, .03), DUCK], [P.pts([[38, 10], [34, 3], [41, 6], [45, 1], [46, 9]]), DUCK], [P.cut(40, 28, 20, 19, 14, .03), DUCK]];
    return stick(80, 98, 40, 88, [...feet, ...body], g => {
      fill(g, P.pts([[14, 50], [23, 48], [26, 60], [19, 70], [11, 62]]), WING); fill(g, P.pts([[66, 50], [57, 48], [54, 60], [61, 70], [69, 62]]), WING);
      fill(g, P.pts([[30, 31], [40, 27], [50, 31], [47, 37], [40, 39], [33, 37]]), ORANGE); pen(g, 'M33 33.500Q40 35.500 47 33.500', 1.5, '#b85c10');
      g.fillStyle = INK; for (const x of [31, 49]) { g.beginPath(); g.arc(x, 24, 2.7, 0, 7); g.fill(); }
    });
  }
  // ---------- 길가 풍경
  const tree = (c, fruit) => make(150, 190, 75, 184, (g, q) => {
    lift(g, P.pts([[68, 90], [83, 90], [86, 184], [65, 184]]), '#c9a06f', q); lift(g, P.cut(75, 66, 62, 60, 13, .05), c, q);
    if (fruit) for (const [x, y] of [[48, 70], [92, 42], [96, 88], [66, 34], [72, 100], [116, 66], [32, 46]]) fill(g, P.cut(x, y, 9.5, 9, 9, .05), fruit);
  }, 2);
  const pine = c => make(110, 200, 55, 194, (g, q) => {
    lift(g, P.pts([[49, 150], [62, 150], [63, 194], [48, 194]]), '#c9a06f', q);
    for (const [y, r] of [[170, 50], [122, 41], [78, 31]]) lift(g, P.pts([[55 - r, y], [55 + 2, y - 74], [55 + r, y - 2], [60, y + 4]]), c, q);
  }, 2);
  const bush = c => make(90, 56, 45, 50, (g, q) => { lift(g, P.cut(26, 32, 20, 18, 10, .05), c, q); lift(g, P.cut(62, 32, 22, 19, 10, .05), c, q); lift(g, P.cut(44, 26, 23, 22, 11, .05), c, q); }, 2);
  const house = (wall, roof, door) => make(150, 160, 75, 154, (g, q) => {
    lift(g, P.pts([[18, 64], [131, 62], [134, 154], [20, 154]]), wall, q); lift(g, P.pts([[2, 70], [70, 8], [148, 66]]), roof, q);
    fill(g, P.pts([[60, 104], [91, 103], [92, 154], [59, 154]]), door); fill(g, P.card(102, 88, 20, 20, 2), CREAM); fill(g, P.card(29, 88, 20, 20, 2), CREAM);
  }, 2);
  const flower = c => make(40, 54, 20, 50, g => { pen(g, 'M20 50L20 22M20 42L29 35', 3, '#8ba35a'); g.save(); g.shadowColor = 'rgba(59,42,30,.25)'; g.shadowBlur = 3; g.shadowOffsetY = 3; fill(g, P.cut(20, 17, 15, 15, 10, .14), c); g.restore(); fill(g, P.cut(20, 17, 5.5, 5.5, 7), CREAM); });
  const grass = c => make(40, 30, 20, 27, g => pen(g, 'M12 27L6 10M20 27V4M28 27L35 9', 3.4, c));
  const pebble = c => make(34, 20, 17, 13, (g, q) => lift(g, P.cut(17, 9, 13, 7, 9, .08), c, q));
  const reed = () => make(50, 130, 25, 126, (g, q) => { pen(g, 'M25 126L20 24M25 126L38 46M25 126L8 62', 3.4, '#8ba35a'); lift(g, P.cut(20, 22, 6, 19, 9, .04), '#a8764a', q); lift(g, P.cut(38, 42, 5, 16, 9, .04), '#a8764a', q); });
  const puddle = () => make(190, 64, 95, 32, (g, q) => { lift(g, P.cut(95, 31, 88, 25, 17, .05), '#a5d8dd', q); fill(g, P.cut(82, 29, 56, 13, 13, .05), '#c5e8e8'); pen(g, 'M52 27Q62 22 72 27M104 36Q114 31 124 36', 3, WHITE); }, 2);
  const pad = () => make(70, 30, 35, 15, (g, q) => { lift(g, P.pts([[35, 14], [62, 6], [67, 15], [56, 25], [36, 28], [14, 25], [3, 16], [12, 6], [33, 2]]), '#9cc27a', q); });
  const lotus = () => make(70, 44, 35, 30, (g, q) => { lift(g, P.pts([[35, 29], [62, 21], [67, 30], [56, 40], [36, 43], [14, 40], [3, 31], [12, 21], [33, 17]]), '#9cc27a', q); for (const p of [[[35, 32], [18, 24], [20, 12], [32, 20]], [[35, 32], [52, 24], [50, 12], [38, 20]], [[27, 30], [28, 14], [35, 4], [42, 14], [43, 30]]]) lift(g, P.pts(p), '#f7c2b4', q); });
  const frog = () => stick(84, 70, 42, 62, [[P.pts([[8, 62], [12, 46], [24, 44], [30, 62]]), '#7fb069'], [P.pts([[76, 62], [72, 46], [60, 44], [54, 62]]), '#7fb069'], [P.cut(42, 42, 25, 20, 13, .03), '#93c47d'], [P.cut(28, 20, 9, 9, 10), '#93c47d'], [P.cut(56, 20, 9, 9, 10), '#93c47d']],
    g => { for (const x of [28, 56]) { fill(g, P.cut(x, 20, 5.5, 5.5, 9), WHITE); g.fillStyle = INK; g.beginPath(); g.arc(x, 20, 2.8, 0, 7); g.fill(); } pen(g, 'M32 39Q42 47 52 39', 2.6); });
  const fly = (c, open) => stick(50, 44, 25, 22, open ? [[P.pts([[24, 22], [6, 4], [3, 18], [12, 27], [8, 38], [20, 36]]), c], [P.pts([[26, 22], [44, 4], [47, 18], [38, 27], [42, 38], [30, 36]]), c]] : [[P.pts([[24, 22], [15, 5], [13, 20], [18, 28], [16, 38], [23, 34]]), c], [P.pts([[26, 22], [35, 5], [37, 20], [32, 28], [34, 38], [27, 34]]), c]],
    g => pen(g, 'M25 14V33', 4), 3);
  const cookie = () => stick(90, 60, 45, 40, [[P.cut(45, 28, 37, 20, 22, .05), '#d9a5ae']], g => { for (let i = 0; i < 16; i++) fill(g, P.cut(45 + 28 * Math.cos(i * 2.4) * Math.sqrt(i / 16), 28 + 14 * Math.sin(i * 2.4) * Math.sqrt(i / 16), 3, 2.2, 6, .1), i % 2 ? '#e8bfc5' : '#c98e99'); });
  const star = (c, r) => make(r * 2 + 6, r * 2 + 6, r + 3, r + 3, (g, q) => lift(g, P.pts(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * .46 : r; return [r + 3 + k * Math.cos(a), r + 3 + k * Math.sin(a)]; })), c, q));
  const sun = (r, c) => make(r * 2 + 16, r * 2 + 16, r + 8, r + 8, (g, q) => lift(g, P.cut(r + 8, r + 8, r, r, 15, .03), c, q));
  const cloud = s => make(76 * s, 40 * s, 38 * s, 20 * s, (g, q) => lift(g, [[2, 24], [8, 13], [19, 12], [27, 4], [42, 3], [51, 10], [63, 11], [70, 23], [60, 29], [12, 30]].map(p => p[0] * s + ',' + p[1] * s).join(' '), WHITE, q));

  /** 색종이 글자. 글꼴이 아직 안 왔으면 저장하지 않는다 */
  const words = new Map();
  function word(t, color, size) {
    const k = t + color + size; if (words.has(k)) return words.get(k);
    const font = `700 ${size}px Gaegu, 'Apple SD Gothic Neo', sans-serif`, fat = size * .05, m = document.createElement('canvas').getContext('2d'); m.font = font;
    const w = m.measureText(t).width + 30, h = size * 1.5;
    const s = make(w, h, w / 2, h / 2, g => {
      g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = fat + Math.max(9, size * .22);
      for (const [dy, c] of [[4, THICK], [0, WHITE]]) { g.fillStyle = g.strokeStyle = c; g.strokeText(t, w / 2, h / 2 + dy); }
      g.fillStyle = g.strokeStyle = color; g.lineWidth = fat; g.strokeText(t, w / 2, h / 2); g.fillText(t, w / 2, h / 2);   // 손글씨체를 도톰하게
      if (grain) { const q = g.createPattern(grain, 'repeat'); q.setTransform(new DOMMatrix().scale(.5)); g.globalAlpha = .7; g.fillStyle = q; g.fillText(t, w / 2, h / 2); }
    });
    if (document.fonts.check(font, t)) words.set(k, s);
    return s;
  }
  window.Sprites = { setGrain, path, fill, tone, pen, lift, make, duck, tree, pine, bush, house, flower, grass, pebble, reed, puddle, pad, lotus, frog, fly, cookie, star, sun, cloud, word, ORANGE, DUCK };
})();
