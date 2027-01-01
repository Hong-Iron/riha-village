/* 복복복: 머리를 살살 쓰다듬어 리하 기분을 채운다. 사진이 눌리는 계산은 pet.js, 색종이는 paper.js, 소리는 sfx.js. */
'use strict';
const HOME = '../';   // 리하 마을 허브
const $ = id => document.getElementById(id), P = window.Paper, app = $('app');
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)');

// ---------- 놀이 규칙. 길이는 모두 리하 머리 크기(정수리~턱)가 1
const PICS = ['look', 'calm', 'smile', 'laugh', 'oops'];
const STEPS = [
  { pic: 'look', tool: 'hand', max: 2.3, sec: 6, hint: '머리를 살살' },
  { pic: 'calm', tool: 'claw', max: 2.1, sec: 1.5, hint: '간질간질한 데를 복복' },   // sec = 한 군데를 긁는 시간
  { pic: 'smile', tool: 'hand', max: 1.6, sec: 7, hint: '이번엔 더 살살' }
];
const SPOTS = [[-.2, .17], [.17, .13], [-.23, .4], [.24, .39], [0, .06], [.02, .33]];   // 간지러운 자리 (정수리, 옆머리, 앞머리)
const COLORS = [P.RED, P.TEAL, '#f58a1f'];
const inHair = (x, y) => Math.abs(x) < .46 && y > -.14 && y < .58;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const S = { mode: 'ready', step: 0, fill: [0, 0, 0], spots: [], count: 0, oops: 0, fast: 0, calm: 0, startled: false, walked: 0, idle: 0, wait: 0 };
const hand = { x: .1, y: .1, px: .1, py: .1, down: false, id: null, v: 0, vx: 0, vy: 0, lift: 1, t: 0 };
let pet = null, view = null, sfx = new Sfx();

// ---------- 알림 종이
function ticket(text, main, w) {
  const b = document.createElement('button'); b.className = 'stk'; b.style.cssText = `width:${w}px;height:50px`;
  b.innerHTML = P.sticker(w, 50, [[P.card(0, 0, w, 50), main ? P.RED : P.WHITE, true]], { label: `<span class="name" style="color:${main ? '#fff' : P.INK}">${text}</span>` });
  return b;
}
function fail(msg) {
  $('askt').textContent = '사진이 안 떠요'; $('askp').textContent = msg;
  const b = ticket('다시 열기', true, 150); b.onclick = () => location.reload(); $('askb').replaceChildren(b); $('ask').hidden = false; drawAsk();
}
function drawAsk() {
  const w = $('sheet').clientWidth, h = $('askin').offsetHeight, pts = () => { P.reseed(5); return P.card(0, 0, w, h, 4); }, shape = c => `<polygon points="${pts()}" fill="${c}"/>`;
  $('askbg').innerHTML = P.svg(w, h, `<g transform="translate(0 7)">${shape(P.THICK)}</g>${shape(P.CREAM)}<polygon points="${pts()}" fill="url(#grain)"/>`);
}

