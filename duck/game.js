/* 꽥꽥이 산책. 왼발·오른발을 번갈아 누르면 한 걸음에 노래 한 음. 노래가 끝나면 연못에 닿는다.
 * 길은 화면 안쪽으로 멀어진다: 리하는 깊이 z = 1 에 서서 우리 쪽으로 걸어오고, 지나친 것은 뒤로 작아진다. */
'use strict';
const HOME = '../';
const $ = id => document.getElementById(id), P = window.Paper, S = window.Sprites, app = $('app'), cv = $('stage'), ctx = cv.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? .3 : 1;
const sfx = new window.Sound();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const ease = t => 1 - (1 - t) ** 3, back = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

// ---------- 길 셋. 노래 길이 = 걸음 수
const C = 60, D = 62, E = 64, F = 65, GG = 67, A = 69;
const TWINKLE = [C, C, GG, GG, A, A, GG, F, F, E, E, D, D, C, GG, GG, F, F, E, E, D, GG, GG, F, F, E, E, D, C, C, GG, GG, A, A, GG, F, F, E, E, D, D, C];
const PLANE = [E, D, C, D, E, E, E, D, D, D, E, E, E, E, D, C, D, E, E, E, D, D, E, D, C];
const BRIDGE = [GG, A, GG, F, E, F, GG, D, E, F, E, F, GG, GG, A, GG, F, E, F, GG, D, GG, E, C];
const ROADS = [
  { name: '아침 꽃길', photo: 'photo1', song: TWINKLE, ducks: [5, 15, 30], puddles: [10, 35], cookie: 22, frog: 26, fly: 2,
    sky: '#fffbf0', sun: '#ffe7ab', far: '#e3ebc2', mid: '#d3e0a6', grass: ['#c6d994', '#cfdf9f'], road: P.BUTTER, edge: '#f3cf7c', tree: '#a8c780', fruit: null, flowers: ['#f7a48c', '#ffffff', '#f9c56a', '#f7c2b4'], tuft: '#8ba35a' },
  { name: '귤밭 길', photo: 'look', song: [...PLANE, ...PLANE], ducks: [4, 13, 22, 38], puddles: [18, 43], cookie: 29, frog: 9, fly: 33,
    sky: '#fff6df', sun: '#ffd98a', far: '#dbe6b4', mid: '#bfd596', grass: ['#b5cf85', '#bed691'], road: '#ffe9b8', edge: '#eec88a', tree: '#8fb86c', fruit: '#f58a1f', flowers: ['#ffffff', '#f9c56a', '#f58a1f'], tuft: '#7d9a50' },
  { name: '노을 길', photo: 'photo3', song: [...BRIDGE, ...BRIDGE], ducks: [3, 11, 19, 30, 40], puddles: [7, 35], cookie: 25, frog: 15, fly: 21,
    sky: '#ffdcc2', sun: '#f79a6b', far: '#e9c3a0', mid: '#cdbf86', grass: ['#bdb877', '#c6c081'], road: '#ffe2b0', edge: '#e5b578', tree: '#a9ab68', fruit: null, flowers: ['#f7a48c', '#ffe39a', '#ffffff'], tuft: '#8f8a48' }
];
const NUM = ['', '하나', '둘', '셋', '넷', '다섯'];
let saved = { done: [false, false, false], last: 0 };
try { const v = JSON.parse(localStorage.getItem('riha-duck-1')); if (v && Array.isArray(v.done)) saved = { done: [0, 1, 2].map(i => !!v.done[i]), last: clamp(v.last | 0, 0, 2) }; } catch (_) {}
const save = () => { try { localStorage.setItem('riha-duck-1', JSON.stringify(saved)); } catch (_) {} };

// ---------- 사진
const PICS = ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'stand', 'eat', 'photo1', 'look', 'photo3'], pic = {};
const readOnce = (src, name) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('사진을 읽지 못했어요: ' + name)); i.src = src; });
/** 통신이 잠깐 끊겨도 세 번까지 다시 받는다 */
async function readImage(src, name) { for (let n = 1; ; n++) { try { return await readOnce(src + (n > 1 ? '?' + n : ''), name); } catch (e) { if (n > 3) throw e; await new Promise(r => setTimeout(r, 250 * n)); } } }
// 왼발 = 화면 왼쪽 발을 앞으로 딛는 장면들, 오른발 = 오른쪽 발. 영상 07 의 실제 걸음 순서
const WALK = [['w2', 'w3', 'w4', 'w5'], ['w6', 'w7', 'w8', 'w1']];

// ---------- 자리
let W = 390, H = 844, U = 390, dpr = 2, sat = 0, footY = 690, tall = 460, hor = 420, CX = 195;
function measure() {
  W = innerWidth; H = app.clientHeight; U = app.clientWidth; dpr = Math.min(2.5, devicePixelRatio || 1); CX = W / 2;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  sat = $('top').offsetTop - 12;
  const feetTop = $('feet').offsetTop, head = $('hint').offsetTop + 42;   // 안내 한 줄까지 비워 둔다
  footY = feetTop - 18; tall = Math.max(150, Math.min(footY - head, U * 1.3)); hor = footY - tall * .56;
}

