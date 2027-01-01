/* 귤 하나 더: 껍질을 까고, 귤을 떼어 리하 입에 쏙. 다 먹으면 하나 더. */
'use strict';
const HOME = '../';   // 리하 마을 허브 주소
const $ = id => document.getElementById(id), P = window.Paper, app = $('app'), frame = Riha.frame;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ORANGE = '#f58a1f', FLESH = '#ffa62e', PITH = '#fff0cf', LEAF = '#4f9a48';

// 귤 세 개. 마지막은 통째로 넣는다
const FRUITS = [{ peels: 4, segs: 5 }, { peels: 5, segs: 6 }, { peels: 5, segs: 7, whole: true }];
// 보상: 인기 게시물 '볼 안에 귤'의 실제 사진. thumb = 작은 칸에 보일 얼굴 가운데와 크기 (사진 폭 804 기준)
const PRIZES = [
  { id: 'puff1', h: 881, thumb: [310, 330, 500] }, { id: 'puff3', h: 988, thumb: [262, 420, 620] }, { id: 'puff2', h: 941, thumb: [345, 320, 460] },
  { id: 'puff5', h: 760, thumb: [392, 250, 360] }, { id: 'puff4', h: 630, thumb: [395, 250, 360] }];

const riha = new Riha($('riha')), sfx = window.sfx = new Sfx();
sfx.start(); sfx.buttons(document);
let got = []; try { got = (JSON.parse(localStorage.getItem('riha-gyul')) || []).filter(i => PRIZES[i]); } catch (_) { /* 저장을 막아 둔 브라우저 */ }
let round = 0, eaten = 0, stage = 'wait', fruit = null, R = 70, C = { x: 0, y: 0 }, prize = 0, run = 0;
let eating = Promise.resolve(), nibbling = false, held = 0, fedAt = 0;

// ---------- 자리
function room() {
  const w = app.clientWidth, h = app.clientHeight, sab = parseFloat(getComputedStyle($('play')).paddingBottom) || 0;   // 아이폰 아래쪽 막대 자리
  const tray = clamp(h * .27, 176, 236) + sab, top = $('top').offsetTop + 82;
  return { w, h, top, ground: h - tray, tray: tray - sab, resultGround: h - 176 - sab };
}
function layout() {
  const r = room(), end = app.dataset.mode === 'result', g = end ? r.resultGround - 12 : r.ground, sc = P.scene(r.w, r.h, g);
  $('back').innerHTML = P.svg(r.w, r.h, sc.back);
  R = clamp(Math.min(r.tray * .335, r.w * .2), 56, 78); C = { x: r.w / 2, y: r.ground + r.tray * .45 };
  $('front').innerHTML = P.svg(r.w, r.h, sc.front + (end ? '' : plate()));
  // 얼굴이 크게 보이도록 폭보다 조금 넓게. 아래쪽은 앞 땅에 가려진다
  const s = Math.min(r.w * 1.27 / 900, (r.ground + 26 - r.top) / 790);
  riha.place(r.w / 2 - Riha.CX * s, r.top - 12 * s, s);
  drawTop(); placeBubble();
  if (end) drawResult();
}
/** 귤을 올려 둘 접시 */
function plate() {
  P.reseed(61); const rim = P.cut(C.x, C.y + R * .34, R * 1.62, R * 1.06, 22, .014); P.reseed(62); const well = P.cut(C.x, C.y + R * .32, R * 1.34, R * .84, 20, .014);
  const edge = (c, y) => `<polygon points="${rim}" transform="translate(0 ${y})" fill="${c}" stroke="${c}" stroke-width="10" stroke-linejoin="round"/>`;
  return `<g style="filter:drop-shadow(0 2px 1px rgba(59,42,30,.26))">${edge(P.THICK, 7)}</g>${edge(P.WHITE, 0)}${P.piece(rim, '#a9cfc4')}${P.piece(well, '#c7e0d6', true)}`;
}
const put = (el, W, H, shapes, o) => { el.style.width = W + 'px'; el.style.height = H + 'px'; el.innerHTML = P.sticker(W, H, shapes, o); };
const miniGyul = (x, y, r) => P.piece(P.cut(x, y, r, r * .92, 12, .03), ORANGE) + P.piece(P.pts([[x, y - r * .78], [x + r * .3, y - r * 1.3], [x + r * 1.05, y - r * 1.25], [x + r * .7, y - r * .78]]), LEAF);
function drawTop() {
  P.reseed(21);
  put($('home'), 62, 70, [[P.pts([[9, 20], [53, 19], [54, 50], [8, 50]]), '#fbe3cf'], [P.pts([[1, 23], [30, 0], [61, 21], [58, 25], [4, 27]]), P.TEAL], [P.card(0, 46, 62, 24), P.WHITE, true]],
    { marks: P.pen('M40 36.500H23M29 30.500l-6 6 6 6', 3.4), label: '<span class="name" style="top:48px">마을로</span>' });
  drawCount();
}
function drawCount() {
  P.reseed(23);
  put($('count'), 62, 70, [[P.cut(31, 27, 24, 21.5, 15, .025), ORANGE], [P.pts([[31, 10], [37, 0], [54, 0], [47, 10]]), LEAF], [P.card(0, 46, 62, 24), P.WHITE, true]], { label: `<span class="name" style="top:48px">${eaten}개</span>` });
  $('count').setAttribute('aria-label', `먹은 귤 ${eaten}개`);
}
const hint = t => { $('hint').textContent = t; };
const title = (list) => { document.querySelector('#title h1').innerHTML = P.logo(list); };
const TITLE = [['귤', '#e9771a', -5, 1], [' '], ['하', P.RED, 3, -1], ['나', P.RED, -3, 1], [' '], ['더', P.TEAL, 5, -1]];
const DONE = [['볼', '#e9771a', -5, 1], [' '], ['빵', P.RED, 4, -1], ['빵', P.RED, -4, 1], ['!', P.TEAL, 6, 0]];