// ---------- 색종이 손과 효자손. (0, 0) = 손가락이 닿는 자리
const SKIN = '#f3b48c', SLEEVE = '#8fbbe0', CUFF = '#5f93c9', STEEL = '#cfd6d4', STEEL2 = '#a7b3b2', BLUE = '#2f62b5';
function tool(shapes, lines) {
  const all = (c, w) => shapes.map(s => `<polygon points="${s[0]}" fill="${c}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>`).join('');
  return `<svg width="1" height="1"><g transform="translate(0 6)" style="filter:drop-shadow(0 2px 1px rgba(59,42,30,.26))">${all(P.THICK, 11)}</g>${all(P.WHITE, 11)}${shapes.map(s => P.piece(...s)).join('')}${lines}</svg>`;
}
const HAND = tool([
  ['64,-66 334,-114 3000,-114 3000,-52 334,-52 80,-16', SLEEVE], ['54,-60 72,-69 88,-20 70,-12', CUFF],
  ['60,-56 72,-16 56,-9 40,4 22,19 9,27 -2,26 -7,18 -1,9 11,0 16,-6 2,0 -20,6 -42,12 -62,12 -66,4 -56,-3 -40,-8 -58,-6 -76,-8 -80,-16 -72,-22 -46,-24 -64,-26 -78,-32 -78,-40 -68,-44 -40,-40 -52,-48 -52,-56 -42,-60 -14,-50 12,-52 36,-56', SKIN]
], P.pen('M-40 -8l24 -5M-46 -24l28 0M-40 -40l24 5M15 -5l12 -7', 2.4));
// 다섯 갈래 효자손: 갈고리, 은색 대, 파란 손잡이를 쥔 손
const fork = [[-27, -5], [-15, -12], [-1, -14], [13, -11], [25, -3]];
const CLAW = tool([
  ['3000,-62 248,-62 226,-52 230,-2 254,8 3000,8', SLEEVE], ['218,-54 236,-60 242,2 224,6', CUFF],
  ...fork.map(([y, x]) => [P.pts([[x + 2, y - 3], [x + 18, y - 5], [x + 46, y * .5 - 6], [x + 50, y * .5 + 5], [x + 17, y + 5], [x + 4, y + 9], [x - 2, y + 5]]), STEEL]),
  ['34,-16 48,-19 62,-9 64,8 50,18 34,15', STEEL2], ['58,-5 108,-7 108,5 58,6', STEEL], ['104,-11 232,-17 233,11 104,10', BLUE],
  ['178,-22 192,-28 216,-29 228,-22 228,14 214,21 192,20 179,13 174,4 175,-12', SKIN]
], P.pen('M176 -11h22M174 0h24M178 10h20', 2.4) + fork.map(([y, x]) => P.pen(`M${x + 19} ${y - 3}v6`, 1.8)).join(''));
const petal = c => `<svg width="1" height="1">${(P.reseed(3), [0, 1, 2, 3, 4].map(i => { const a = i * 1.2566; return [P.cut(9 * Math.cos(a), 9 * Math.sin(a), 8, 8, 9, .05), c]; })).map((s, i, all) => (i ? '' : all.map(q => `<polygon points="${q[0]}" fill="#fff" stroke="#fff" stroke-width="7" stroke-linejoin="round"/>`).join('')) + P.piece(...s)).join('')}${P.piece(P.cut(0, 0, 5, 5, 8), P.BUTTER)}</svg>`;