// ---------- 조각 (길마다 색이 달라 다시 만든다)
let art = {}, road = ROADS[saved.last], roadNo = saved.last;
function makeArt() {
  P.reseed(17); const r = road;
  art = {
    duck: [0, 1, 2, 3, 4].map(i => S.duck(i)), swim: [0, 1, 2, 3, 4].map(i => S.duck(i, true)),
    trees: [S.tree(r.tree, r.fruit), r.fruit ? S.tree(r.tree, r.fruit) : S.pine(r.tree), S.tree(r.tree, r.fruit || '#f7c2b4')], bush: S.bush(r.tree),
    houses: [S.house('#fbe3cf', '#eeb39a', '#d99c84'), S.house('#fff3cf', '#a9cfc4', '#8dbab0')],
    flowers: r.flowers.map(S.flower), grass: S.grass(r.tuft), pebbles: [S.pebble('#f6d98f'), S.pebble('#fff3cf'), S.pebble(r.edge)],
    reed: S.reed(), puddle: S.puddle(), pad: S.pad(), lotus: S.lotus(), frog: S.frog(), fly: [S.fly('#f79a8a', true), S.fly('#f79a8a', false)], cookie: S.cookie(),
    star: [S.star(P.BUTTER, 12), S.star('#f7a48c', 10)], sun: S.sun(36, r.sun), clouds: [S.cloud(1), S.cloud(.75), S.cloud(1.3)]
  };
}
/** 뒤 풍경 한 장: 하늘, 해, 먼 언덕과 마을 */
let backdrop = null;
function makeBack() {
  const c = document.createElement('canvas'), g = c.getContext('2d'), h = hor + 60; c.width = Math.round(W * dpr); c.height = Math.round(h * dpr); g.scale(dpr, dpr); P.reseed(11);
  const r = road, put = (s, x, y, k = 1) => g.drawImage(s.c, x - s.ax * k, y - s.ay * k, s.w * k, s.h * k);
  S.fill(g, P.pts([[0, 0], [W, 0], [W, h], [0, h]]), r.sky);
  const sunY = Math.max(sat + 150, hor - 150); put(art.sun, W - Math.min(56, W * .14), sunY, 1.1);
  put(art.clouds[1], W - 30, sunY + 30); put(art.clouds[0], 26, sunY - 22);
  const sky = footY - tall - sat;   // 리하 머리 위 하늘이 넓으면 구름을 키워 채운다
  if (sky > 155) { const k = clamp(sky / 190, .9, 1.35); put(art.clouds[2], CX + U * .33, sat + 168, k); put(art.clouds[2], CX - U * .36, sat + 186, k * 1.1); put(art.clouds[0], CX - U * .08, sat + 158, k * .8); } else put(art.clouds[1], CX - U * .2, sat + 150, .9);
  const hill = (y, ys, col) => S.lift(g, P.pts([[-20, h + 20], ...ys.map((v, i) => [lerp(-10, W + 10, i / (ys.length - 1)), y + v]), [W + 20, h + 20]]), col, dpr);
  hill(hor - 62, [6, -8, -16, -2, 20, 26, 12, -10, -18, -6, 8], r.far);
  put(art.houses[0], CX - U * .41, hor - 22, .36); put(art.houses[1], CX - U * .3, hor - 8, .28); put(art.houses[0], CX + U * .43, hor - 18, .36);
  put(art.trees[0], CX + U * .32, hor - 8, .2); put(art.trees[1], CX - U * .48, hor + 2, .22);
  hill(hor - 12, [0, -10, -4, 6, 10, 4, 8, 6, -8, -14, -4], r.mid);
  backdrop = { c, h };
}

// ---------- 놀이 상태
const G = { mode: 'start', n: 0, pos: 0, side: 1, stepAt: -9, dur: .28, tilt: 0, tiltTo: 0, idle: 0, things: [], ducks: [], bits: [], words: [], eat: null, fly: null, end: null, combo: 0, lastTap: 0, gap: 0, squash: 0, flood: 0 };
let now = 0;
const STEP = .17, NEAR = .58, FAR = 7.5, HALF = 88;
const z = s => 1 + (G.pos - s) * STEP;
/** 길은 멀리서 살짝 휘어진다 */
const bend = d => CX + (d > 1 ? Math.sin(G.pos * .09) * 16 * (d - 1) : 0) / Math.max(1, d * .55);
const gy = d => hor + (footY - hor) / d;
function hash(i) { const x = Math.sin(i * 127.1 + roadNo * 31.7) * 43758.5453; return x - Math.floor(x); }

function reset(no = roadNo) {
  const changed = no !== roadNo || !art.duck; roadNo = no; road = ROADS[no]; saved.last = no; save();
  if (changed) makeArt(); makeBack();
  const N = road.song.length, t = [];
  for (let i = -40; i < N - 1; i++) {   // 길가를 채우는 것들
    const a = hash(i), b = hash(i + 500), side = i % 2 ? 1 : -1;
    if (i % 3 === 0) t.push({ s: i + a * .6, x: side * (235 + 120 * b), k: 1.05 + .35 * a, art: art.trees[Math.floor(b * 3)] });
    if (i % 3 === 1) t.push({ s: i + b * .6, x: -side * (330 + 190 * b), k: 1.2 + .3 * b, art: art.trees[Math.floor(a * 3)] });
    if (i % 11 === 4) t.push({ s: i, x: -side * (250 + 30 * a), k: 1.1, art: art.houses[Math.floor(b * 2)] });
    if (i % 4 === 2) t.push({ s: i + .3, x: side * (172 + 60 * a), k: .9, art: art.bush });
    t.push({ s: i + a, x: -side * (HALF + 22 + 95 * b), k: .75 + .35 * a, art: art.flowers[Math.floor(a * art.flowers.length)] });
    t.push({ s: i + b, x: side * (HALF + 14 + 130 * a), k: .9, art: art.grass });
    t.push({ s: i + .5 + a * .4, x: (b - .5) * 2 * (HALF - 18), k: .6 + .5 * a, art: art.pebbles[Math.floor(b * 3)], flat: true });
  }
  for (const q of [-150, -115, 120, 158, -210, 220]) t.push({ s: N - 1.2 + (q % 7) * .05, x: q, k: 1, art: art.reed });
  road.puddles.forEach(s => t.push({ s: s + .1, x: 0, k: .95, art: art.puddle, flat: true, water: true }));
  t.push({ s: road.cookie + .15, x: 6, k: .95, art: art.cookie, flat: true, kind: 'cookie' });
  const frog = { s: road.frog, x: -26, k: .85, art: art.frog, kind: 'frog' }; t.push(frog);
  Object.assign(G, { mode: 'start', n: 0, pos: 0, side: 1, stepAt: -9, tilt: 0, tiltTo: 0, idle: 9, things: t, bits: [], words: [], eat: null, end: null, combo: 0, lastTap: 0, gap: 0, squash: 0, flood: 0, frog, fly: null,
    ducks: road.ducks.map((s, i) => ({ s, i, x: (i % 2 ? 1 : -1) * 112, join: null, hop: -9 })) });
  t.sort((a, b) => a.s - b.s);
  app.dataset.mode = 'start'; hint('왼발, 오른발 번갈아 눌러요'); cue(0); drawTrack(); progress();
}
const hintText = { t: '', until: Infinity };
function hint(t, sec) { const h = $('hint'); if (t) h.textContent = t; h.classList.toggle('off', !t); hintText.until = sec ? now + sec : Infinity; }
/** 이번에 누를 발을 살짝 들썩이게 한다 */
function cue(side) { G.cue = side; $('left').classList.toggle('cue', side === 0); $('right').classList.toggle('cue', side === 1); }