// ---------- 말풍선
let hush = 0;
function placeBubble() {
  P.reseed(31); const s = riha.s, w = app.clientWidth, x = Math.min(riha.x + 676 * s, w - 112);
  const b = P.pts([[1, 3], [50, 0], [97, 2], [98, 27], [95, 49], [44, 50], [24, 48], [3, 66], [7, 47], [0, 45]]);
  $('bubble').style.left = x + 'px'; $('bubble').style.top = riha.y + 205 * s + 'px';
  $('bubble').innerHTML = P.sticker(98, 50, [[b, P.WHITE, true]], { label: '<span class="name"></span>' });
}
function say(t, ms = 1500) { clearTimeout(hush); document.querySelector('#bubble .name').textContent = t; $('bubble').classList.add('on'); if (ms) hush = setTimeout(quiet, ms); }
function quiet() { clearTimeout(hush); $('bubble').classList.remove('on'); }

// ---------- 표정: 실제 사진끼리만 바꾼다
function feel() {
  const now = performance.now();
  if (stage === 'yum') return riha.show('yum');
  if (nibbling) return riha.show('shut');
  if (held) return riha.show('open');
  if (now < riha.chewing) return riha.show(Math.floor((riha.chewing - now) / 210) % 3 === 2 ? 'shut' : 'chew');
  riha.show(now < begging ? 'open' : 'shut');
}
let resized = false, begging = 0, lastTouch = performance.now();
function beg(text, ms = 1200) { begging = performance.now() + ms; say(text, ms + 300); }
setInterval(() => {
  if (!riha.pic) return; feel();
  if (app.dataset.mode !== 'play' || held || nibbling || document.hidden) return;
  const now = performance.now(); if (now - Math.max(lastTouch, riha.chewing, fedAt) < 3800) return;
  lastTouch = now;
  if (stage === 'feed') { beg('아~'); nudge(fruit.segs); } else if (stage === 'peel') { beg('귤!'); nudge(fruit.peels); }
}, 90);
/** 무엇을 만지면 되는지 한 조각이 살짝 움찔해서 알려 준다 */
function nudge(list) {
  const b = list.filter(b => b && !b.gone && !b.busy).sort((a, b) => a.y - b.y)[0]; if (!b) return;
  const a = -b.rot * Math.PI / 180, dx = b.kind === 'peel' ? b.dir.x * 12 : 0, dy = b.kind === 'peel' ? b.dir.y * 12 : -14;
  for (const e of [b.el, b.un]) { e.style.setProperty('--nx', dx * Math.cos(a) - dy * Math.sin(a) + 'px'); e.style.setProperty('--ny', dx * Math.sin(a) + dy * Math.cos(a) + 'px'); e.classList.remove('nudge'); void e.offsetWidth; e.classList.add('nudge'); }
}

