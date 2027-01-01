/* 리하 소환. 불러서(확성기) 톡(찾기) 다섯 번, 마지막은 김을 흔들어 노란 리하를 부른다.
 * 색종이 조각은 paper.js, 소리는 sfx.js, 사진 크기는 pics.js. */
'use strict';
const HOME = '../';   // 리하 마을 허브 주소
const $ = id => document.getElementById(id), P = window.Paper, app = $('app'), el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wait = ms => new Promise(r => setTimeout(r, ms));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const two = n => String(n).padStart(2, '0');
const sfx = window.sfx = new Sfx((() => { try { return JSON.parse(localStorage.getItem('riha-sfx-3')) || {}; } catch (_) { return {}; } })());

// ---------- 리하들. 같은 옷끼리는 한 식구
const WHO = {
  1: '강아지 옷 리하', 3: '붕붕 타는 리하', 6: '잔꽃무늬 리하', 7: '원피스 리하', 8: '꽥꽥이 리하', 9: '숙인 꽥꽥이', 11: '아기 꽥꽥이', 14: '노랑 티 리하', 15: '동물 티 리하',
  16: '보라 소매 리하', 17: '보라 티 리하', 18: '보라 티 리하', 19: '분홍 내복 리하', 20: '분홍 니트 리하', 21: '분홍 치마 리하', 22: '분홍 치마 리하', 23: '곰 모자 리하',
  25: '빨간 니트 리하', 26: '빨간 패딩 리하', 27: '빨간 패딩 리하', 28: '빨간 패딩 리하', 29: '산타 리하', 30: '산타 리하', 31: '여름 옷 리하', 32: '분홍 줄 리하', 33: '판초 리하',
  34: '턱받이 리하', 35: '초록 리하', 36: '초록 줄 리하', 37: '초록 줄 리하', 38: '빨간 치마 리하', 39: '크림 옷 리하', 40: '아기 곰 리하', 41: '한복 리하', 42: '토끼 안은 리하'
};
const FAMILY = [[3, 4, 5], [8, 9, 10, 11], [12, 13], [17, 18], [21, 22], [26, 27, 28], [29, 30], [36, 37]];
const kin = n => FAMILY.find(f => f.includes(n)) || [n];
const ALL = Object.keys(WHO).map(Number), TWINS = ALL.filter(n => kin(n).length > 1), SOLO = ALL.filter(n => kin(n).length === 1);
// 판마다: 내려오는 빠르기(초당 px), 찾을 리하 후보, 몇 초 뒤에 나타날지
const ROUNDS = [
  { speed: 30, from: SOLO, in: [0, 0] }, { speed: 36, from: SOLO, in: [0, 0] }, { speed: 42, from: SOLO, in: [0, 2.5] },
  { speed: 48, from: TWINS, in: [0, 4] }, { speed: 56, from: TWINS, in: [1, 5] }
];

// ---------- 사진. onload / onerror 로만 기다린다. 한 번에 여섯 장씩 받고, 끊기면 세 번까지 다시 받는다
const shots = new Map(), line = []; let loading = 0;
function pump() {
  while (loading < 6 && line.length) {
    const job = line.shift(), i = new Image(); loading++;
    i.onload = () => { loading--; job.ok(i); pump(); };
    i.onerror = () => { loading--; if (job.left-- > 0) setTimeout(() => { line.unshift(job); pump(); }, 400); else { shots.delete(job.name); job.no(new Error(`사진(${job.name})을 읽지 못했어요.`)); } pump(); };
    i.src = `img/${job.name}.webp`;
  }
}
/** first = 지금 바로 필요한 사진이라 줄 맨 앞에 세운다 */
function photo(name, first) {
  if (!shots.has(name)) shots.set(name, new Promise((ok, no) => { line[first ? 'unshift' : 'push']({ name, ok, no, left: 3 }); pump(); }));
  else if (first) { const k = line.findIndex(j => j.name === name); if (k > 0) line.unshift(...line.splice(k, 1)); }
  return shots.get(name);
}
function img(name, css = '') {
  const i = el('img'); let left = 3; i.alt = ''; i.draggable = false; i.style.cssText = css;
  i.onerror = () => { if (left-- > 0) setTimeout(() => { i.src = `img/${name}.webp?${left}`; }, 500); }; i.src = `img/${name}.webp`; return i;
}
const many = names => Promise.all(names.map(n => photo(n)));
function fail(e) {
  console.error(e);
  $('askt').textContent = '사진이 안 떠요'; $('askp').textContent = (e && e.message || '사진 파일을 불러오지 못했어요.') + ' 다시 열어 주세요.';
  const b = el('button', 'stk'); P.reseed(5); b.innerHTML = P.sticker(150, 50, [[P.card(0, 0, 150, 50), P.RED, true]], { label: '<span class="name">다시 열기</span>' }); b.onclick = () => location.reload();
  $('askb').replaceChildren(b); $('ask').hidden = false;
  const w = $('sheetask').clientWidth, h = $('askin').offsetHeight, c = (P.reseed(5), P.card(0, 0, w, h, 4));
  $('askbg').innerHTML = P.svg(w, h, `<polygon points="${c}" transform="translate(0 7)" fill="${P.THICK}"/>` + P.piece(c, P.CREAM)); b.focus({ preventScroll: true });
}

// ---------- 자리
let R = {};
function measure() {
  const w = app.clientWidth, h = app.clientHeight, sat = $('home').offsetTop - 12, sab = h - ($('again').offsetTop + $('again').offsetHeight) - 22;
  const ground = h - sab - 112;
  // 기울인 길이 화면을 다 덮을 만큼 키우고, 작은 화면에서는 조금 줄인다
  const C = Math.cos(TILT), S = Math.sin(TILT), scale = Math.max(.88, (w * C + h * S) / 948, (w * S + h * C) / 1032);
  const lift = Math.max(0, h - 660) * .45;
  R = { w, h, sat, sab, ground, scale, lift, far: ground - Math.min(300, h * .37) - lift, top: sat + 132, mega: w < 375 ? 134 : 146 };
}
const TILT = 32 * Math.PI / 180, COLS = 7, CW = 136, RH = 172, LOOP = 1032, TIME = 28670;