// ---------- 알갱이와 글자
function burst(x, y, cols, n, v, size = 5, up = 1) { n = Math.round(n * (calm < 1 ? .5 : 1)); for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = v * (.35 + .65 * Math.random()); G.bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * .6 - v * up, r: size * (.6 + .8 * Math.random()), w: Math.random() * 6, vw: (Math.random() - .5) * 14, c: cols[i % cols.length], t: 0, life: .55 + .45 * Math.random(), n: 3 + i % 3 }); } }
function say(t, x, y, color, size = 40, life = .75) { G.words.push({ t, x, y, color, size, life, a: now, r: (Math.random() - .5) * .24 }); if (G.words.length > 7) G.words.shift(); }

// ---------- 한 걸음
const headY = () => footY - tall;
function press(side) {
  const b = $(side ? 'right' : 'left'); b.classList.add('down'); clearTimeout(b.off); b.off = setTimeout(() => b.classList.remove('down'), 110);
  if (G.mode === 'end' || !$('ask').hidden) return;
  if (G.eat) return munch();
  if (G.mode === 'arrive') return;
  if (G.mode === 'start') { G.mode = app.dataset.mode = 'walk'; hint(''); G.side = 1 - side; }
  if (side === G.side) {   // 같은 발을 또 눌러도 괜찮다. 제자리에서 콩
    G.squash = now; G.combo = 0; sfx.step(side); hint(side ? '이번엔 왼발!' : '이번엔 오른발!', 1.4); cue(1 - side); return;
  }
  const gap = now - G.lastTap, even = G.gap && Math.abs(gap - G.gap) < G.gap * .4 && gap < 1.3; G.lastTap = now; G.gap = gap; G.combo = even ? G.combo + 1 : 0;
  G.side = side; G.n++; G.stepAt = now; G.dur = clamp(gap * .95, .17, .32); G.tiltTo = (side ? 7.5 : -3.5) * calm; G.idle = 0; cue(-1);
  if (hintText.until !== Infinity) hint('');
  const N = road.song.length, m = road.song[G.n - 1];
  sfx.step(side); sfx.note(m + 12, .8);
  if (G.combo >= 3) sfx.note(m + 24, .22, .01);
  const sx = side ? 1 : -1;
  say(side ? '뚱' : '뒤', CX + sx * Math.min(U * .385, tall * .42), headY() + tall * .1 + (G.n % 3) * 12, side ? P.TEAL : P.RED, Math.min(66, U * .16));
  if (!water()) burst(CX + sx * 22, footY + 2, [road.edge, P.CREAM], 5, 55, 4, .6);
  if (G.combo >= 3) bloom(sx);
  meet(); progress();
  if (G.n >= N) arrive();
}
/** 박자가 고르면 발밑 길가에 꽃이 핀다 */
function bloom(sx) {
  for (const k of [-1, 1]) G.things.push({ s: G.n - .25 + Math.random() * .2, x: k * (HALF + 10 + Math.random() * 44), k: 1, art: art.flowers[(G.n + k + 4) % art.flowers.length], born: now });
  G.things.sort((a, b) => a.s - b.s);
  if (G.combo === 3 || G.combo % 8 === 0) { G.ducks.forEach((d, i) => { if (d.join) d.hop = now + i * .07; }); if (G.ducks.some(d => d.join)) sfx.quack(1.8, { gain: .7, at: .08 }); }
}
const water = () => road.puddles.some(s => G.n === s || G.n === s + 1);
function meet() {
  for (const d of G.ducks) if (!d.join && G.n === d.s + 1) {
    const k = 1 / z(d.s); d.join = now; d.from = [bend(z(d.s)) + d.x * k, gy(z(d.s))];
    sfx.quack(1.75, { at: .12 }); say('꽥!', CX + Math.sign(d.x) * U * .34, footY - 96, '#e07a10', 32, .9);
    setTimeout(() => progress(true), 350);
  }
  if (water()) { sfx.splash(); burst(CX, footY, ['#a5d8dd', '#c5e8e8', '#ffffff'], 18, 150, 6); }
  if (G.n === road.frog + 1) { G.frog.go = now; G.frog.from = [bend(z(G.frog.s)) + G.frog.x, gy(z(G.frog.s))]; sfx.croak(); say('개굴', CX + U * .3, footY - 60, '#5c8f45', 28, .9); }
  if (G.n === road.fly) G.fly = { a: now };
  if (G.n === road.cookie) { G.eat = { at: now + .45, bites: 0 }; cue(-1); }
}