// ---------- 조각: el = 색종이, un = 그 아래 흰 테두리와 두께
function bit(kind, poly, art, { border = 4, label } = {}) {
  const mk = (html, c) => { const e = document.createElement('div'); e.className = 'bit ' + c; e.innerHTML = `<svg width="1" height="1" aria-hidden="true">${html}</svg>`; return e; };
  const edge = (c, y) => `<polygon points="${poly}" transform="translate(0 ${y})" fill="${c}" stroke="${c}" stroke-width="${border * 2}" stroke-linejoin="round"/>`;
  const b = { kind, x: 0, y: 0, rot: 0, k: 1, un: mk(`<g style="filter:drop-shadow(0 2px 1px rgba(59,42,30,.28))">${edge(P.THICK, 4)}</g>${edge(P.WHITE, 0)}`, 'un'), el: mk(art, label ? 'grab' : '') };
  if (label) { b.el.tabIndex = 0; b.el.setAttribute('role', 'button'); b.el.setAttribute('aria-label', label); }
  return b;
}
function set(b) { b.un.style.transform = b.el.style.transform = `translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px) rotate(${b.rot.toFixed(1)}deg) scale(${b.k.toFixed(3)})`; }
function level(b, z) { b.un.style.zIndex = z; b.el.style.zIndex = z + 1; }
function drop(b) { b.gone = true; b.el.remove(); b.un.remove(); }
const OUT = t => 1 - (1 - t) ** 3, BACK = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2, LIN = t => t;
/** 조각을 옮긴다. arc = 포물선 높이. 도중에 다시 잡히면 멈춘다 */
function fly(b, to, ms, { ease = OUT, arc = 0 } = {}) {
  const from = { x: b.x, y: b.y, rot: b.rot, k: b.k }, id = b.move = (b.move || 0) + 1, t0 = performance.now();
  return new Promise(ok => { const step = now => {
    if (b.move !== id || b.gone) return ok(false);
    const t = clamp((now - t0) / ms, 0, 1), e = ease(t);
    for (const p in to) b[p] = from[p] + (to[p] - from[p]) * e;
    if (arc) b.y -= arc * 4 * t * (1 - t);
    set(b); t < 1 ? frame(step) : ok(true);
  }; frame(step); });
}