// ---------- 화면 그리기
const logo = (word, colors) => P.logo([...word].map((c, i) => c === ' ' ? [' '] : [c, colors[i % colors.length], [-5, 4, -3, 4][i % 4], [1, -1, 1, 0][i % 4]]));
const put = (id, W, H, shapes, o) => { $(id).style.width = W + 'px'; $(id).style.height = H + 'px'; $(id).innerHTML = P.sticker(W, H, shapes, o); };
function layout() {
  const w = app.clientWidth, h = app.clientHeight; if (!w || !h) return;
  const ground = h - 128 - (parseFloat(getComputedStyle($('mood')).bottom) - 18), top = 128;
  const H = Math.min((ground - top) / 1.33, w * 1.0, 470);
  view = { w, h, ground, H, x: w / 2, y: ground - 1.33 * H };
  const sc = P.scene(w, h, ground); $('back').innerHTML = P.svg(w, h, sc.back); $('front').innerHTML = P.svg(w, h, sc.front);
  P.reseed(21);
  put('home', 62, 70, [[P.pts([[9, 20], [53, 19], [54, 50], [8, 50]]), '#fbe3cf'], [P.pts([[1, 23], [30, 0], [61, 21], [58, 25], [4, 27]]), P.TEAL], [P.card(0, 46, 62, 24), P.WHITE, true]],
    { marks: P.pen('M40 36.500H23M29 30.500l-6 6 6 6', 3.4), label: '<span class="name" style="top:48px">마을로</span>' });
  drawMute(); drawMood(); drawEnd();
  if (pet) pet.place(w, h, view.x, view.y, H);
  drawSpots(); drawHand();
}
function drawMute() {
  P.reseed(41); const on = !sfx.off;
  put('mute', 62, 70, [[P.pts([[8, 15], [22, 14], [37, 1], [39, 46], [22, 34], [7, 33]]), on ? P.RED : '#c9b894'], [P.card(0, 46, 62, 24), P.WHITE, true]],
    { marks: on ? P.pen('M46 15c5 5 5 13 0 18M52 9c9 9 9 21 0 30', 3.4) : P.pen('M46 17l11 13M57 17l-11 13', 3.4), label: '<span class="name" style="top:48px">소리</span>' });
  $('mute').setAttribute('aria-label', '소리'); $('mute').setAttribute('aria-pressed', on);
}
function drawMood() {
  P.reseed(51); const c = P.card(0, 0, 236, 76, 3), edge = (f, y) => `<polygon transform="translate(0 ${y})" points="${c}" fill="${f}" stroke="${f}" stroke-width="10" stroke-linejoin="round"/>`;
  $('mood').innerHTML = P.svg(236, 76, `<g style="filter:drop-shadow(0 2px 1px rgba(59,42,30,.26))">${edge(P.THICK, 6)}</g>${edge(P.WHITE, 0)}${P.piece(c, P.CREAM, true)}`)
    + '<div class="row" aria-hidden="true">' + COLORS.map((k, i) => `<span style="rotate:${[-5, 3, -3][i]}deg">복<b style="color:${k}">복</b><b>복</b></span>`).join('') + '</div>';
  fillMood();
}
function fillMood() {
  [...$('mood').querySelectorAll('.row > span')].forEach((s, i) => {
    const f = S.fill[i], clip = `inset(${(f ? 88 - 72 * f : 100).toFixed(1)}% -10px 0 -10px)`;   // 글자는 칸의 16~88% 높이에 있다
    for (const b of s.querySelectorAll('b')) b.style.clipPath = clip;
    s.classList.toggle('now', S.mode === 'play' && i === S.step); s.classList.toggle('full', f >= 1);
  });
  $('mood').setAttribute('aria-valuenow', Math.round((S.fill[0] + S.fill[1] + S.fill[2]) / 3 * 100));
}
function drawSpots() {
  $('spots').replaceChildren();
  if (S.mode !== 'play' || S.step !== 1 || S.startled || !view) return;
  const s = S.spots[0]; if (!s) return;
  const [x, y] = [view.x + s.x * view.H, view.y + s.y * view.H], r = .145 * view.H, d = document.createElement('div');
  d.className = 'spot'; d.style.cssText = `left:${x}px;top:${y}px`;
  const ticks = Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, p = [[r, -.07], [r + 13, -.1], [r + 13, .1], [r, .07]].map(([q, o]) => (q * Math.cos(a + o)).toFixed(1) + ',' + (q * Math.sin(a + o)).toFixed(1)).join(' '); return p; });
  d.innerHTML = `<div class="ring"><svg width="1" height="1">${ticks.map(p => `<polygon points="${p}" fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round"/>`).join('')}${ticks.map((p, i) => P.piece(p, i % 2 ? '#f58a1f' : P.RED)).join('')}</svg></div>`;
  $('spots').append(d);
}
function drawHand() {
  if (!view) return;
  const kind = STEPS[S.step].tool, el = $('hand'); if (el.dataset.kind !== kind) { el.dataset.kind = kind; el.innerHTML = kind === 'hand' ? HAND : CLAW; }
  const k = view.H / 350, l = hand.lift, x = view.x + hand.x * view.H + 16 * l, y = view.y + hand.y * view.H - 22 * l;
  el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${k.toFixed(3)}) rotate(${kind === 'claw' ? -24 : 0}deg)`;
  el.style.visibility = S.mode === 'done' ? 'hidden' : '';
}
/** 쓰담이 통할 때마다 손 옆에서 떠오르는 글자 */
function pop(html, x, y, { dx = 0, up = 70, ms = 1000, rot = 0, size = 1 } = {}) {
  if ($('fx').childElementCount > 40) return;
  const d = document.createElement('div'); d.className = 'pop'; d.innerHTML = html; $('fx').append(d);
  const at = (a, b, r, s) => `translate(${x + a}px, ${y + b}px) translate(-50%, -50%) rotate(${r}deg) scale(${s})`, still = calmMotion.matches;
  d.animate([{ transform: at(0, 0, rot, still ? size : .4), opacity: still ? 0 : 1 }, { transform: at(still ? 0 : dx * .5, still ? 0 : -up * .5, rot, size), opacity: 1, offset: .3 }, { transform: at(still ? 0 : dx, still ? 0 : -up, rot * 1.5, size), opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' });
  setTimeout(() => d.remove(), ms);
}
const word = (t, c) => `<span class="logo">${P.logo([[t, c, 0, 0]])}</span>`;
function flowers(x, y, n, far) { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random(), q = far * (.6 + .5 * Math.random()); pop(petal(['#f7a48c', '#fff3cf', '#f9c56a', '#a9cfc4'][i % 4]), x, y, { dx: Math.cos(a) * q, up: -Math.sin(a) * q * .8 + 20, ms: 900 + 500 * Math.random(), rot: 50, size: .8 + .5 * Math.random() }); } }

// 도장: [윗줄, 아랫줄, 잉크, 그림]
const STAMPS = [
  ['솜털처럼', '섬세해요!', P.RED, '<path d="M0 0C1 7 0 12 -3 18" /><path d="M0 0L-11.2 15.4M0 0L-12.7 6.0M0 0L-19.0 -1.2M0 0L-11.8 -7.5M0 0L-9.2 -16.6M0 0L-0.0 -14.0M0 0L9.2 -16.6M0 0L11.8 -7.5M0 0L19.0 -1.2M0 0L12.7 6.0M0 0L11.2 15.4" stroke-width="1.6"/><g fill="' + P.RED + '" stroke="none"><circle cx="-11.2" cy="15.4" r="2.1"/><circle cx="-12.7" cy="6.0" r="2.1"/><circle cx="-19.0" cy="-1.2" r="2.1"/><circle cx="-11.8" cy="-7.5" r="2.1"/><circle cx="-9.2" cy="-16.6" r="2.1"/><circle cx="-0.0" cy="-14.0" r="2.1"/><circle cx="9.2" cy="-16.6" r="2.1"/><circle cx="11.8" cy="-7.5" r="2.1"/><circle cx="19.0" cy="-1.2" r="2.1"/><circle cx="12.7" cy="6.0" r="2.1"/><circle cx="11.2" cy="15.4" r="2.1"/><circle r="3.6"/></g>'],
  ['구름처럼', '부드러워요!', P.TEAL, '<path d="M-17 11C-27 11 -27 -3 -17 -3C-17 -14 -3 -17 2 -8C10 -14 20 -7 17 0C26 1 25 11 17 11Z"/>'],
  ['바람처럼', '시원해요!', '#c96a12', '<path d="M-22 -4H6C15 -4 15 -16 7 -16C2 -16 1 -11 4 -9M-16 4H16C26 4 25 16 17 16C12 16 11 11 14 9M-22 12H2"/>']
];
function drawEnd() {
  const W = Math.min(150, (app.clientWidth - 42) / 2);
  P.reseed(71);
  put('leave', W, 54, [[P.card(0, 0, W, 54), P.WHITE, true]], { label: '<span class="name">마을로</span>' });
  put('again', W, 54, [[P.card(0, 0, W, 54), P.RED, true]], { label: '<span class="name" style="color:#fff">한 번 더</span>' });
  if (!view) return;
  // 놀란 횟수에 따라 다른 도장. 모두 칭찬이다
  const [a, b, ink, icon] = STAMPS[S.oops === 0 ? 0 : S.oops < 3 ? 1 : 2];
  P.reseed(81); const edge = P.cut(66, 66, 64, 64, 22, .012), ring = (r, w) => `<circle cx="66" cy="66" r="${r}" fill="none" stroke="${ink}" stroke-width="${w}"/>`;
  $('badge').innerHTML = P.sticker(132, 132, [[edge, P.CREAM, true]],
    { marks: ring(57, 4) + ring(51, 1.6) + `<g transform="translate(66 38)" fill="none" stroke="${ink}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${icon}</g>`,
      label: `<span class="ink" style="color:${ink}">${a}<br>${b}</span>${P.svg(132, 132, `<polygon points="${edge}" fill="url(#grain)"/>`)}` });
  $('badge').style.left = Math.max(8, view.w / 2 - view.H * .5 - 24) + 'px'; $('badge').style.top = view.ground - 106 + 'px';
}