// ---------- 뻥튀기
const BITES = 5;
function munch() {
  if (now < G.eat.at || G.eat.done) return;
  G.eat.bites++; G.squash = now; sfx.crunch();
  const y = footY - tall * .5; for (const k of [-1, 1]) burst(CX + 8 + k * tall * .13, y + 14, ['#d9a5ae', '#e8bfc5', '#c98e99'], 6, 90, 4, .1);   // 얼굴을 가리지 않게 뻥튀기 양옆에서 떨어진다
  const s = G.eat.bites % 2 ? -1 : 1; say(G.eat.bites >= BITES ? '냠냠!' : '바삭', CX + s * U * .32, y - 20 - Math.random() * 40, '#c2607a', G.eat.bites >= BITES ? 40 : 34, .8);
  if (G.eat.bites >= BITES) { G.eat.done = now; hint(''); setTimeout(() => { G.eat = null; G.lastTap = 0; G.gap = 0; G.idle = 0; G.things = G.things.filter(t => t.kind !== 'cookie'); cue(1 - G.side); }, 750); }
}

// ---------- 연못
function arrive() {
  G.mode = 'arrive'; cue(-1); hint('');
  [0, 4, 7, 12].forEach((d, i) => sfx.note(72 + d, .6, .38 + i * .11));
  setTimeout(() => {
    G.end = { a: now, hop: -9 }; sfx.bigSplash(); for (const k of [-1, 1]) burst(CX + k * U * .36, footY - 10, ['#a5d8dd', '#c5e8e8', '#ffffff', '#8fcbd0'], 24, 260, 9, 1.2);   // 얼굴 말고 양옆으로
    G.ducks.forEach((d, i) => { d.join = d.join || now; d.hop = now + .25 + i * .12; }); sfx.quack(1.8, { at: .45 }); sfx.quack(1.95, { at: .6, gain: .8 });
  }, 420);
  setTimeout(() => {
    G.mode = app.dataset.mode = 'end'; hint(`아기 오리 ${NUM[road.ducks.length]}이랑 첨벙첨벙`);
    if (!saved.done[roadNo]) { saved.done[roadNo] = true; save(); setTimeout(flyPhoto, 900); }
  }, 1500);
}
/** 처음 모은 사진은 '산책길' 지도로 날아가 붙는다 */
function flyPhoto() {
  if (G.mode !== 'end') return;
  const i = new Image(); i.src = `img/${road.photo}.webp`; i.className = 'fly'; i.alt = '';
  const m = $('map').getBoundingClientRect(), a = app.getBoundingClientRect(), x = m.left - a.left + m.width / 2, y = m.top - a.top + m.height / 2, x0 = x - 16, y0 = y + 128;   // 얼굴을 가리지 않게 지도 바로 아래에 나타난다
  const end = () => { i.remove(); const b = $('map'); drawMap(); b.classList.remove('got'); void b.offsetWidth; b.classList.add('got'); sfx.note(88, .5); sfx.note(91, .45, .09); };
  i.onload = () => { app.append(i); const w = i.offsetWidth / 2, tr = (px, py, s, r) => `translate(${px - w}px,${py - 75}px) scale(${s}) rotate(${r}deg)`;
    if (calm < 1 || !i.animate) return end();
    i.animate([{ transform: tr(x0, y0, .2, 0), opacity: 0 }, { transform: tr(x0, y0, .75, -7), opacity: 1, offset: .25 }, { transform: tr(x0, y0 - 6, .72, 4), opacity: 1, offset: .6 }, { transform: tr(x, y, .2, 10), opacity: 1 }], { duration: 1300, easing: 'ease-in-out', fill: 'both' }).onfinish = end; };
}