function drawAll() {
  const told = document.querySelector('#board .sub'), words = told && told.textContent;
  measure(); const { w, h, sab, ground } = R;
  const sc = P.scene(w, h, ground, R.lift); $('back').innerHTML = P.svg(w, h, sc.back); $('front').innerHTML = P.svg(w, h, sc.front);
  // 놀이 종이: 길은 한 줄씩 번갈아 다른 색종이
  P.reseed(17); let lanes = '';
  for (let i = -2; i < 9; i++) { if (i & 1) continue; const L = [], K = []; for (let y = -500; y <= 1550; y += 150) { const a = P.cut(0, 0, 1, 1, 3, 2).split(',')[0] * 2; L.push([i * CW + a, y]); K.unshift([(i + 1) * CW - a, y + 40]); } lanes += P.piece(P.pts([...L, ...K]), '#bddccb', true); }
  $('lanes').innerHTML = P.svg(952, 1032, `<rect x="-700" y="-700" width="2400" height="2500" fill="url(#grain)"/>` + lanes);
  $('tilt').style.transform = `rotate(-32deg) scale(${R.scale})`;
  $('hill').innerHTML = P.svg(w, h, sc.front) + spots();
  P.reseed(21);
  $('home').innerHTML = P.sticker(62, 70, [[P.pts([[9, 20], [53, 19], [54, 50], [8, 50]]), '#fbe3cf'], [P.pts([[1, 23], [30, 0], [61, 21], [58, 25], [4, 27]]), P.TEAL], [P.card(0, 46, 62, 24), P.WHITE, true]],
    { marks: P.pen('M40 36.500H23M29 30.500l-6 6 6 6', 3.4), label: '<span class="name" style="top:48px">마을로</span>' });
  drawMega(); drawAgain(); drawTitle(); drawBoard(words); drawGim(); drawCrowd(); drawLine(); if (G.at >= 0) placeRun(G.at); if (app.dataset.mode === 'end') drawCard();
}
// 찾은 리하가 설 자리 다섯
const slot = i => { const room = R.w - R.mega - 34, step = room / 5; return { x: 12 + step * (i + .5), y: R.h - R.sab - 20, w: step * 1.35, h: Math.min(92, step * 2.3) }; };
function spots() {
  P.reseed(61); let s = '';
  for (let i = 0; i < 5; i++) { const q = slot(i); s += P.piece(P.cut(q.x, q.y - 2, q.w * .34, 6.5, 11, .05), '#f0c56c', true); }
  return P.svg(R.w, R.h, s);
}
/** 허브의 확성기를 뒤집어 왼쪽 위로 기울인다. 이름표까지 스티커 한 장 */
function drawMega() {
  const first = app.dataset.mode === 'home', W = first ? 196 : R.mega, k = first ? 1.5 : W / 134, H = Math.round(first ? 166 : 76 * k + 40), b = $('mega');
  const t = -.34, c = Math.cos(-t), s = Math.sin(-t), cx = first ? 92 : W * .47, cy = first ? 62 : 38 * k;
  const put = str => P.pts(str.split(' ').map(p => { const [x, y] = p.split(',').map(Number), a = (46 - x) * k, d = (36 - y) * -k; return [(cx + a * c - d * s).toFixed(1), (cy + a * s + d * c).toFixed(1)]; }));
  const ray = (x, y, x2, y2) => { const q = 2.2, n = Math.hypot(x2 - x, y2 - y), u = (y2 - y) / n * q, v = (x2 - x) / n * q; return put(`${x + u},${y - v} ${x2 + u},${y2 - v} ${x2 - u},${y2 + v} ${x - u},${y + v}`); };
  const py = H - (first ? 54 : 46), ph = first ? 54 : 46; P.reseed(33);
  b.style.cssText = `width:${W}px;height:${H}px;` + (first ? `left:${(R.w - W) / 2}px;top:${R.h - R.sab - H - 20}px` : `left:${R.w - W - 14}px;top:${R.h - R.sab - H - 20}px`);
  b.innerHTML = P.sticker(W, H, [
    [put('28,44 42,42 46,70 34,73'), P.TEAL], [put('8,30 30,24 74,4 80,8 84,64 78,68 34,52 12,52'), '#55ab9c'], [put('74,3 82,2 88,66 80,70'), P.WHITE],
    [ray(96, 22, 108, 15), P.INK, true], [ray(98, 36, 112, 36), P.INK, true], [ray(96, 50, 108, 57), P.INK, true],
    [P.card(0, py, W, ph), first ? P.RED : P.WHITE, true]],
    { label: `<span class="name" style="top:${py}px;font-size:${first ? 25 : 22}px;line-height:${ph}px;color:${first ? '#fff' : P.INK}">${first ? '리하 부르기' : '부르기'}</span>` });
}
function drawAgain() {
  const W = 176, b = $('again'); P.reseed(71); b.style.cssText = `width:${W}px;height:54px;left:${(R.w - W) / 2}px`;
  b.innerHTML = P.sticker(W, 54, [[P.card(0, 0, W, 54), P.RED, true]], { label: '<span class="name" style="font-size:24px;line-height:54px;color:#fff">또 부르기</span>' });
}
function drawTitle() {
  const end = app.dataset.mode === 'end', t = end ? [['소', P.RED, -4, 1], ['환', P.RED, 3, -1], [' '], ['성', P.TEAL, -3, 1], ['공', P.TEAL, 4, -1]] : [['리', P.RED, -5, 1], ['하', P.RED, 4, -1], [' '], ['소', P.TEAL, -3, 1], ['환', P.TEAL, 4, -1]];
  const l = document.querySelector('#title .logo'); l.setAttribute('aria-label', end ? '소환 성공' : '리하 소환'); l.innerHTML = P.logo(t); l.style.fontSize = Math.min(72, (R.w - 92) / 4.4) + 'px';
}
function drawBoard(sub) {
  const b = $('board'), mode = app.dataset.mode, n = mode === 'summon' ? 12 : G.target; if (!n) return;
  const W = b.clientWidth, H = 96, pw = W < 262 ? 86 : 96; P.reseed(41);
  const name = (mode === 'summon' ? 's' : 'b') + two(n), [iw, ih] = PICS[n], ph = Math.min(120, (pw + 12) * ih / iw), k = W < 262 ? 20 : 23;
  b.innerHTML = P.sticker(W, H, [[P.card(0, 0, W, H, 3), P.WHITE, true]], { marks: P.piece(P.card(5, 5, pw, H - 10, 3), P.BUTTER) })
    + `<div class="pic" style="left:5px;top:${H / 2 - 62}px;width:${pw}px;height:124px"></div><div class="say" style="left:${pw + 14}px"><span class="who" style="font-size:${k}px">${mode === 'summon' ? '노란 리하' : WHO[n]}</span><span class="sub">${sub || (mode === 'summon' ? '김을 흔들어요' : '찾아서 톡!')}</span></div>`;
  b.querySelector('.pic').append(img(name, `height:${ph}px;width:auto;flex:none`));
}
const say = t => { const s = document.querySelector('#board .sub'); if (s) s.textContent = t; };
function drawGim() {
  const H = Math.min(330, R.h * .38), W = H * GIM[0] / GIM[1], b = $('gim'), t = 128; P.reseed(81);
  b.style.cssText = `width:${W}px;height:${H}px;left:-16px;bottom:-18px`;
  b.replaceChildren(img('gim')); const g = el('span', 'tag'); g.style.cssText = `left:${34}px;bottom:${R.sab + 42}px;width:${t}px;height:46px`;
  g.innerHTML = P.sticker(t, 46, [[P.card(0, 0, t, 46), P.RED, true]], { label: '<span class="name" style="font-size:22px;line-height:46px;color:#fff">흔들기</span>' }); b.append(g);
  if (app.dataset.mode !== 'summon') b.style.translate = '-30% 110%';
  else if (G.at >= HAND) b.style.opacity = 0; else if (G.at >= 26) reach();
}