// ---------- 귤 만들기
const polar = (r, a) => [r * Math.sin(a), r * Math.cos(a)];   // a = 아래쪽에서 잰 각도
const scaled = (pts, k, cx, cy) => pts.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
function segment(n) {
  const h = Math.PI / n * .95, L = R * .9, m = L * .58;
  const o = [polar(R * .1, -h * .8), polar(L * .5, -h * 1.03), polar(L * .84, -h), polar(L * .95, -h * .74), polar(L, -h * .3), polar(L * 1.005, h * .25), polar(L * .95, h * .74), polar(L * .84, h), polar(L * .5, h * 1.03), polar(R * .1, h * .8)].map(([x, y]) => [x, y - m]);
  const poly = P.pts(o.map(p => p.map(v => +v.toFixed(1)))), lite = P.pts(scaled(o, .74, 0, R * .07).map(p => p.map(v => +v.toFixed(1))));
  const vein = [-.42, 0, .42].map(a => `M${polar(L * .36, a * h).map((v, i) => (v - i * m).toFixed(1)).join(' ')}L${polar(L * .7, a * h * 1.25).map((v, i) => (v - i * m).toFixed(1)).join(' ')}`).join('');
  return { poly, m, art: P.piece(poly, FLESH) + `<polygon points="${lite}" fill="#ffbd58"/>` + P.pen(vein, 1.8, '#ffe3b3') };
}
/** state 에 남은 조각만 그린다. 화면 크기가 바뀌어도 이어서 할 수 있다 */
function build() {
  const play = $('play'), f = fruit, keep = f.state; play.replaceChildren(); nibbling = false; held = 0;
  P.reseed(71 + round * 7);
  f.segs = []; f.peels = []; f.scraps = []; f.leaf = null; f.whole = null;
  const add = (b, z) => { level(b, z); set(b); play.append(b.un, b.el); return b; };
  if (f.def.whole) {
    const sg = segment(f.def.segs), ball = P.cut(0, 0, R * .93, R * .93, 20, .012);
    let art = P.piece(ball, PITH, true); for (let i = 0; i < f.def.segs; i++) { const a = i * 360 / f.def.segs; art += `<g transform="rotate(${a}) translate(0 ${sg.m})">${sg.art}</g>`; }
    if (!keep.whole) { const b = f.whole = add(bit('whole', ball, art, { border: 5, label: '귤을 통째로 리하 입에 넣기' }), 4); b.home = { x: C.x, y: C.y, rot: 0, k: 1 }; Object.assign(b, b.home); set(b); grabSeg(b); f.segs.push(b); }
  } else {
    const sg = segment(f.def.segs);
    for (let i = 0; i < f.def.segs; i++) {
      if (keep.segs[i]) { f.segs.push(null); continue; }
      const a = i * 360 / f.def.segs, t = a * Math.PI / 180, b = add(bit('seg', sg.poly, sg.art, { label: '귤 한 쪽 리하 입에 넣기' }), 4);
      b.i = i; b.home = { x: C.x - Math.sin(t) * sg.m, y: C.y + Math.cos(t) * sg.m, rot: a, k: 1 }; Object.assign(b, b.home); set(b); b.el.style.zIndex = 6; grabSeg(b); f.segs.push(b);
    }
  }
  // 껍질: 이웃한 조각이 같은 선을 나눠 쓰므로 틈이 없다
  const n = f.def.peels, cuts = Array.from({ length: n }, (_, i) => { const a = (i + .5) * 2 * Math.PI / n; return [.3, .55, .8, 1].map((r, j) => polar(R * r, a + (j % 2 ? .035 : -.03) * (j < 3 ? 1 : 0))); });
  const arc = Array.from({ length: n * 5 }, (_, i) => polar(R * (1 + Math.sin(i * 2.4) * .014), ((i / 5) - .5) * 2 * Math.PI / n));
  if (keep.peels.some(v => !v)) { const b = add(bit('base', P.cut(0, 0, R * .99, R * .99, 20, .008), '', { border: 5 }), 7); Object.assign(b, C); b.rot = 0; set(b); b.un.style.pointerEvents = 'none'; f.base = b; b.un.style.zIndex = 2; }
  for (let i = 0; i < n; i++) {
    const A = cuts[(i + n - 1) % n], B = cuts[i], t = i * 2 * Math.PI / n, mid = polar(R * .62, t), rim = [1, 2, 3, 4].map(j => arc[i * 5 + j]);
    const o = [[0, 0], ...A, ...rim, ...[...B].reverse()].map(([x, y]) => [+(x - mid[0]).toFixed(1), +(y - mid[1]).toFixed(1)]), poly = P.pts(o);
    const dots = Array.from({ length: 5 }, (_, j) => { const [x, y] = polar(R * (.42 + .1 * j), t + ((j * 37 % 5) / 5 - .4) * 1.5 / n); return `<circle cx="${(x - mid[0]).toFixed(1)}" cy="${(y - mid[1]).toFixed(1)}" r="1.500" fill="#d96f10"/>`; }).join('');
    const cutline = P.pen(`M${[[0, 0], ...A].map(([x, y]) => (x - mid[0]).toFixed(1) + ' ' + (y - mid[1]).toFixed(1)).join('L')}`, 2.4, '#d4690f');
    const art = `<g class="out">${P.piece(poly, [ORANGE, '#f7952f', '#f18219'][i % 3 === 2 && i === n - 1 ? 1 : i % 3])}${dots}${cutline}</g><g class="in">${P.piece(poly, '#f18219')}${P.piece(P.pts(scaled(o, .82, 0, 0)), PITH, true)}</g>`;
    const b = bit('peel', poly, art, { label: '귤껍질 까기' }); b.i = i; b.dir = { x: Math.sin(t), y: Math.cos(t) }; b.home = { x: C.x + mid[0], y: C.y + mid[1], rot: 0, k: 1 };
    Object.assign(b, b.home);
    if (keep.peels[i]) { f.peels.push(null); f.scraps.push(b); Object.assign(b, scrap(b)); add(b, 1); b.el.classList.add('flip'); b.el.classList.remove('grab'); b.el.tabIndex = -1; continue; }
    add(b, 9); b.un.style.visibility = 'hidden'; grabPeel(b); f.peels.push(b);
  }
  if (!keep.peels.some(Boolean)) {
    const o = [[0, 0], [R * .1, -R * .2], [R * .42, -R * .3], [R * .58, -R * .16], [R * .3, R * .02]], b = f.leaf = add(bit('leaf', P.pts(o.map(p => p.map(v => +v.toFixed(1)))), P.piece(P.pts(o), LEAF) + P.pen(`M${R * .06} ${-R * .06}L${R * .4} ${-R * .18}`, 2, '#3c7c37') + P.piece(P.cut(0, 0, R * .1, R * .1, 7, .1), '#3c7c37'), { border: 3 }), 14);
    Object.assign(b, C); b.rot = 0; set(b); b.el.style.pointerEvents = 'none';
  }
}
/** 벗긴 껍질이 쌓이는 자리: 접시 양옆 */
function scrap(b) {
  const w = app.clientWidth, side = b.i % 2 ? 1 : -1, j = b.i >> 1, k = .6, x = side < 0 ? Math.max(30, C.x - R * 2.05) : Math.min(w - 30, C.x + R * 2.05);
  return { x: x + side * (j % 2 ? -5 : 4), y: C.y + R * (.95 - j * .5), rot: side * (38 + j * 64), k };
}