// ---------- 흐름
const hint = t => { if ($('hint').textContent !== t) $('hint').textContent = t; };
function title(t, colors) { const h = document.querySelector('#title h1'); h.setAttribute('aria-label', t); h.innerHTML = logo(t, colors); }
function face(name, hop) {
  pet.show(name); const b = $('body');
  if (hop) { b.classList.remove('hop'); void b.offsetWidth; b.classList.add('hop'); }
}
function reset() {
  Object.assign(S, { mode: 'ready', step: 0, fill: [0, 0, 0], spots: [], count: 0, oops: 0, fast: 0, calm: 0, startled: false, walked: 0, idle: 0, wait: 0 });
  Object.assign(hand, { down: false, id: null, v: 0, vx: 0, vy: 0, lift: 1, t: 0 });
  app.dataset.mode = 'ready'; $('badge').hidden = $('acts').hidden = true; $('mood').hidden = false;
  title('복복복', COLORS); hint('머리를 살살 쓰다듬어요'); face('look'); fillMood(); drawSpots(); drawHand();
}
function start() { if (S.mode !== 'ready') return; S.mode = app.dataset.mode = 'play'; hint(STEPS[0].hint); fillMood(); }
function nextStep() {
  const [x, y] = [view.x, view.y + .2 * view.H];
  flowers(x, y, 12, .5 * view.H);
  if (S.step === 2) return finish();
  sfx.play('clear'); S.step++; S.fast = S.walked = 0; S.wait = .7;
  if (S.step === 1) { const a = SPOTS.slice().sort(() => Math.random() - .5); S.spots = a.slice(0, 4).map(([x, y]) => ({ x, y, got: 0 })); }
  face(STEPS[S.step].pic, true); hint(STEPS[S.step].hint); fillMood(); drawSpots(); drawHand();
}
function finish() {
  S.mode = app.dataset.mode = 'done'; hand.down = false; sfx.play('done'); face('laugh', true); fillMood(); drawSpots(); drawHand();
  title('기분 최고', [P.RED, P.TEAL, '', '#f58a1f', P.RED]); hint(`리하 머리를 ${S.count}번 복복`);
  const ring = n => { if (S.mode !== 'done') return; flowers(view.x, view.y + .3 * view.H, 14, .62 * view.H); if (n) setTimeout(ring, 500, n - 1); }; setTimeout(ring, 350, 2);
  // 세 글자가 다 찬 것을 잠깐 보여 준 뒤 버튼으로 바꾼다
  setTimeout(() => { if (S.mode !== 'done') return; drawEnd(); $('mood').hidden = true; $('badge').hidden = $('acts').hidden = false; setTimeout(() => sfx.play('bok'), 130); }, 1300);
}
function startle() {
  S.startled = true; S.oops++; S.calm = 0; S.fast = 0; sfx.play('whoosh'); face('oops', true); hint('앗, 살살 해 줘요'); drawSpots();
  const [x, y] = pet.toPage(hand.x, hand.y); pop(word('휙', P.INK), x - 50, y - 46, { dx: -50, up: 50, rot: -12, ms: 900 });
}
function settle() { S.startled = false; face(STEPS[S.step].pic, true); hint(STEPS[S.step].hint); drawSpots(); }