// ---------- 모여 선 리하들 (첫 화면과 끝 화면)
function stand(n, x, foot, h, big = true) { const [w0, h0] = PICS[n], w = h * w0 / h0, i = img((big ? 'b' : 's') + two(n), `left:${x - w / 2}px;top:${foot - h}px;width:${w}px;height:${h}px;transform-origin:50% 95%`); i.dataset.n = n; return i; }
const CROWD = [[25, .50, .55, .53], [20, .17, .70, .47], [28, .83, .68, .44], [38, .775, .965, .45], [41, .20, .95, .47], [8, .49, 1.0, .58]];   // 번호, 가로, 발 높이, 키
function drawCrowd() {
  const c = $('crowd'); c.replaceChildren();
  if (app.dataset.mode === 'home') {
    const top = R.sat + 96, area = R.h - R.sab - 196 - top + 14, u = Math.min(area, R.w * 1.42);
    for (const [n, x, y, h] of CROWD) c.append(stand(n, R.w * x, top + (area - u) * .6 + u * y, u * h));
  } else if (app.dataset.mode !== 'play') friends().forEach(i => c.append(i));
}
// 마지막 장면: 찾은 리하 다섯이 길 양옆에서 응원한다
function friends() {
  const { w, ground: g, far } = R, d = g - far, u = Math.min(w * .40, d * .46);
  if (app.dataset.mode === 'end') { const f = cardBox().f, step = (w - 16) / 5; return G.found.slice(0, 5).map((n, i) => stand(n, 8 + step * (i + .5), g + 22 + (i % 2 ? 0 : 5), Math.min(f, step * 1.22 * PICS[n][1] / PICS[n][0]))); }
  return G.found.slice(0, 5).map((n, i) => { const [x, y, k] = [[.15, .02, .84], [.85, -.02, .84], [.13, .44, .92], [.87, .43, .92], [.85, .93, 1]][i]; return stand(n, w * x, far + 24 + d * y, Math.min(u * k, w * .32 * PICS[n][1] / PICS[n][0])); });
}
function drawLine() { $('line').replaceChildren(...G.found.map(lineUp)); }
function lineUp(n, i) { const q = slot(i), [w0, h0] = PICS[n], h = Math.min(q.h, q.w * h0 / w0); return stand(n, q.x, q.y + 6, h, false); }