// ---------- 손
const at = e => { const r = app.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
/** start / move / end(tap) 를 조각마다 따로 받는다. 손가락 둘이 함께 해도 된다 */
function hand(b, { ok, start, move, end, tap }) {
  let id = null, a, last, moved, t0, v;
  b.el.addEventListener('pointerdown', e => {
    if (id !== null || b.gone || b.busy || !ok()) return; e.preventDefault();
    id = e.pointerId; try { b.el.setPointerCapture(id); } catch (_) { /* 시험용 이벤트 */ }
    a = last = at(e); last.t = t0 = performance.now(); moved = 0; v = { x: 0, y: 0 }; lastTouch = t0; b.move = (b.move || 0) + 1; b.el.classList.add('held'); b.el.classList.remove('nudge'); b.un.classList.remove('nudge'); start(a);
  });
  b.el.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return; const p = at(e), t = performance.now(), dt = Math.max(4, t - last.t);
    v.x += ((p.x - last.x) / dt - v.x) * .4; v.y += ((p.y - last.y) / dt - v.y) * .4; last = { ...p, t }; moved = Math.max(moved, Math.hypot(p.x - a.x, p.y - a.y)); lastTouch = t; move(p, { x: p.x - a.x, y: p.y - a.y }, v);
  });
  const up = e => {
    if (e.pointerId !== id) return; id = null; b.el.classList.remove('held');
    if (performance.now() - last.t > 90) v = { x: 0, y: 0 };
    end(v, moved < 9 && performance.now() - t0 < 400 && e.type === 'pointerup');
  };
  b.el.addEventListener('pointerup', up); b.el.addEventListener('pointercancel', up);
  b.el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !b.gone && !b.busy && ok()) { e.preventDefault(); lastTouch = performance.now(); tap(); } });
}

// ---------- 껍질 까기
function grabPeel(b) {
  const RIP = 30; let free = false, off = { x: 0, y: 0 };
  const rip = () => {
    free = true; sfx.play('peel'); b.un.style.visibility = ''; level(b, 40); fruit.state.peels[b.i] = true; fruit.peels[b.i] = null; fruit.scraps.push(b); shake();
    if (fruit.leaf) { const l = fruit.leaf; fruit.leaf = null; level(l, 45); fly(l, { x: l.x + b.dir.x * 90 + 40, y: app.clientHeight + 40, rot: 240 }, 700, { ease: LIN, arc: 90 }).then(() => drop(l)); }
  };
  const land = async () => { b.busy = true; b.el.classList.add('flip'); b.el.classList.remove('grab'); b.el.tabIndex = -1; level(b, 30); if (fruit.peels.every(p => !p)) peeled(); await fly(b, scrap(b), calm ? 1 : 380, { arc: 46 }); level(b, 1); sfx.play('button'); };
  const auto = async () => { b.busy = true; rip(); await fly(b, { x: b.x + b.dir.x * 44, y: b.y + b.dir.y * 44 - 10, rot: b.dir.x * 40 }, 130); land(); };
  hand(b, {
    ok: () => stage === 'peel', tap: auto,
    start(p) { free = false; off = { x: b.x - p.x, y: b.y - p.y }; level(b, 12); sfx.play('press', { force: .35 }); },
    move(p, d) {
      const far = Math.hypot(d.x, d.y);
      if (!free) { b.x = b.home.x + d.x * .42; b.y = b.home.y + d.y * .42; b.rot = clamp(d.x * .25, -14, 14); b.k = 1 + Math.min(.06, far * .002); if (far > RIP) rip(); }
      if (free) { b.x += (p.x + off.x - b.x) * .7; b.y += (p.y + off.y - b.y) * .7; b.k = 1; b.rot += (clamp(d.x * .5, -50, 50) - b.rot) * .3; }
      set(b);
    },
    end(v, tapped) { if (free) return land(); if (tapped) return auto(); level(b, 9); fly(b, b.home, 180, { ease: BACK }); }
  });
}
function shake() { if (calm) return; for (const s of [...fruit.peels, ...fruit.segs]) if (s && !s.busy && !s.gone) fly(s, s.home, 220, { ease: BACK }).catch(() => {}), s.y += 4; }
function peeled() {
  stage = 'feed'; lastTouch = performance.now(); if (fruit.base) drop(fruit.base); hint(fruit.def.whole ? '이번엔 통째로 쏙!' : '리하 입에 쏙!'); beg('아~', 1000);
}