/** dt 초만큼 놀이를 진행한다. real = 지난 그림부터 실제로 흐른 시간 (느린 폰에서 손이 더 빠르게 재어지지 않게 따로 쓴다) */
function tick(dt, real = dt) {
  const st = STEPS[S.step], now = performance.now(), demo = !hand.down && (S.mode === 'ready' || S.idle > 4) && S.mode !== 'done';
  hand.t += dt; S.wait = Math.max(0, S.wait - dt);
  if (!hand.down) S.idle += dt; else S.idle = 0;
  const ox = hand.x, oy = hand.y;
  if (demo) {   // 이렇게 하는 거예요: 손이 혼자 천천히 쓰다듬는다
    const s = S.step === 1 && S.spots[0], a = Math.sin(hand.t * (s ? 5 : 1.9)), tx = s ? s.x + a * .05 : .02 + a * .21, ty = s ? s.y : .13 + a * a * .05, k = 1 - Math.exp(-dt * 7);
    if (!calmMotion.matches) { hand.x += (tx - hand.x) * k; hand.y += (ty - hand.y) * k; }
  } else if (hand.down) { const k = 1 - Math.exp(-dt * 28); hand.x += (hand.px - hand.x) * k; hand.y += (hand.py - hand.y) * k; }
  const k = 1 - Math.exp(-dt * 11), q = real > 0 ? 1 / real : 0, sx = (hand.x - ox) * q, sy = (hand.y - oy) * q;
  hand.vx += (sx - hand.vx) * k; hand.vy += (sy - hand.vy) * k; hand.v += (Math.hypot(sx, sy) - hand.v) * k;
  const touching = (hand.down || demo) && S.mode !== 'done', over = inHair(hand.x, hand.y);
  hand.lift += ((touching ? 0 : 1) - hand.lift) * (1 - Math.exp(-dt * 14));
  const near = touching && hand.x > -.55 && hand.x < .55 && hand.y > -.2 && hand.y < 1.05;
  Object.assign(pet.hand, { x: hand.x, y: hand.y - (st.tool === 'hand' ? .05 : 0), r: st.tool === 'hand' ? .3 : .16, on: near ? 1 - hand.lift : 0, dx: hand.vx, dy: hand.vy });

  if (S.mode === 'play' && hand.down && !S.wait) {
    const v = hand.v, fast = v > st.max;
    if (over && v > .1) sfx.rub(st.tool === 'hand' ? 'stroke' : 'scratch', Math.min(1, v / 3));
    if (S.startled) { /* 아래에서 */ }
    else if (!over) hint('머리 위를 쓰다듬어요');
    else {
      S.fast = fast ? S.fast + dt : Math.max(0, S.fast - 2 * dt);
      const spot = S.step === 1 ? S.spots[0] : null, on = !spot || Math.hypot(hand.x - spot.x, hand.y - spot.y) < .2;
      // 너무 느리지도 빠르지도 않게, 살살일수록 많이 찬다
      const good = smooth(.06, .28, v) * (1 - .9 * smooth(st.max * .5, st.max, v)) * (fast ? 0 : 1);
      if (S.fast > .22) startle();
      else if (good > .05 && on) {
        hint(st.hint);
        S.walked += v * dt;
        if (S.walked > (st.tool === 'hand' ? .5 : .34)) {
          S.walked = 0; S.count++; const [x, y] = pet.toPage(hand.x, hand.y), side = S.count % 2 ? 1 : -1;
          pop(word('복', COLORS[S.count % 3]), x + side * 46, y - 52, { dx: side * 26, up: 74, rot: side * 10 });
          sfx.play('bok', { force: .7, pitch: 1 + .25 * S.fill[S.step] });
        }
        if (spot) {
          spot.got += dt * good / st.sec; S.fill[1] = (4 - S.spots.length + Math.min(1, spot.got)) / 4;
          if (spot.got >= 1) { S.spots.shift(); const [x, y] = pet.toPage(spot.x, spot.y); flowers(x, y, 6, .25 * view.H); sfx.play('spot'); drawSpots(); }
        } else S.fill[S.step] = Math.min(1, S.fill[S.step] + dt * good / st.sec);
        fillMood();
        if (S.fill[S.step] >= 1 - 1e-6) { S.fill[S.step] = 1; fillMood(); nextStep(); }
      } else if (spot && !on) hint('동그라미를 복복');
    }
  }
  if (S.startled) { S.calm = hand.v < st.max * .7 ? S.calm + dt : 0; if (S.calm > .8) settle(); }
  const lean = calmMotion.matches || !near || S.mode === 'done' ? 0 : hand.x * -3;   // 손 쪽으로 살짝 기댄다
  S.lean = (S.lean || 0) + (lean - (S.lean || 0)) * (1 - Math.exp(-dt * 5)); $('body').style.rotate = (-S.lean).toFixed(2) + 'deg';
  pet.step(dt); pet.draw(); drawHand();
}