// ---------- 내려오는 길
const G = window.game = { found: [], target: 0, round: 0, busy: false, at: -1, turn: 0, last: [] };
let cells = [], slide = null;
function layRoad() {
  // 같은 옷이 옆에 붙지 않게 몇 번 섞어 본다
  let best = null, low = 99;
  for (let t = 0; t < 60 && low; t++) {
    const a = shuffle(Object.keys(PICS).map(Number)); let bad = 0;
    a.forEach((n, i) => { const c = i % COLS; for (const j of [c < COLS - 1 ? i + 1 : -1, (i + COLS) % 42, c < COLS - 1 ? (i + COLS + 1) % 42 : -1]) if (j >= 0 && a[j] !== n && kin(n).includes(a[j])) bad++; });
    if (bad < low) { low = bad; best = a; }
  }
  cells = []; const f = document.createDocumentFragment();
  for (let copy = 0; copy < 2; copy++) best.forEach((n, i) => {
    const col = i % COLS, row = Math.floor(i / COLS) + copy * 6, d = el('div', 'cell'), s = el('div', 'stand'), hop = el('div', 'hop'), [w, h] = PICS[n], k = Math.min(132 / w, 172 / h);
    d.style.left = col * CW + 'px'; d.style.top = row * RH + 'px';
    hop.append(img('s' + two(n), `width:${w * k}px;height:${h * k}px`)); s.append(hop); d.append(s); f.append(d);
    cells.push({ n, d, s, hop, w: w * k, h: h * k, x: (col + .5) * CW, y: (row + .5) * RH - LOOP });
  });
  $('field').replaceChildren(f);
  if (!slide) slide = $('field').animate([{ transform: 'translate3d(0,0,0)' }, { transform: `translate3d(0,${LOOP}px,0)` }], { duration: TIME, iterations: Infinity });
}
const pace = v => slide && slide.updatePlaybackRate(v / 36 * (calm.matches ? .32 : 1));
const offset = () => (slide.currentTime || 0) % TIME / TIME * LOOP;
/** 화면에서 칸의 가운데. ahead = 앞으로 더 내려간 거리 */
function where(c, off) {
  const y = ((c.y + LOOP + off) % (2 * LOOP)) - LOOP, a = c.x - 476, b = y - 516, C = Math.cos(TILT), S = Math.sin(TILT);
  return { x: R.w / 2 + R.scale * (a * C + b * S), y: R.h / 2 + R.scale * (b * C - a * S) };
}
const inView = p => p.x > 44 && p.x < R.w - 44 && p.y > R.top + 40 && p.y < R.ground - 30;
const now = c => where(c, offset());
/** 이 리하가 언제 나타나서 얼마나 머무는지 (초) */
function visit(n, speed) {
  const off = offset(), one = cells.filter(c => c.n === n); let from = -1, t = 0;
  for (; t < 40; t += .25) { const on = one.some(c => inView(where(c, off + t * speed))); if (on && from < 0) from = t; if (!on && from >= 0) break; }
  return from < 0 ? null : { from, stay: t - from };
}
function choose() {
  const r = ROUNDS[G.round], used = new Set(G.found.flatMap(kin)), s = r.speed * (calm.matches ? .32 : 1);
  const list = shuffle(r.from.filter(n => !used.has(n))).map(n => ({ n, v: visit(n, s), old: G.last.includes(n) })).filter(q => q.v);
  const fits = list.filter(q => q.v.from >= r.in[0] && q.v.from <= r.in[1] && q.v.stay >= 5.5);
  return (fits.find(q => !q.old) || fits[0] || list.sort((a, b) => (a.v.from - a.v.stay * 2) - (b.v.from - b.v.stay * 2))[0]).n;
}

// ---------- 놀이 흐름
function mode(m) { app.dataset.mode = m; }
const bubW = t => t.replace(/[!?~ ]/g, '').length * 23 + 34;
const bubble = (text, tail = .5) => { const W = bubW(text), H = 40; P.reseed(91); const b = el('div', 'bub'), x = W * tail; b.style.cssText = `width:${W}px;height:${H}px`;
  b.innerHTML = P.sticker(W, H, [[P.pts([[2, 3], [W * .5, 0], [W - 2, 2], [W, H * .5], [W - 3, H - 2], [x + 9, H - 1], [x, H + 11], [x - 7, H - 1], [3, H - 2], [0, H * .5]]), P.WHITE, true]], { border: 4, label: `<span class="t" style="top:7px">${text}</span>` }); return b; };
const pop = (e, ms = 260) => calm.matches ? null : e.animate([{ scale: .3 }, { scale: 1.12, offset: .65 }, { scale: 1 }], { duration: ms, easing: 'ease-out' });
function talk(c, text, ms = 1500) {
  const old = c.s.querySelector('.bub'); if (old) old.remove();
  const p = now(c), W = bubW(text), lean = Math.max(0, W / 2 + 8 - p.x) - Math.max(0, p.x + W / 2 + 8 - R.w), b = bubble(text, Math.min(.85, Math.max(.15, .5 - lean / W)));
  b.style.left = (CW - W) / 2 + lean + 'px'; b.style.top = (RH - c.h) / 2 - 34 + 'px'; c.s.append(b); c.d.classList.add('up'); pop(b);
  setTimeout(() => { b.remove(); if (!c.s.querySelector('.bub')) c.d.classList.remove('up'); }, ms);
}
const hop = (e, { up = 14, times = 1, delay = 0, ms = 420 } = {}) => calm.matches ? null : e.animate([{ transform: 'none' }, { transform: 'scale(1.05,.93)', offset: .2 }, { transform: `translateY(${-up}px) scale(.98,1.03)`, offset: .55 }, { transform: 'scale(1.04,.95)', offset: .85 }, { transform: 'none' }], { duration: ms, iterations: times, delay, easing: 'ease-in-out' });