// ---------- 먹이기
function grabSeg(b) {
  let off; const whole = b.kind === 'whole', lift = whole ? 0 : 20;
  const near = () => { const m = riha.mouth('open'); return Math.hypot(b.x - m.x, b.y - m.y); }, reach = () => (whole ? 74 : 50);
  const go = () => swallow(b);
  hand(b, {
    ok: () => stage === 'feed', tap() { held++; go(); },
    start(p) { held++; off = { x: b.x - p.x, y: b.y - p.y - lift }; level(b, 50); quiet(); sfx.play('release', { force: .3 }); feel(); fly(b, { k: 1.1, y: b.y - lift * .5 }, 90); },
    move(p, d, v) {
      if (b.busy) return; if (Math.hypot(d.x, d.y) > 5) b.move++;
      b.x = p.x + off.x; b.y = p.y + off.y; b.k = 1.1 - .35 * clamp(1 - near() / 190, 0, 1) * (whole ? 1.3 : 1); b.rot += (clamp(v.x * 22, -24, 24) + (b.home.rot > 180 ? 360 : 0) - b.rot) * .22; set(b);
      if (near() < reach()) go();
    },
    end(v, tapped) {
      if (b.busy) return; if (tapped) return go();
      const m = riha.mouth('open'), dx = m.x - b.x, dy = m.y - b.y, D = Math.hypot(dx, dy), sp = Math.hypot(v.x, v.y);
      // 입 쪽으로 튕기면 입까지 날아간다. 조금 빗나가도 받아먹는다
      if (D < reach() + 34 || (sp > .3 && (v.x * dx + v.y * dy) / (sp * D) > .72)) return go(clamp(D / Math.max(sp, .9), 130, 380));
      held--; feel(); sfx.play('release', { force: .5 }); fly(b, b.home, 320, { ease: BACK }).then(ok => ok && level(b, 4) | (b.el.style.zIndex = 6));
    }
  });
}
function swallow(b) {
  if (b.busy) return; b.busy = true; b.el.classList.remove('grab'); const mine = run, whole = b.kind === 'whole', f = fruit;
  if (whole) f.state.whole = true; else f.state.segs[b.i] = true;
  const last = f.segs.every(s => !s || s.busy); level(b, 50);
  // 앞의 귤을 아직 물고 있으면 입 앞에서 기다린다
  const size = riha.s * (whole ? 104 : 74) / (whole ? R * 1.86 : R * 1.02), m = riha.mouth('open'), D = Math.hypot(m.x - b.x, m.y - b.y), turn = b.rot > 180 ? 360 : 0;
  const near = fly(b, { x: m.x, y: m.y + (whole ? 46 : 30) * riha.s, rot: turn, k: Math.max(size, .3) }, clamp(D * 1.1, 120, 340), { arc: D > 120 ? 34 : 0 });
  eating = eating.then(async () => { await near; if (mine === run) await bite(b, whole, size, last, mine); });
}
/** 다문 입 사진의 입술 선 아래로만 귤을 보여 주고, 오물오물 위로 당겨 넣는다 */
async function bite(b, whole, size, last, mine) {
  const lip = riha.mouth('shut'), half = (whole ? R * .93 : R * .55) * size, box = document.createElement('div'), W = 120;
  nibbling = true; held = Math.max(0, held - 1); feel(); box.id = 'bite'; box.style.cssText = `left:${lip.x - W / 2}px;top:${lip.y}px;width:${W}px;height:${W}px`;
  b.move++; $('play').append(box); box.append(b.un, b.el); b.x = W / 2; b.rot = 0; b.k = size; b.y = half * .55; set(b);
  const i = eaten * 7 + f0(b), side = i % 2, steps = whole ? 5 : 3; sfx.play('gulp');
  if (!calm) { const el = $('riha'); el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); }
  for (let j = 1; j <= steps; j++) { await fly(b, { y: half * (.55 - 1.75 * j / steps) }, 95, { ease: OUT }); if (whole) { puff(j % 2, .14); sfx.play('chew'); } await wait(whole ? 110 : 45); if (mine !== run) return; }
  box.remove(); drop(b); nibbling = false;
  if (!whole) puff(side, .15);
  riha.chew(whole ? 1900 : 900); fedAt = performance.now(); feel(); munch(mine, whole ? 7 : 3);
  if (last) finish(mine);
}
const f0 = b => b.i || 0;
/** 귤이 들어간 쪽 볼만 조금씩 더 부풀린다 */
function puff(i, add) { riha.fill(i, Math.min(1.12, riha.cheeks[i].full + add)); }
async function munch(mine, n) { for (let i = 0; i < n && mine === run; i++) { await wait(230); if (!nibbling) sfx.play('chew', { force: .5 }); } }