// ---------- 그리기
function put(s, x, y, k = 1, rot = 0, sy = 1, a = 1) { ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(k, k * sy); ctx.drawImage(s.c, -s.ax, -s.ay, s.w, s.h); ctx.restore(); }
function photo(name, x, y, { rot = 0, sx = 1, sy = 1, h = tall } = {}) {
  const i = pic[name]; if (!i) return; const walk = name[0] === 'w', k = h / 965, ax = walk ? 455 : i.width / 2, ay = walk ? 1008 : i.height - 28;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot * Math.PI / 180); ctx.scale(k * sx, k * sy); ctx.drawImage(i, -ax, -ay); ctx.restore();
}
const lineY = (y, amp, len, sp, x) => y + Math.sin(x / len + now * sp * calm) * amp + Math.sin(x / (len * .43) + 2 - now * sp * .7 * calm) * amp * .4;
/** 종이를 물결 모양으로 오린 띠 */
function wave(y, amp, len, sp, color, rim) {
  const top = []; for (let x = -10; x <= W + 20; x += 18) top.push([x, lineY(y, amp, len, sp, x)]);
  const shape = d => { const p = new Path2D(); top.forEach(([x, v], i) => i ? p.lineTo(x, v + d) : p.moveTo(x, v + d)); p.lineTo(W + 20, H + 10); p.lineTo(-10, H + 10); p.closePath(); return p; };
  if (rim) { ctx.fillStyle = 'rgba(59,42,30,.16)'; ctx.fill(shape(-2.5)); ctx.fillStyle = rim; ctx.fill(shape(0)); S.fill(ctx, shape(4), color); } else S.fill(ctx, shape(0), color);
}
function ground() {
  ctx.fillStyle = road.grass[0]; const top = hor - 2; S.fill(ctx, P.pts([[0, top], [W, top], [W, H], [0, H]]), road.grass[0]);
  // 풀밭 띠가 뒤로 흘러 걷는 느낌을 준다
  const first = Math.ceil(G.pos - (FAR - 1) / STEP), last = Math.ceil(G.pos + (1 - NEAR) / STEP) + 1, edge = (i, j) => gy(Math.max(.4, z(i) + (hash(i * 7 + j) - .5) * .1));
  ctx.fillStyle = road.grass[1];
  for (let i = first - ((first % 4) + 4) % 4; i <= last; i += 4) {
    ctx.beginPath(); const n = 6; for (let j = 0; j <= n; j++) ctx.lineTo(W * j / n, edge(i, j)); for (let j = n; j >= 0; j--) ctx.lineTo(W * j / n, edge(i + 2, j)); ctx.fill();
  }
  const side = (k, extra) => { const o = []; for (let i = first; i <= last; i++) { const d = Math.max(.4, z(i)); o.push([bend(d) + k * (HALF + extra + (hash(i * 3 + k) - .5) * 15) / d, gy(d)]); } return o; };
  const strip = (extra, col, dy) => { const p = new Path2D(); [...side(-1, extra), ...side(1, extra).reverse()].forEach(([x, y], i) => i ? p.lineTo(x, y + dy) : p.moveTo(x, y + dy)); p.closePath(); dy || extra ? (ctx.fillStyle = col, ctx.fill(p)) : S.fill(ctx, p, col); };
  strip(7, road.edge, 2); strip(0, road.road, 0);
}
function pond() {   // 연못 가장자리가 발밑을 지나 뒤로 물러난다
  const d = z(road.song.length - .4); if (d < .05 || gy(d) > H + 20) return;
  const y = Math.max(gy(d), hor + 20); wave(y - 5, 4, 46, .5, '#f6eed2'); wave(y + 2, 4, 46, .5, '#a5d8dd');
  if (G.end) { const e = now - G.end.a; for (const [x, v, s] of [[.13, .28, 1], [.86, .2, 0], [.77, .5, 1], [.2, .62, 0]]) put(s ? art.lotus : art.pad, CX + (x - .5) * U + Math.sin(now * .5 + x * 9) * 4 * calm, lerp(y, footY, v) + Math.sin(now + x * 7) * 1.5, .6 + v * .5, 0, 1, clamp(e * 2 - .6, 0, 1)); }
}
// 뒤따르는 자리: 다리 양옆부터 차례로 뒤로
const SLOT = [[-.255, -6, 1], [.265, -9, 1], [-.405, -40, .86], [.415, -44, .86], [-.3, -86, .7]];
const SWIM = [[-.36, 0], [.37, 0], [-.2, 1], [.22, 1], [.01, 1]], ROW = [[-.38, 1], [.38, 1], [-.19, 1], [.2, 1], [.01, 1]];   // 옆으로 넓은 사진이면 모두 앞줄
const broad = () => pic[road.photo].width > pic[road.photo].height;
/** 도착 사진의 높이와, 앞 물결을 얼마나 올릴지 */
function finale() { const i = pic[road.photo], h = Math.min(tall, U * .98 / i.width * 965); return { h, up: broad() ? Math.max(0, tall - h * i.height / 965) * .5 : 0 }; }
function drawDuck(d, layer) {
  const s = art.duck[d.i], size = clamp(tall / 440, .7, 1.05) * .9;
  if (G.end) {
    const [x, l] = (broad() ? ROW : SWIM)[d.i]; if (l !== layer) return;
    const e = clamp((now - G.end.a - .15 - d.i * .06) / .5, 0, 1), y = (l ? footY + 22 : footY - 20) + (1 - back(e)) * 90, hop = Math.max(0, Math.sin(clamp((now - d.hop) / .42, 0, 1) * Math.PI)) * 26 * calm;
    const px = CX + x * U + Math.sin(now * .6 + d.i * 2) * 7 * calm; d.at = [px, y - 34]; put(art.swim[d.i], px, y + 6 - hop + Math.sin(now * 2 + d.i) * 2 * calm, size * (l ? 1.05 : .95), Math.sin(now * 1.7 + d.i * 1.3) * .07 * calm); return;
  }
  const phase = now - G.stepAt < G.dur ? Math.sin((now - G.stepAt) / G.dur * Math.PI) : 0;
  if (!d.join) { const q = z(d.s); if (q < NEAR || q > FAR) return; const k = 1 / q, near = clamp(1 - Math.abs(q - 1) * 2, 0, 1); d.at = [bend(q) + d.x * k, gy(q) - 40]; put(s, bend(q) + d.x * k, gy(q) - Math.abs(Math.sin(now * 5)) * 7 * near * calm, size * k, Math.sin(now * 4 + d.i) * .06 * calm); return; }
  const [x, dy, k] = SLOT[d.i], tx = CX + x * Math.min(U, tall * .95), ty = footY + dy, e = clamp((now - d.join) / .6, 0, 1), u = e * e * (3 - 2 * e);
  const hop = Math.sin(e * Math.PI) * 52 + Math.max(0, Math.sin(clamp((now - d.hop) / .36, 0, 1) * Math.PI)) * 24 * calm;
  const px = lerp(d.from ? d.from[0] : tx, tx, u), py = lerp(d.from ? d.from[1] : ty, ty, u); d.at = [px, py - 40];
  put(s, px, py - hop - phase * 6 * calm, size * lerp(1, k, u), -G.tilt * 1.5 * Math.PI / 180 * (d.i % 2 ? 1 : -1));
}
function riha() {
  const sq = now - G.squash, wob = sq < .4 ? Math.sin(sq * 24) * Math.exp(-sq * 8) * .055 * calm : 0, sx = 1 + wob, sy = 1 - wob;
  if (G.end) {   // 물에서 뿅 올라온다
    const e = clamp((now - G.end.a) / .6, 0, 1), { h, up } = finale(), hop = Math.max(0, Math.sin(clamp((now - G.end.hop) / .5, 0, 1) * Math.PI)) * 30 * calm;
    photo(road.photo, CX, footY - up + 14 + h * .065 + (1 - back(e)) * 120 - hop + Math.sin(now * 1.6) * 3 * calm, { rot: Math.sin(now * 1.1) * 1.6 * calm, sx, sy, h }); return;
  }
  ctx.fillStyle = 'rgba(59,42,30,.13)'; ctx.beginPath(); ctx.ellipse(CX, footY - 1, tall * .17, tall * .022, 0, 0, 7); ctx.fill();
  if (G.eat && now >= G.eat.at) { const e = clamp((now - G.eat.at) / .3, 0, 1); photo('eat', CX, footY, { rot: Math.sin(now * 3) * 1.2 * calm, sx: sx * lerp(1.06, 1, e), sy: sy * lerp(.93, 1, back(e)) }); return; }
  if (G.mode === 'start' || G.idle > 3) { photo('stand', CX, footY, { rot: Math.sin(now * 3.5) * 2.6 * calm, sx, sy }); return; }
  const t = clamp((now - G.stepAt) / G.dur, 0, 1), set = WALK[G.side], bob = Math.sin(t * Math.PI) * 10 * calm;
  photo(set[Math.min(3, Math.floor(t * 4))], CX + G.tilt * 1.1, footY - bob, { rot: G.tilt, sx, sy: sy * (1 + Math.sin(t * Math.PI) * .012) });
}
function thing(t) {
  const d = z(t.s); if (d < NEAR * .8 || d > FAR) return;
  if (t.kind === 'cookie' && G.eat && now >= G.eat.at) return;
  const k = t.k / d, x = bend(d) + t.x / d, y = gy(d); if (x < -140 * k || x > W + 140 * k || y - t.art.h * k > H) return;
  if (t.go) { const e = now - t.go; if (e > 1.5) return; const u = e / 1.5; put(t.art, lerp(t.from[0], CX + U * .75, u), t.from[1] - 20 * u - Math.abs(Math.sin(u * Math.PI * 3)) * 44 * calm, t.k); return; }
  put(t.art, x, y, k * (t.born ? back(clamp((now - t.born) / .35, 0, 1)) : 1), 0, 1, clamp((FAR - d) * 1.5, 0, 1));
}
function butterfly() {
  if (!G.fly || G.end) return; const e = now - G.fly.a; if (e > 7) { G.fly = null; return; }
  const inn = ease(clamp(e / 1.2, 0, 1)), out = clamp((e - 5.6) / 1.4, 0, 1), x = CX + Math.sin(e * 1.5) * U * .36 + (1 - inn) * U * .6 + out * U * .8, y = headY() + Math.cos(e * 2.3) * 16 - out * 160;
  put(art.fly[Math.floor(now * 9) % 2], x, y, .95, Math.sin(e * 2) * .3);
}
function draw() {
  if (!backdrop || !pic.w1) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  ctx.drawImage(backdrop.c, 0, 0, W, backdrop.h); ground();
  const over = G.things.filter(t => z(t.s) < 1 && !t.flat);
  for (const t of G.things) if (t.flat) thing(t);
  if (!G.end) pond();
  for (const t of G.things) if (!t.flat && z(t.s) >= 1) thing(t);   // 먼 것부터 (s 작은 순)
  if (G.end) pond();
  if (!G.end) { for (const d of [...G.ducks].reverse()) if (d.join || z(d.s) >= 1) drawDuck(d); } else for (const d of G.ducks) drawDuck(d, 0);
  if (G.end) for (let i = 0; i < 16; i++) {   // 하늘에서 색종이 별이 천천히 내려온다
    const top = sat + 130, len = hor + 40 - top, v = (hash(i + 90) + now * (.05 + .03 * hash(i)) * calm) % 1, e = clamp((now - G.end.a - .5) * 1.5, 0, 1);
    put(art.star[i % 2], CX + (hash(i + 40) - .5) * U + Math.sin(now + i) * 9 * calm, top + v * len, .7 + hash(i + 9) * .5, now * .5 * calm + i, 1, e * clamp(Math.min(v, 1 - v) * 8, 0, 1));
  }
  riha();
  if (G.end) { const r = (1 - ease(clamp((now - G.end.a) / .5, 0, 1))) * 120; wave(footY - finale().up - 12 + r, 5, 52, 1, '#8fcbd0', '#e6f4ee'); for (const d of G.ducks) drawDuck(d, 1); wave(footY + 32 + r, 5, 44, -1.2, '#7bbfc8', '#d8eeea'); }
  else { for (const t of over) thing(t); for (const d of G.ducks) if (!d.join && z(d.s) < 1) drawDuck(d); }
  butterfly();
  for (const b of G.bits) { ctx.save(); ctx.globalAlpha = clamp((b.life - b.t) * 5, 0, 1); ctx.translate(b.x, b.y); ctx.rotate(b.w); ctx.fillStyle = b.c; ctx.beginPath(); for (let i = 0; i < b.n + 2; i++) { const a = i / (b.n + 2) * 6.283, r = b.r * (i % 2 ? .8 : 1.1); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.fill(); ctx.restore(); }
  for (const w of G.words) { const e = now - w.a, k = back(clamp(e / .18, 0, 1)); put(S.word(w.t, w.color, Math.round(w.size)), w.x, w.y - e * 26 * calm, Math.max(.01, k), w.r, 1, clamp((w.life - e) * 5, 0, 1)); }
}
function update(dt) {
  now += dt; G.idle += G.mode === 'walk' && !G.eat ? dt : 0;
  const to = G.n + (G.mode === 'arrive' || G.end ? (G.end ? 15 : .6) : 0); G.pos += (to - G.pos) * (1 - Math.exp(-dt * (G.end ? 2.2 : 11)));
  const rest = now - G.stepAt > G.dur + .5 ? .55 : 1; G.tilt += (G.tiltTo * rest - G.tilt) * (1 - Math.exp(-dt * 13));
  for (const b of G.bits) { b.t += dt; b.vy += 620 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.w += b.vw * dt; }
  G.bits = G.bits.filter(b => b.t < b.life); G.words = G.words.filter(w => now - w.a < w.life);
  if (hintText.until < now) hint('');
  if (G.mode === 'start') { const s = Math.floor(now / .9) % 2; if (G.cue !== s) cue(s); }
  else if (G.mode === 'walk' && !G.eat && G.idle > 1.1 && G.cue !== 1 - G.side) cue(1 - G.side);
  if (G.eat && !G.eat.done && now >= G.eat.at && !G.eat.told) { G.eat.told = true; hint('뻥튀기다! 톡톡 눌러 먹어요'); cue(0); $('right').classList.add('cue'); }
}
let prev = 0;
function loop(t) { const dt = Math.min(.05, (t - prev) / 1000 || 0); prev = t; update(dt); draw(); requestAnimationFrame(loop); }

// ---------- 글자·버튼
function sticker(id, w, h, shapes, o) { const b = typeof id === 'string' ? $(id) : id; b.style.width = w + 'px'; b.style.height = h + 'px'; b.innerHTML = P.sticker(w, h, shapes, o); return b; }
const label = (t, top, c = P.INK) => `<span class="name" style="top:${top}px;color:${c}">${t}</span>`;
function drawMap() {
  P.reseed(25);   // 접은 지도: 길과 연못. 모은 사진 수만큼 별
  sticker('map', 62, 70, [[P.pts([[3, 9], [21, 3], [41, 9], [59, 3], [58, 48], [41, 53], [21, 48], [4, 53]]), '#cfe0a0'], [P.card(0, 46, 62, 24), P.WHITE, true]], {
    marks: P.piece(P.cut(45, 19, 9, 6, 10, .05), '#8fcbd0') + P.pen('M13 41Q16 29 26 31T39 23', 4.5, '#fff3cf') + P.pen('M21 5V46M41 10V46', 1.5, 'rgba(59,42,30,.22)'), label: label('산책길', 48) });
}
function footButton(id, name, flip) {
  P.reseed(flip ? 82 : 81); const w = Math.min(172, (U - 62) / 2), h = 100, k = w / 160, f = x => (flip ? 160 - x : x) * k;
  const toe = [[56, 99], [42, 84], [16, 62], [3, 42], [4, 24], [17, 14], [32, 17], [46, 28], [53, 10], [68, 1], [88, 2], [101, 12], [107, 29], [122, 20], [140, 18], [154, 28], [156, 46], [144, 65], [119, 84], [106, 99]].map(([x, y]) => [+f(x).toFixed(1), y]);
  sticker(id, w, h, [[P.pts(toe), flip ? '#f0781a' : '#f58a1f']], { border: 6, marks: P.pen(`M${f(50)} 40L${f(61)} 52M${f(105)} 40L${f(97)} 52`, 4, '#c95f05'), label: `<span class="name">${name}</span>` });
}
function wide(b, t, w, main) { return sticker(b, w, 56, [[P.card(0, 0, w, 56), main ? P.RED : P.WHITE, true]], { label: `<span class="name" style="color:${main ? '#fff' : P.INK}">${t}</span>` }); }
/** 연못까지 온 만큼. 점 = 길에서 만날 아기 오리 */
function trackW() { return Math.min(300, U - 24 - 124 - 30); }
function drawTrack() {
  const w = trackW(), N = road.song.length; P.reseed(91);
  const strip = P.card(0, 24, w - 30, 20, 3), shape = [[strip], [P.cut(w - 22, 32, 24, 19, 14, .05)]];
  const back = (c, y) => `<g transform="translate(0 ${y})">${shape.map(s => `<polygon points="${s[0]}" fill="${c}" stroke="${c}" stroke-width="10" stroke-linejoin="round"/>`).join('')}</g>`;
  $('track').innerHTML = P.svg(w, 64, `<g style="filter:drop-shadow(0 2px 1px rgba(59,42,30,.26))">${back(P.THICK, 5)}</g>${back(P.WHITE, 0)}${P.piece(strip, '#fff3cf')}<g id="fill"></g>${P.piece(shape[1][0], '#8fcbd0')}${P.pen(`M${w - 33} 31q5 -4 10 0M${w - 22} 39q5 -4 10 0`, 2.4, '#fff')}<g id="dots"></g><g id="me" style="transform:none"></g>`);
  P.reseed(95);
  $('me').innerHTML = `<g transform="translate(-17 15)">${[[P.THICK, 3], [P.WHITE, 0]].map(([c, y]) => `<circle cx="17" cy="${17 + y}" r="17" fill="${c}"/>`).join('')}${P.piece(P.cut(17, 17, 13.5, 13, 13, .03), S.DUCK)}${P.piece(P.pts([[9, 19], [17, 15], [25, 19], [22, 24], [17, 26], [12, 24]]), S.ORANGE)}<circle cx="11.500" cy="13" r="2" fill="${P.INK}"/><circle cx="22.500" cy="13" r="2" fill="${P.INK}"/></g>`;
}
function progress() {
  const w = trackW(), N = road.song.length, span = w - 58, x = s => 8 + span * s / N; P.reseed(97);
  $('me').style.transform = `translate(${x(G.n)}px,0)`;
  $('fill').innerHTML = G.n ? P.piece(P.card(3, 27, Math.max(6, x(G.n) - 3), 14, 2), '#f9c56a') : '';
  $('dots').innerHTML = G.ducks.filter(d => !d.join).map(d => P.piece(P.cut(x(d.s + 1), 34, 5, 5, 9, .05), S.ORANGE)).join('');
  $('track').setAttribute('aria-valuenow', Math.round(G.n / N * 100));
}
function drawUI() {
  U = app.clientWidth;
  P.reseed(21);
  sticker('home', 62, 70, [[P.pts([[9, 20], [53, 19], [54, 50], [8, 50]]), '#fbe3cf'], [P.pts([[1, 23], [30, 0], [61, 21], [58, 25], [4, 27]]), P.TEAL], [P.card(0, 46, 62, 24), P.WHITE, true]],
    { marks: P.pen('M40 36.500H23M29 30.500l-6 6 6 6', 3.4), label: label('마을로', 48) });
  drawMap(); footButton('left', '왼발', false); footButton('right', '오른발', true);
  const w = Math.min(168, (U - 58) / 2); P.reseed(71); wide('again', '한 번 더', w, false); wide('next', '다음 길', w, true);
  drawTrack(); progress();
}
// 제목은 두 줄이라 줄마다 따로 만든다
function drawTitle() {
  const t = document.querySelector('#title'); t.innerHTML = '<h1 aria-label="꽥꽥이 산책"></h1>'; const h = t.firstChild;
  for (const l of [[['꽥', P.RED, -5, 1], ['꽥', P.RED, 4, -1], ['이', P.RED, -3, 1]], [['산', P.TEAL, 3, 0], ['책', P.TEAL, -4, 1]]]) { const d = document.createElement('span'); d.className = 'logo'; d.style.display = 'table'; d.style.margin = '0 auto'; d.innerHTML = P.logo(l); h.append(d); }
  $('endtitle').firstElementChild.innerHTML = P.logo([['연', P.TEAL, -4, 1], ['못', P.TEAL, 3, -1], [' '], ['도', P.RED, -3, 1], ['착', P.RED, 4, -1]]);
}

// ---------- 알림 종이 / 길 고르기
let askFrom = null;
function openSheet(title, text, nodes) {
  $('askt').textContent = title; $('askp').textContent = text || ''; $('askb').replaceChildren(...nodes); askFrom = document.activeElement; $('ask').hidden = false;
  const w = $('sheet').clientWidth, h = $('askin').offsetHeight, pts = () => (P.reseed(5), P.card(0, 0, w, h, 4)), one = c => `<polygon points="${pts()}" fill="${c}"/>`;
  $('askbg').innerHTML = P.svg(w, h, `<g transform="translate(0 7)">${one(P.THICK)}</g>${one(P.CREAM)}<polygon points="${pts()}" fill="url(#grain)"/>`);
  nodes[0].focus({ preventScroll: true });
}
function closeSheet() { $('ask').hidden = true; if (askFrom && askFrom.isConnected) askFrom.focus({ preventScroll: true }); }
function button(cls, f) { const b = document.createElement('button'); b.className = 'stk ' + cls; b.onclick = f; return b; }
function fail(msg) { const b = button('ok', () => location.reload()); wide(b, '다시 열기', 150, true); openSheet('사진이 안 떠요', msg, [b]); }
function pickRoad() {
  const w = Math.min(292, U - 76);
  const shut = button('ok', closeSheet); P.reseed(140); wide(shut, '닫기', 118, false);
  openSheet('어느 길로 갈까?', '', [...ROADS.map((r, i) => {
    P.reseed(120 + i); const b = button('road', () => { closeSheet(); reset(i); });
    sticker(b, w, 96, [[P.card(0, 0, w, 96, 3), [P.BUTTER, '#ffd9a0', '#ffc9ab'][i]]], { marks: P.piece(P.card(7, 7, 98, 82, 3), '#fffbf0', true), label: `<span class="name">${r.name}</span><span class="sub">${saved.done[i] ? '사진 모았어요' : '아기 오리 ' + NUM[r.ducks.length]}</span>` });
    const im = new Image(); im.src = `img/${r.photo}.webp`; im.alt = ''; im.className = saved.done[i] ? '' : 'no'; b.querySelector('.face').append(im);
    b.setAttribute('aria-label', r.name + (saved.done[i] ? ', 사진 모았어요' : '')); return b;
  }), shut]);
}

// ---------- 손
for (const [id, s] of [['left', 0], ['right', 1]]) {
  $(id).addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); press(s); });
  $(id).addEventListener('click', e => { if (e.detail === 0) press(s); });   // 키보드·화면 읽기 프로그램
}
addEventListener('keydown', e => { if (e.repeat) return; if (e.key === 'ArrowLeft') press(0); else if (e.key === 'ArrowRight') press(1); else if (e.key === 'Escape' && $('askb').querySelector('.road')) closeSheet(); });
// 리하나 아기 오리를 만지면 꽥
cv.addEventListener('pointerdown', e => {
  const x = e.clientX, y = e.clientY; if (G.eat) return munch();
  const d = G.ducks.filter(d => d.at).map(d => [Math.hypot(d.at[0] - x, d.at[1] - y), d]).sort((a, b) => a[0] - b[0])[0];
  if (d && d[0] < 42) { d[1].hop = now; sfx.quack(1.75 + d[1].i * .08); say('꽥', d[1].at[0], d[1].at[1] - 46, '#e07a10', 26, .6); return; }
  if (Math.abs(x - CX) < tall * .3 && y > headY() && y < footY + 10) {
    G.squash = now; if (G.end) { G.end.hop = now; sfx.splash(); burst(CX, footY - 14, ['#a5d8dd', '#c5e8e8', '#ffffff'], 16, 190, 7); } else { sfx.quack(1.25); say('꽥꽥!', CX + U * .26, headY() + 10, P.RED, 34, .8); }
  }
});
for (const id of ['home', 'map', 'again', 'next']) $(id).addEventListener('pointerdown', () => sfx.button());
$('ask').addEventListener('pointerdown', e => { if (e.target.closest('button')) sfx.button(); else if (e.target === $('ask') && $('askb').querySelector('.road')) closeSheet(); });
$('home').onclick = () => location.assign(HOME);
$('map').onclick = pickRoad;
$('again').onclick = () => reset(roadNo);
$('next').onclick = () => reset((roadNo + 1) % ROADS.length);
addEventListener('contextmenu', e => e.preventDefault());

// ---------- 시작. 사진은 onload 로 기다리고, 다 오면 바로 한 장 그린다
let fit = 0;
function layout() { drawUI(); measure(); makeBack(); draw(); }
addEventListener('resize', () => { clearTimeout(fit); fit = setTimeout(layout, 80); });
(async () => {
  drawUI(); drawTitle(); measure();
  try {
    S.setGrain(await readImage('grain.png', '종이결')); reset(saved.last);
    const left = [...PICS];   // 세 장씩 나눠 받는다
    await Promise.all([0, 1, 2].map(async () => { for (let n; (n = left.shift());) pic[n] = await readImage(`img/${n}.webp`, n); }));
  } catch (e) { return fail(e.message); }
  draw(); requestAnimationFrame(loop);
  if (document.fonts && document.fonts.load) document.fonts.load('700 40px Gaegu', '뒤뚱꽥!바삭냠개굴왼발, 오른번갈아눌러요이엔뻥튀기다톡먹어리하나둘셋넷섯랑첨벙길로까사진모았').catch(() => {});
})();