// ---------- 손가락
const pad = $('touch');
const aim = e => { const b = app.getBoundingClientRect(); [hand.px, hand.py] = pet.toHead(e.clientX - b.left, e.clientY - b.top); };
pad.addEventListener('pointerdown', e => {
  if (!pet || !view || S.mode === 'done' || hand.down || e.button > 0) return;
  e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch (_) { /* 이미 떨어진 손가락 */ }
  aim(e); Object.assign(hand, { id: e.pointerId, down: true, x: hand.px, y: hand.py, v: 0, vx: 0, vy: 0 }); start();
});
pad.addEventListener('pointermove', e => { if (hand.down && e.pointerId === hand.id) aim(e); });
const up = e => { if (e.pointerId === hand.id) { hand.down = false; hand.id = null; S.fast = 0; if (S.mode === 'play' && !S.startled) hint(STEPS[S.step].hint); } };
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, up);
pad.addEventListener('contextmenu', e => e.preventDefault());

$('home').onclick = $('leave').onclick = () => location.assign(HOME);
$('again').onclick = reset;
$('mute').onclick = () => { sfx.mute(!sfx.off); drawMute(); };
sfx.buttons(document);

// ---------- 시작
title('복복복', COLORS); layout();
new ResizeObserver(() => { layout(); if (!$('ask').hidden) drawAsk(); }).observe(app);
const readImage = (name, more = 2) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => more ? setTimeout(() => readImage(name, more - 1).then(ok, no), 400) : no(new Error('사진을 읽지 못했어요: ' + name)); i.src = `img/${name}.webp` + (more < 2 ? '?' + more : ''); });
(async () => {
  try {
    pet = new Pet($('stage'));
    await Promise.all(PICS.map(async n => pet.add(n, await readImage(n))));
  } catch (e) { pet = null; return fail(location.protocol === 'file:' ? '파일을 바로 열면 사진을 못 읽어요.\n주소로 다시 열어 주세요.' : e.message); }
  layout(); reset(); try { sessionStorage.removeItem('riha-bok-retry'); } catch (_) { /* 저장을 막아 둔 브라우저 */ }
  let last = performance.now();
  requestAnimationFrame(function frame(now) { const real = Math.max(0, (now - last) / 1000); last = now; tick(Math.min(.05, real), real); requestAnimationFrame(frame); });
})();