// ---------- 흐름
async function serve() {
  const mine = run; resized = false; fruit = { def: FRUITS[round], state: { peels: Array(FRUITS[round].peels).fill(false), segs: Array(FRUITS[round].segs).fill(false), whole: false } };
  build(); stage = 'wait'; hint('껍질을 까 주세요');
  // 오른쪽에서 데굴데굴 굴러온다
  const all = [...fruit.peels, fruit.leaf, fruit.base, ...fruit.segs], from = app.clientWidth / 2 + R + 30, t0 = performance.now(), ms = calm ? 1 : 620;
  for (const b of fruit.segs) b.el.style.visibility = b.un.style.visibility = 'hidden';
  await new Promise(ok => { const step = now => {
    if (mine !== run) return ok(); const t = clamp((now - t0) / ms, 0, 1), e = OUT(t), dx = from * (1 - e), a = -2.2 * Math.PI * (e - 1), c = Math.cos(a), s = Math.sin(a), hop = Math.abs(Math.sin(t * Math.PI * 2)) * 16 * (1 - t);
    for (const b of all) { if (!b || b.kind === 'seg' || b.kind === 'whole') continue; const hx = (b.home || C).x - C.x, hy = (b.home || C).y - C.y; b.x = C.x + dx + hx * c - hy * s; b.y = C.y - hop + hx * s + hy * c; b.rot = a * 180 / Math.PI; set(b); }
    t < 1 ? frame(step) : ok();
  }; frame(step); });
  if (mine !== run) return;
  if (resized) { resized = false; build(); }   // 굴러오는 사이 화면 크기가 바뀌었으면 새 자리에 다시
  for (const b of fruit.segs) b.el.style.visibility = b.un.style.visibility = '';
  for (const b of fruit.peels) { Object.assign(b, b.home); set(b); }
  sfx.play('press', { force: .6 }); stage = 'peel'; lastTouch = performance.now() - 2200;
}
async function finish(mine) {
  stage = 'wait'; hint('냠냠'); eaten++; drawCount(); $('count').classList.remove('pop'); void $('count').offsetWidth; $('count').classList.add('pop');
  while (performance.now() < riha.chewing) await wait(60);
  if (mine !== run) return;
  if (round + 1 < FRUITS.length) {
    round++; sfx.play('tune', { variant: 0 }); hint(round === 2 ? '정말 마지막!' : '귤 하나 더!'); beg('하나 더!', 1300); feel();
    for (const b of fruit.scraps) fly(b, { x: b.x + (b.x < C.x ? -150 : 150), rot: b.rot + 120 }, 420).then(() => drop(b));
    await wait(1150); if (mine === run) serve();
  } else {
    stage = 'yum'; feel(); hint('맛있다!'); sfx.play('tune', { variant: 1 }); rain(); await wait(1700); if (mine === run) result();
  }
}
/** 색종이 귤과 잎이 내린다 */
function rain() {
  if (calm) return; P.reseed(91); let out = ''; const w = app.clientWidth;
  for (let i = 0; i < 26; i++) { const c = [ORANGE, FLESH, LEAF, P.BUTTER, P.RED][i % 5], r = 6 + i % 4 * 2.5; out += `<i style="left:${(i * 61 % 100) / 100 * w}px;--dx:${(i % 7 - 3) * 14}px;--r:${(i % 2 ? 1 : -1) * (240 + i * 17)}deg;animation-duration:${1900 + i * 53 % 900}ms;animation-delay:${i * 47 % 900}ms"><svg width="1" height="1">${P.piece(i % 5 === 2 ? P.pts([[-r, 0], [-r * .2, -r * .6], [r, -r * .3], [r * .3, r * .5]]) : P.cut(0, 0, r, r * .9, 8, .08), c)}</svg></i>`; }
  $('confetti').innerHTML = out; setTimeout(() => $('confetti').replaceChildren(), 4200);
}