/** 확성기에서 퍼져 나가는 소리 조각 */
function shout(text = '리하야!') {
  const b = $('mega'), r = { x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth }, x = r.x + r.w * .22, y = r.y + 18;
  if (!calm.matches) {
    b.querySelector('.face').animate([{ transform: 'none' }, { transform: 'translate(-7px,-5px) rotate(-5deg)' }, { transform: 'translate(3px,2px)' }, { transform: 'translate(-9px,-6px) rotate(-6deg)', offset: .5 }, { transform: 'none' }], { duration: 620, easing: 'ease-in-out' });
    [0, 130, 260].forEach((d, i) => {
      const s = el('div'), R0 = 46 + i * 6, a = [];
      P.reseed(7 + i); for (let j = 0; j <= 8; j++) { const t = Math.PI * (1.03 + j * .055); a.push([Math.cos(t) * R0, Math.sin(t) * R0]); } for (let j = 8; j >= 0; j--) { const t = Math.PI * (1.03 + j * .055); a.push([Math.cos(t) * (R0 - 8), Math.sin(t) * (R0 - 8)]); }
      s.style.cssText = `left:${x}px;top:${y}px;opacity:0`; s.innerHTML = P.svg(1, 1, P.piece(P.pts(a.map(p => p.map(v => v.toFixed(1)))), P.WHITE, true)); $('air').append(s);
      s.animate([{ scale: .5, opacity: 1 }, { scale: 3, opacity: 1, offset: .7 }, { scale: 4.4, opacity: 0 }], { duration: 760, delay: d, easing: 'ease-out' }); setTimeout(() => s.remove(), 1100);
    });
  }
  const t = bubble(text, .68), W = parseFloat(t.style.width); t.style.left = Math.max(10, Math.min(R.w - W - 10, x - W * .55)) + 'px'; t.style.top = y - 72 + 'px'; $('air').append(t); pop(t); setTimeout(() => t.remove(), 1000);
  sfx.play('call');
}
let calling = false;
async function call() {
  if (calling || G.busy) return; calling = true; const turn = G.turn, goal = G.target; nudge(); shout(); await wait(420);
  // 부르는 사이에 찾았거나 새 판이 시작됐으면 그만둔다
  const stale = () => turn !== G.turn || G.busy || goal !== G.target; if (stale()) { calling = false; return; }
  // 아직 화면 밖이면 보일 때까지 길을 빨리 돌린다
  const one = cells.filter(c => c.n === G.target); let t = 0; const seen = () => one.find(c => inView(now(c)));
  if (!seen()) { slide.updatePlaybackRate(11); while (!seen() && t++ < 90 && !stale()) await wait(50); if (!stale()) pace(ROUNDS[G.round].speed); }
  if (stale()) { calling = false; return; }
  sfx.play('answer');
  for (const c of cells) { const p = now(c); if (c.n !== G.target && p.y > R.top - 60 && p.y < R.h) hop(c.hop, { up: 9, delay: Math.hypot(p.x - R.w, p.y - R.h) * .35 }); }
  for (const i of $('line').children) hop(i, { up: 8 });
  const me = seen() || one[0]; hop(me.hop, { up: 20, times: 3, delay: 120 }); talk(me, '네!', 1900);
  // 어려운 판에서는 옷이 같은 리하도 대답한다
  if (G.round > 2) { const t2 = cells.find(c => c.n !== G.target && kin(G.target).includes(c.n) && inView(now(c))); if (t2) { hop(t2.hop, { up: 14, times: 2, delay: 200 }); talk(t2, '저요?', 1700); } }
  await wait(900); calling = false;
}
let idle = 0;
function nudge() {
  clearInterval(idle); idle = setInterval(() => {
    if (document.hidden || G.busy) return; const m = app.dataset.mode, e = m === 'play' ? $('mega').querySelector('.face') : m === 'summon' ? $('gim') : null; if (!e) return;
    if (m === 'play') say('불러 볼까요?');
    if (!calm.matches) e.animate([{ transform: 'none' }, { transform: 'rotate(-5deg) translateY(-6px)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(-4deg) translateY(-4px)' }, { transform: 'none' }], { duration: 800, easing: 'ease-in-out' });
  }, 7000);
}
async function next() {
  const turn = G.turn; G.target = choose(); if (G.round > 2) bringTwin(); pace(ROUNDS[G.round].speed);
  drawBoard(); pop($('board'), 320); nudge(); G.busy = false;
  try { await photo('b' + two(G.target), true); } catch (e) { if (turn === G.turn) fail(e); }
}
function tap(e) {
  if (app.dataset.mode !== 'play' || G.busy) return;
  const r = app.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, hit = [];
  for (const c of cells) { const p = now(c), k = Math.max(Math.abs(p.x - x) / (c.w / 2 * R.scale + 4), Math.abs(p.y - y) / (c.h / 2 * R.scale + 4)); if (k <= 1) hit.push([k, c]); }
  if (!hit.length) return; hit.sort((a, b) => a[0] - b[0]);
  const c = (hit.find(q => q[1].n === G.target) || hit[0])[1]; nudge();
  if (c.n === G.target) return found(c);
  sfx.play('nope'); talk(c, pick(['나 말고!', '헤헤', '아닌데~']), 1100); say(kin(G.target).includes(c.n) ? '옷만 같아요!' : '다른 리하예요');
  if (!calm.matches) c.hop.animate([{ transform: 'none' }, { transform: 'rotate(-8deg)' }, { transform: 'rotate(7deg)' }, { transform: 'rotate(-4deg)' }, { transform: 'none' }], { duration: 420 });
}
/** 잘게 오린 종이를 뿌린다 */
function confetti(x, y, n = 18, far = 190) {
  if (calm.matches) return; P.reseed(Math.floor(Math.random() * 1e6));
  for (let i = 0; i < n; i++) {
    const d = el('div'), a = Math.PI * 2 * i / n + Math.random() * .4, r = far * (.55 + Math.random() * .6), s = 7 + Math.random() * 6, dx = Math.cos(a) * r, dy = Math.sin(a) * r;
    d.style.cssText = `left:${x}px;top:${y}px`; d.innerHTML = P.svg(1, 1, P.piece(P.cut(0, 0, s, s * .7, 5, .2), pick([P.RED, P.TEAL, P.BUTTER, '#f58a1f', P.WHITE, '#5f93c9']), true)); $('air').append(d);
    d.animate([{ transform: 'scale(.3)' }, { transform: `translate(${dx}px,${dy}px) rotate(${200 * (Math.random() - .5)}deg)`, offset: .45, easing: 'ease-in' }, { transform: `translate(${dx * 1.15}px,${dy + 190}px) rotate(${500 * (Math.random() - .5)}deg)`, opacity: 0 }], { duration: 1250, easing: 'cubic-bezier(.15,.7,.4,1)' }); setTimeout(() => d.remove(), 1230);
  }
}
/** 찾은 리하가 빠진 칸은 아직 안 찾은 다른 리하가 채운다 */
function refill(n) {
  const free = Object.keys(PICS).map(Number).filter(k => !G.found.includes(k) && cells.filter(c => c.n === k).length < 3), far = free.filter(k => !cells.some(c => c.n === k && inView(now(c))));
  const m = pick(far.length ? far : free); for (const c of cells) if (c.n === n) { dress(c, m); pop(c.hop, 400); }
}
/** 칸에 선 리하를 바꾼다 */
function dress(c, n) {
  const [w, h] = PICS[n], k = Math.min(132 / w, 172 / h); Object.assign(c, { n, w: w * k, h: h * k });
  c.hop.replaceChildren(img('s' + two(n), `width:${c.w}px;height:${c.h}px`)); c.s.querySelectorAll('.bub').forEach(b => b.remove());
}
/** 어려운 판: 옷이 같은 리하가 찾을 리하 가까이에 오게 한다. 화면 밖 칸만 바꾼다 */
function bringTwin() {
  const sibs = kin(G.target).filter(n => n !== G.target && !G.found.includes(n)), half = cells.length / 2, me = cells.filter(c => c.n === G.target);
  const near = c => Math.min(...me.map(t => Math.hypot(c.x - t.x, c.y - t.y)));
  if (!sibs.length || cells.some(c => sibs.includes(c.n) && near(c) < 400)) return;
  const away = i => { const on = c => { const p = now(c); return p.x > -90 && p.x < R.w + 90 && p.y > R.top - 120 && p.y < R.ground + 90; }; return !on(cells[i]) && !on(cells[i + half]); };
  const spots = []; for (let i = 0; i < half; i++) { const d = Math.min(near(cells[i]), near(cells[i + half])); if (d > 180 && d < 400 && away(i) && !me.includes(cells[i])) spots.push(i); }
  if (!spots.length) return; const i = pick(spots), sib = pick(sibs), j = cells.findIndex(c => c.n === sib), old = cells[i].n;
  if (j >= 0 && j < half && away(j)) { dress(cells[j], old); dress(cells[j + half], old); }
  dress(cells[i], sib); dress(cells[i + half], sib);
}
async function found(c) {
  G.busy = true; const turn = G.turn, n = c.n, p = now(c), i = G.found.length; G.found.push(n);
  say('찾았어요!'); sfx.play('find', { variant: Math.min(4, i) }); slide.updatePlaybackRate(.12);
  const [w0, h0] = PICS[n], area = R.ground - R.top, h = Math.min(area * .8, 340, (R.w - 60) * h0 / w0), w = h * w0 / h0, cx = R.w / 2, cy = R.top + area * .56, k = c.h * R.scale / h;
  // 뒤에서 펴지는 종이 꽃, 그 위에 크게 나온 리하
  const star = el('div'), me = img('b' + two(n), `left:${cx - w / 2}px;top:${cy - h / 2}px;width:${w}px;height:${h}px`), a = []; P.reseed(13 + i);
  for (let j = 0; j < 28; j++) { const t = Math.PI * 2 * j / 28, r = (j % 2 ? .78 : 1) * Math.min(R.w * .6, h * .62); a.push([(Math.cos(t) * r).toFixed(1), (Math.sin(t) * r).toFixed(1)]); }
  star.style.cssText = `left:${cx}px;top:${cy}px`; star.innerHTML = P.svg(1, 1, `<polygon points="${P.pts(a)}" fill="${P.THICK}" stroke="${P.THICK}" stroke-width="12" stroke-linejoin="round" transform="translate(0 7)"/><polygon points="${P.pts(a)}" fill="#fff" stroke="#fff" stroke-width="12" stroke-linejoin="round"/>` + P.piece(P.pts(a), [P.BUTTER, '#f7c2b4', '#d3e0a6', '#bcd9ee', P.BUTTER][i]));
  $('air').append(star, me); refill(n);
  const hi = bubble('찾았다!', .5); hi.style.left = cx - parseFloat(hi.style.width) / 2 + 'px'; hi.style.top = cy - h / 2 - 48 + 'px'; $('air').append(hi); pop(hi);
  if (!calm.matches) {
    star.animate([{ scale: 0, rotate: '-40deg' }, { scale: 1.08, rotate: '4deg', offset: .6 }, { scale: 1, rotate: '0deg' }], { duration: 420, easing: 'ease-out' });
    me.animate([{ transform: `translate(${p.x - cx}px,${p.y - cy}px) scale(${k})` }, { transform: 'scale(1.08)', offset: .5, easing: 'ease-in-out' }, { transform: 'scale(.97,1.02)', offset: .68 }, { transform: 'scale(1.02,.98)', offset: .84 }, { transform: 'none' }], { duration: 640, easing: 'cubic-bezier(.2,.8,.3,1)' });
  }
  setTimeout(() => turn === G.turn && confetti(cx, cy), 160);
  await wait(1350); if (turn !== G.turn) return;
  // 아래 언덕에 가서 줄을 선다
  const q = slot(i), one = lineUp(n, i), fh = parseFloat(one.style.height); hi.remove();
  if (!calm.matches) {
    star.animate([{ scale: 1 }, { scale: 0 }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
    me.animate([{ transform: 'none' }, { transform: `translate(${(q.x - cx) * .5}px,${(q.y - fh / 2 - cy) * .3}px) scale(${(1 + fh / h) / 2})`, offset: .5 }, { transform: `translate(${q.x - cx}px,${q.y + 6 - fh / 2 - cy}px) scale(${fh / h})` }], { duration: 480, easing: 'ease-in', fill: 'forwards' });
    await wait(470); if (turn !== G.turn) return;
  }
  star.remove(); me.remove(); $('line').append(one); hop(one, { up: 12, times: 2, ms: 320 }); sfx.play('step');
  if (++G.round < ROUNDS.length) return next();
  await wait(750); if (turn === G.turn) summon();
}

// ---------- 마지막: 김을 흔들면 노란 리하가 달려와 앙 문다 (원본 영상 6.9~11.7초)
// 앞의 41컷은 리하만, HAND 부터는 김 든 손까지 한 장면이다. BITE = 앙 무는 순간
const END = RUN.length - 1, HAND = 41, BITE = 49, STOPS = [0, 10, 20, END], MUNCH = [END, END - 1, END - 2, END - 3, END - 2, END - 1];
/** 영상 화면을 폰 화면에 꽉 채웠을 때의 크기와 자리 */
const film = () => { const k = Math.max(R.w / FILM[0], R.h / FILM[1]); return { k, x: (R.w - FILM[0] * k) * .45, y: R.h - FILM[1] * k }; };
function placeRun(j) {
  const f = film(), [w, h, x, y] = RUN[j], i = $('runner').children[j]; if (!i) return;
  // 멀리 있을 때는 언덕 골짜기에 서고, 가까이 올수록 영상 속 자리와 같아진다
  const down = Math.max(0, R.far + 92 - (f.y + (RUN[0][3] + RUN[0][1]) * f.k)) * Math.max(0, 1 - j / 29);
  i.style.cssText = `left:${f.x + x * f.k}px;top:${f.y + y * f.k + down}px;width:${w * f.k}px;height:${h * f.k}px;transform-origin:50% 96%`;
  for (const e of $('runner').children) e.classList.toggle('on', e === i);
}
/** 끝 화면의 사진: 김을 문 순간을 흰 테두리 사진 한 장으로 */
function cardBox() {
  const f = Math.min(118, R.w * .29), top = R.sat + 104, high = R.ground + 24 - f * .6 - top, w = Math.min(R.w * .78, high / 1.62), k = w / FILM[0], h = Math.min(FILM[1] * k, high);
  return { x: (R.w - w) / 2, y: top + (high - h) / 2, w, h, k, f };
}
function drawCard() {
  const b = cardBox(), c = $('card'); c.style.cssText = `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`; P.reseed(95);
  const p = P.card(-7, -7, b.w + 14, b.h + 14, 3), poly = (q, y) => `<polygon points="${p}" fill="${q}" stroke="${q}" stroke-width="6" stroke-linejoin="round" transform="translate(0 ${y})"/>`;
  c.innerHTML = P.svg(b.w, b.h, `<g style="filter:drop-shadow(0 3px 2px rgba(59,42,30,.28))">${poly(P.THICK, 7)}</g>${poly(P.WHITE, 0)}`) + `<div class="in">${P.svg(b.w, b.h, P.piece(`0,0 ${b.w},0 ${b.w},${b.h} 0,${b.h}`, '#d3e0a6'))}</div>`;
  for (let j = END - 3; j <= END; j++) { const [w, h, x, y] = RUN[j], i = img('r' + two(j + 1), `left:${x * b.k}px;top:${y * b.k}px;width:${w * b.k}px;height:${h * b.k}px`); i.classList.toggle('on', j === END); c.lastChild.append(i); }
}
/** 냠냠: 문 채로 오물오물 */
let chewing = false;
async function munch(times = 2) {
  if (chewing) return; chewing = true; const turn = G.turn;
  for (let t = 0; t < times * MUNCH.length && !calm.matches && turn === G.turn; t++) {
    const j = MUNCH[(t + 1) % MUNCH.length]; if (t % MUNCH.length === 2) sfx.play('bite', { force: .35 });
    if (app.dataset.mode === 'end') [...$('card').querySelectorAll('img')].forEach((e, q) => e.classList.toggle('on', q === j - END + 3)); else { G.at = j; placeRun(j); }
    await wait(95);
  }
  chewing = false;
}
const runNames = RUN.map((_, i) => 'r' + two(i + 1));
async function summon() {
  const turn = G.turn; G.busy = true; clearInterval(idle); G.goal = 0; G.at = 0;
  try { await many([...runNames, 'gim']); } catch (e) { return fail(e); }
  if (turn !== G.turn) return;
  $('runner').replaceChildren(...runNames.map(n => img(n))); placeRun(0); $('board').style.opacity = ''; $('gim').style.opacity = '';
  mode('summon'); drawBoard(); drawGim(); drawCrowd(); pop($('board'), 320);
  await wait(500); if (turn !== G.turn) return;
  $('gim').style.translate = '0 0'; sfx.play('gim'); hop($('runner').children[0], { up: 10, times: 2, delay: 300 }); G.busy = false; nudge();
}
let running = 0;
function shake() {
  if (app.dataset.mode !== 'summon' || G.busy || G.goal >= 3) return;
  nudge(); G.goal++; sfx.play('gim'); cheer(); say(['', '온다, 온다!', '조금만 더!', '앙~'][G.goal]);
  if (!calm.matches) $('gim').animate([{ transform: 'none' }, { transform: 'translate(8px,-14px) rotate(5deg)' }, { transform: 'translate(-6px,2px) rotate(-4deg)' }, { transform: 'translate(6px,-9px) rotate(4deg)' }, { transform: 'none' }], { duration: 520, easing: 'ease-in-out' });
  if (running) return; const turn = G.turn;
  running = setInterval(() => {
    if (turn !== G.turn) { clearInterval(running); running = 0; return; }
    const was = G.at; if (calm.matches) G.at = STOPS[G.goal]; else if (G.at < STOPS[G.goal]) { G.at++; if (G.at % 3 === 0 && G.at < HAND) sfx.play('step', { force: G.at / HAND }); }
    if (was < 26 && G.at >= 26) reach();
    if (was < HAND && G.at >= HAND) { $('gim').style.opacity = 0; $('board').style.opacity = 0; }   // 이제부터 손도 장면 속에 있다
    if (was < BITE && G.at >= BITE) bite();
    placeRun(G.at);
    if (G.at >= STOPS[G.goal]) { clearInterval(running); running = 0; if (G.goal === 3) finish(); }
  }, 1000 / 13);
}
/** 김 든 손을 장면 속 손이 있는 자리로 내민다 */
function reach() {
  const f = film(), b = $('gim'), W = 440 * f.k; clearInterval(idle); const tag = b.querySelector('.tag'); if (tag) tag.remove(); if (calm.matches) return;
  const s = W / b.offsetWidth; b.style.transformOrigin = '0 0'; b.style.transition = 'translate .9s ease-in-out, scale .9s ease-in-out'; b.style.scale = s; b.style.translate = `${Math.min(-16, f.x + 38 * f.k) - b.offsetLeft}px ${f.y + 760 * f.k - b.offsetTop}px`;
}
function bite() {
  sfx.play('bite'); const f = film(), t = bubble('앙!', .2); t.style.left = Math.min(R.w - parseFloat(t.style.width) - 12, f.x + 480 * f.k) + 'px'; t.style.top = f.y + 800 * f.k + 'px'; $('air').append(t); pop(t); setTimeout(() => t.remove(), 1100);
}
/** 찾은 리하들이 차례로 폴짝 */
const cheer = (times = 1) => [...$('crowd').children].forEach((i, j) => hop(i, { up: 13, times, delay: 60 + j * 70 }));
async function finish() {
  const turn = G.turn; G.busy = true; clearInterval(idle);
  await munch(2); await wait(calm.matches ? 900 : 250); if (turn !== G.turn) return;
  // 화면 가득하던 장면이 그대로 줄어들어 사진 한 장이 된다
  const f = film(), b = cardBox(), s = f.k / b.k; $('crowd').replaceChildren(); drawCard(); mode('end'); drawTitle();
  if (!calm.matches) $('card').animate([{ transform: `translate(${f.x - b.x}px,${f.y - b.y}px) scale(${s})` }, { transform: 'translate(0,6px) scale(.97)', offset: .75 }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.4,0,.3,1)' });
  pop($('title'), 420); await wait(calm.matches ? 50 : 480); if (turn !== G.turn) return;
  sfx.play('cheer', { variant: 0 }); confetti(R.w / 2, b.y + b.h * .45, 26, R.w * .6);
  friends().forEach((i, j) => setTimeout(() => { if (turn !== G.turn) return; $('crowd').append(i); pop(i, 300); }, j * 110));
  G.last = G.found; G.busy = false; await wait(1300); if (turn === G.turn && app.dataset.mode === 'end') munch(2);
}

// ---------- 시작과 다시 하기
async function begin() {
  if (G.busy) return; G.busy = true; const turn = ++G.turn;
  Object.assign(G, { found: [], round: 0, target: 0, at: -1, goal: 0 }); calling = false;
  const first = app.dataset.mode === 'home'; if (first) { shout(); [...$('crowd').children].forEach((i, j) => hop(i, { up: 20, times: 2, delay: 180 + j * 60 })); setTimeout(() => sfx.play('answer'), 250); }
  try { await Promise.all([many(Object.keys(PICS).map(n => 's' + two(n))), wait(first ? 1000 : 120)]); } catch (e) { G.busy = false; return fail(e); }
  if (turn !== G.turn) return;
  layRoad(); pace(36); $('board').style.opacity = ''; mode('play'); drawMega(); drawLine(); $('board').replaceChildren();
  // 처음 찾을 리하는 길이 펼쳐진 뒤에 알려 준다
  await wait(calm.matches ? 50 : 520); if (turn !== G.turn) return;
  next(); many([...ALL.map(n => 'b' + two(n)), ...runNames, 'gim']).catch(() => { /* 필요할 때 다시 읽고, 그때도 안 되면 알린다 */ });
}
$('mega').onclick = () => app.dataset.mode === 'home' ? begin() : call();
$('again').onclick = begin;
$('gim').addEventListener('pointerdown', shake); $('gim').onclick = e => { if (!e.detail) shake(); };   // 키보드로도 흔들 수 있게
$('home').onclick = () => location.assign(HOME);
$('sheet').addEventListener('pointerdown', tap);
app.addEventListener('pointerdown', e => { if (app.dataset.mode !== 'end' || e.target.closest('button')) return; const all = [...$('crowd').children].reverse(), r = app.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, i = all.find(q => q && x > q.offsetLeft && x < q.offsetLeft + q.offsetWidth && y > q.offsetTop && y < q.offsetTop + q.offsetHeight); if (i) { hop(i, { up: 18 }); sfx.play('answer', { force: .5 }); } else if (e.target.closest('#card')) munch(2); });
for (const t of ['pointerdown', 'pointerup', 'touchend', 'click']) addEventListener(t, () => sfx.wake(), { capture: true, passive: true });
sfx.buttons(document, '#mega, #gim');

drawAll();
new ResizeObserver(() => drawAll()).observe(app);
many(CROWD.map(c => 'b' + two(c[0]))).catch(fail);
many(Object.keys(PICS).map(n => 's' + two(n))).catch(() => { /* 부르기를 누를 때 다시 확인한다 */ });