// ---------- 결과: 게시물 속 볼 빵빵 사진을 한 장씩 모은다
function result() {
  const left = PRIZES.map((_, i) => i).filter(i => !got.includes(i)), fresh = left.length > 0;
  prize = fresh ? left[0] : [0, 1, 2, 3, 4].filter(i => i !== prize)[Math.floor(Math.random() * 4)];
  if (fresh) { got.push(prize); try { localStorage.setItem('riha-gyul', JSON.stringify(got)); } catch (_) { /* 저장 못 해도 놀이는 된다 */ } }
  app.dataset.mode = 'result'; $('result').hidden = false; title(DONE); $('play').replaceChildren(); quiet();
  hint(got.length === PRIZES.length ? '귤 먹은 얼굴 다 모았어요' : `귤 ${eaten}개를 다 먹었어요`); layout(); album(fresh);
}
function drawResult() {
  const r = room(), p = PRIZES[prize], im = $('prize'), s = Math.min(r.w * 1.24 / 804, (r.resultGround + 10 - r.top - 8) / p.h);
  if (!im.src.endsWith(p.id + '.webp')) im.src = `img/${p.id}.webp`;
  im.style.width = 804 * s + 'px'; im.style.height = p.h * s + 'px'; im.style.left = (r.w - 804 * s) / 2 + 'px'; im.style.top = r.resultGround + 10 - p.h * s + 'px';
  // 뒤에는 커다란 귤 단면
  P.reseed(81); const big = Math.min(r.w * .62, (r.resultGround - r.top) * .56), cy = clamp(r.resultGround + 10 - p.h * s * .66, r.top + 8 + big * 1.05, r.top + 26 + big * 1.05), n = 10, keep = R; R = big; const sg = segment(n); R = keep;
  let g = `<g style="filter:drop-shadow(0 3px 2px rgba(59,42,30,.2))">${P.piece(P.cut(0, 0, big * 1.04, big * 1.04, 30, .01), '#f9a94a')}</g>` + P.piece(P.cut(0, 0, big * .97, big * .97, 30, .008), PITH, true);
  for (let i = 0; i < n; i++) g += `<g transform="rotate(${i * 360 / n}) translate(0 ${sg.m})">${P.piece(sg.poly, '#ffc873')}</g>`;
  $('slice').innerHTML = `<svg width="1" height="1" style="left:${r.w / 2}px;top:${cy}px">${g}</svg>`;
  P.reseed(83);
  put($('again'), 190, 58, [[P.card(0, 0, 190, 58), P.RED, true]], { marks: `<g transform="translate(150 31)">${P.piece(P.cut(0, 0, 17, 15.5, 13, .03), '#ffa02e')}${P.piece(P.pts([[0, -12], [5, -20], [17, -19], [11, -11]]), '#8fc47f')}</g>`, label: '<span class="name" style="left:28px">하나 더!</span>' });
}
function album(fresh) {
  $('album').replaceChildren(...PRIZES.map((p, i) => {
    const b = document.createElement('button'), has = got.includes(i); P.reseed(90 + i); const c = P.card(0, 0, 54, 54, 3);
    b.innerHTML = P.sticker(54, 54, [[c, has ? (i === prize ? P.RED : P.BUTTER) : '#f3e6c4', true]], { border: 4, marks: has ? '' : `<g opacity=".38">${miniGyul(25, 31, 13)}</g>` });
    if (has) { const [x, y, s] = p.thumb, k = 48 / s, d = document.createElement('span'); d.className = 'pic'; d.style.cssText = `background-color:#ffd98f;background-image:url(img/${p.id}.webp);background-size:${804 * k}px ${p.h * k}px;background-position:${24 - x * k}px ${24 - y * k}px`; b.querySelector('.face').append(d); }
    b.className = 'stk' + (fresh && i === prize ? ' new' : ''); b.setAttribute('aria-label', has ? `귤 먹은 얼굴 ${i + 1} 크게 보기` : '아직 못 본 얼굴'); b.disabled = !has;
    b.onclick = () => { if (i === prize) return; prize = i; const im = $('prize'); drawResult(); im.style.animation = 'none'; void im.offsetWidth; im.style.animation = ''; album(false); };
    return b;
  }));
}
function begin() {
  run++; round = eaten = 0; eating = Promise.resolve(); nibbling = false; held = 0; begging = 0; riha.chewing = 0; riha.empty();
  app.dataset.mode = 'play'; $('result').hidden = true; title(TITLE); hint('껍질을 까 주세요'); layout(); feel(); serve();
}
$('again').onclick = begin;
$('home').onclick = () => location.assign(HOME);
// 볼을 톡 건드리면 그 볼만 말랑
$('riha').addEventListener('pointerdown', e => { const p = at(e); if (stage !== 'yum' && riha.poke(p.x, p.y)) { lastTouch = performance.now(); sfx.play('press', { force: .7 }); } });
addEventListener('contextmenu', e => e.preventDefault());

// ---------- 시작
function oops(why) {
  $('oops').hidden = false; document.querySelector('#oops p').textContent = why;
  P.reseed(5); put($('reload'), 150, 50, [[P.card(0, 0, 150, 50), P.RED, true]], { label: '<span class="name" style="color:#fff;line-height:50px">다시 열기</span>' }); $('reload').onclick = () => location.reload();
}
title(TITLE); $('prize').onerror = () => hint('사진을 못 불러왔어요');
riha.load().then(() => {
  begin(); let size = '';
  new ResizeObserver(() => {
    const now = app.clientWidth + 'x' + app.clientHeight; if (now === size || !size) { size = now; return; } size = now;
    layout(); if (app.dataset.mode === 'play' && fruit && (stage === 'peel' || stage === 'feed')) { const s = fruit.state, all = fruit.def.whole ? s.whole : s.segs.every(Boolean); if (!all) build(); } else resized = true;
  }).observe(app);
  PRIZES.forEach(p => { new Image().src = `img/${p.id}.webp`; });
}).catch(e => oops(/^(open|shut|chew|yum)$/.test(e.message) ? '리하 사진을 불러오지 못했어요.\n인터넷을 확인해 주세요.' : '게임을 여는 중에 문제가 생겼어요.\n' + e.message));
