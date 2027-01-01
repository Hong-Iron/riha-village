/* 낮잠 4시간: 리하가 자는 동안 튀어나오는 소리를 톡 눌러 재운다. 지는 일은 없고, 놓치면 리하가 잠깐 뒤척인다. */
'use strict';
const HOME = '../';
const $ = id => document.getElementById(id), P = window.Paper, A = window.Art, app = $('app');
const query = new URLSearchParams(location.search), FAST = +query.get('fast') || 1;   // ?fast=6 : 확인용 빨리 감기
const keep = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (_) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* 저장을 막아 둔 브라우저 */ } } };
const pick = a => a[Math.floor(Math.random() * a.length)], clamp = (a, v, b) => Math.max(a, Math.min(b, v));

// 한 시간마다 한 단계. sec = 그 시간이 흐르는 실제 초, gap = 소리 사이, live = 한꺼번에 나는 수, stay = 리하가 뒤척이기까지
const HOURS = [
  { sec: 13, gap: 2.1, live: 1, stay: 5.2, add: ['bell', 'dog'], sky: '#fffbf0', dusk: 0 },
  { sec: 15, gap: 1.7, live: 2, stay: 4.8, add: ['bird', 'alarm'], sky: '#fff1cf', dusk: .05 },
  { sec: 17, gap: 1.45, live: 2, stay: 4.5, add: ['vac', 'car'], sky: '#ffe3b6', dusk: .12 },
  { sec: 18, gap: 1.15, live: 3, stay: 4.2, add: ['bug'], sky: '#ffcf9f', dusk: .22 }
];
// taps = 몇 번 눌러야 자는지, row = 리하 위/아래, every = 소리를 되풀이하는 간격(초)
const KIND = {
  bell: { taps: 1, every: 1.7 }, dog: { taps: 1, every: 1.05 }, bird: { taps: 1, every: 1.2, row: 'up', move: 'hop' }, alarm: { taps: 1, every: 1.4 },
  vac: { taps: 2, every: 1.3, row: 'down', move: 'slide', softer: '위잉' }, car: { taps: 1, every: 1.3, row: 'down', move: 'slide' }, bug: { taps: 1, every: 1.2, row: 'up', move: 'buzz' }
};

// ---------- 소리와 저장된 것
const sfx = window.sfx = new Sfx(keep.get('riha-nap-mute', false));
let seen = keep.get('riha-nap-dreams', []);
for (const t of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => sfx.wake(), { capture: true, passive: true });
document.addEventListener('click', e => { if (e.target.closest('button.stk')) sfx.play('button'); });

// ---------- 종이 한 장 (꿈 모음, 알림)
let from = null;
function ask(title, body, button, then) {
  $('askt').textContent = title; $('askp').innerHTML = body; from = document.activeElement;
  const b = document.createElement('button'); b.className = 'stk'; b.style.cssText = 'width:150px;height:50px'; P.reseed(3);
  b.innerHTML = P.sticker(150, 50, [[P.card(0, 0, 150, 50), P.RED, true]], { label: `<span class="name" style="color:#fff">${button}</span>` });
  b.onclick = () => { $('ask').hidden = true; if (from && from.isConnected) from.focus({ preventScroll: true }); then && then(); };
  $('askb').replaceChildren(b); $('ask').hidden = false; drawAsk(); b.focus({ preventScroll: true });
}
function drawAsk() {
  const w = $('sheet').clientWidth, h = $('askin').offsetHeight; P.reseed(5); const p = P.card(0, 0, w, h, 4);
  $('askbg').innerHTML = P.svg(w, h, `<polygon points="${p}" transform="translate(0 7)" fill="${P.THICK}"/><polygon points="${p}" fill="${P.CREAM}"/><polygon points="${p}" fill="url(#grain)"/>`);
}
function album() {
  ask(`꿈 모음 ${seen.length}/${A.DREAMS.length}`, '<div class="grid">' + A.DREAMS.map(d => { const on = seen.includes(d.id); return `<div>${A.dream(d, 56, !on)}${on ? d.name : '?'}</div>`; }).join('') + '</div>', '닫기');
}
// 사진이 안 뜰 때 빈 화면 대신 이유를 보여 준다
function fail(msg) { ask('사진이 안 떠요', msg, '다시 열기', () => location.reload()); }

// ---------- 자리 잡기
let R = {};
function measure() {
  const w = app.clientWidth, h = app.clientHeight, top = $('top').offsetTop + 84, ground = $('tray').offsetTop - 18, room = ground - top;
  const bw = Math.min(w - 4, room * .92), bh = bw * 570 / 936, k = clamp(.8, Math.min(w / 390, room / 500), 1.12);
  const by = top + (room - bh) / 2;
  return { w, h, top, ground, room, bw, bh, bx: (w - bw) / 2, by, k, far: by + bh * .1 };   // far = 먼 언덕이 시작되는 높이
}
function draw() {
  R = measure(); const { w, h, ground, bw, bh, bx, by } = R, mode = app.dataset.mode;
  $('sky').innerHTML = P.svg(w, h, `<rect x="-900" y="-300" width="${w + 1800}" height="${h + 900}" fill="${HOURS[clamp(0, hour(), 3)].sky}"/><rect x="-900" y="-300" width="${w + 1800}" height="${h + 900}" fill="url(#grain)"/>`);
  $('hills').innerHTML = A.hills(w, h, ground, R.far); $('ground').innerHTML = A.ground(w, h, ground); $('sun').innerHTML = A.sun(); moveSun();
  // 첫 화면은 제목 자리를 빼고 남은 곳 가운데에 리하를 둔다
  let y = by;
  if (mode === 'title') {
    const big = clamp(58, h * .1, 88); $('title').style.setProperty('--big', big + 'px'); $('title').style.top = `calc(var(--sat) + ${h < 700 ? 12 : 26}px)`;
    const end = $('title').offsetTop + $('title').offsetHeight + 4; y = end + (ground - end - bh) / 2;
  }
  $('bed').style.cssText = `left:${bx}px;top:${y}px;width:${bw}px;height:${bh}px`;
  const mw = Math.min(w - 20, bw), mh = bh * .86; $('mat').innerHTML = A.mat(mw, mh); $('mat').style.cssText = `left:${(bw - mw) / 2}px;top:${bh * .24}px`;
  P.reseed(21);
  const put = (id, W, H, shapes, o) => { $(id).style.width = W + 'px'; $(id).style.height = H + 'px'; $(id).innerHTML = P.sticker(W, H, shapes, o); };
  put('home', 62, 70, [[P.pts([[9, 20], [53, 19], [54, 50], [8, 50]]), '#fbe3cf'], [P.pts([[1, 23], [30, 0], [61, 21], [58, 25], [4, 27]]), P.TEAL], [P.card(0, 46, 62, 24), P.WHITE, true]],
    { marks: P.pen('M40 36.500H23M29 30.500l-6 6 6 6', 3.4), label: '<span class="name" style="top:48px">마을로</span>' });
  drawMute(); drawTray(); drawActs(); drawClock(true); if (mode === 'title') drawDemo(y);
  if (mode === 'end') drawEnd();
  if (!$('ask').hidden) drawAsk();
}
// 첫 화면: 소리 사물 두 개가 기웃거린다. 눌러도 바로 시작
function drawDemo(y) {
  const k = R.k * .92, w = 150 * k, h = 124 * k, end = $('title').offsetTop + $('title').offsetHeight, low = Math.min(R.ground - h + 14, y + R.bh * .84);
  const foot = y + R.bh * .05, q = Math.min(k, (foot - end + 12) / 124);   // 초인종은 제목과 발 사이에 들어갈 만큼만 크게
  $('noises').replaceChildren(...[['dog', 8, low, k], ['alarm', R.w - w - 8, low + Math.min(10, R.ground - h + 14 - low), k], ...(q > .55 ? [['bell', R.w - 150 * q - 14, foot - 124 * q, q]] : [])].map(([id, x, t, k]) => {
    const w = 150 * k, h = 124 * k;
    const b = document.createElement('button'); b.className = 'noise demo'; b.style.cssText = `left:${x}px;top:${t}px;width:${w}px;height:${h}px`; b.setAttribute('aria-label', '재우기 시작');
    b.innerHTML = `<div class="sh">${A.noise(id, k)}</div>`; b.onclick = start; return b;
  }));
}
function drawMute() {
  const on = !sfx.muted, b = $('mute'); P.reseed(27); b.style.cssText = 'width:62px;height:70px'; b.setAttribute('aria-label', on ? '소리 끄기' : '소리 켜기'); b.setAttribute('aria-pressed', on);
  b.innerHTML = P.sticker(62, 70, [[P.pts([[6, 16], [18, 15], [36, 1], [37, 45], [18, 32], [6, 32]]), on ? P.RED : '#b9a88c'], [P.card(0, 46, 62, 24), P.WHITE, true]],
    { marks: on ? P.pen('M44 15q5 8 0 16M50 8q10 15 0 30', 3.6) : P.pen('M45 16l12 14M57 16L45 30', 3.8), label: `<span class="name" style="top:48px">${on ? '소리' : '조용'}</span>` });
}
function drawActs() {
  const end = app.dataset.mode === 'end', W = Math.min(196, (R.w - 52) * .56), V = Math.min(150, R.w - 52 - W); P.reseed(33);
  for (const [id, t, w, main] of [['album', '꿈 모음', V, false], ['go', end ? '또 재우기' : '재우기', W, true]]) {
    const b = $(id), x = w - 28; b.style.width = w + 'px'; b.style.height = '56px';
    b.innerHTML = P.sticker(w, 56, [[P.card(0, 0, w, 56), main ? P.RED : P.WHITE, true]], {
      marks: main ? `<circle cx="${x}" cy="28" r="15" fill="#fff"/>` + (end ? P.pen(`M${x + 6} 24a7 7 0 1 0 1 6M${x + 7} 19v5.500h-5.500`, 3, P.RED) : `<path d="M${x - 5} 20.500L${x + 8} 28L${x - 5} 35.500Z" fill="${P.RED}" stroke="${P.RED}" stroke-width="2.500" stroke-linejoin="round"/>`)
        : `<g transform="translate(${x - 21} 7)">${A.dream(A.DREAMS[7], 42)}</g>`,
      label: `<span class="name" style="left:${main ? 20 : 14}px;color:${main ? '#fff' : P.INK}">${t}</span>` });
  }
}

// ---------- 놀이 상태
let S = null;   // { min, spawn, gap, stir, pause, hushed, got:[꿈], queue:[새로 나올 소리] }
const live = new Set(), hour = () => S ? Math.min(3, Math.floor(S.min / 60)) : 0;
const MODE = m => { app.dataset.mode = m; };

// 시계
let shown = '';
function drawClock(force) {
  const m = S ? Math.floor(S.min) : 0, t = Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); if (t === shown && !force) return; shown = t;
  const col = [P.RED, P.INK, P.TEAL, P.TEAL], rot = [-3, 0, 2, -2];
  const row = top => `<span class="${top ? 'lt' : 'lb'}">` + [...t].map((c, i) => `<i class="${i === 1 ? 'c' : ''}" style="color:${top ? col[i] : '#fff'};transform:rotate(${rot[i]}deg)">${c}${top ? `<b>${c}</b>` : ''}</i>`).join('') + '</span>';
  $('clock').innerHTML = `<span class="logo">${row(false)}${row(true)}</span>`;
}
function moveSun() {
  const title = app.dataset.mode === 'title', u = S && !title ? S.min / 240 : 0, hi = Math.max(R.top + 48, R.far - 130), lo = R.far + 22;
  $('sun').style.transform = title ? `translate(${R.w * .47}px, ${R.far + 24}px)` : `translate(${R.w * (.17 + .66 * u)}px, ${hi + (lo - hi) * u * u}px)`;
  const H = HOURS[hour()], r = $('sky').querySelector('rect'); r.setAttribute('style', `fill:${H.sky}`); $('dusk').style.opacity = H.dusk;
}

// 꿈 줄: 한 시간에 하나씩 찬다
function drawTray(fresh = -1) {
  const w = R.w - 34, c = w / 4; P.reseed(61); const bg = [[P.card(0, 0, w, 82, 3), P.CREAM, true]]; let s = '', html = '';
  for (let i = 0; i < 4; i++) {
    const x = c * (i + .5), d = S && S.got[i]; s += `<polygon points="${P.cut(x, 31, 25, 23, 13, .04)}" fill="${d ? '#dcecf2' : '#f0e2bf'}"/>`;
    if (!d) s += P.pen(`M${x - 8} 26h7l-7 9h7M${x + 3} 22h5l-5 7h5`, 2.6, '#cdb183');
    html += `${d ? `<div class="slot${i === fresh ? ' new' : ''}" style="left:${x - 27}px">${A.dream(d, 54)}</div>` : ''}<span style="left:${x - c / 2}px;width:${c}px">${i + 1}시간</span>`;
  }
  $('tray').innerHTML = P.svg(w, 82, `<g transform="translate(0 6)" style="filter:drop-shadow(0 2px 1px rgba(59,42,30,.26))">${A.edge(bg, P.THICK, 5)}</g>${A.edge(bg, '#fff', 5)}${P.piece(...bg[0])}${s}`) + html;
}

// ---------- 리하: 자는 장면 7 을 기본으로, 실제로 팔을 젓는 장면(6·5·4)과 고개를 돌리는 장면(8~11)
const FRAMES = [7, 4, 5, 6, 8, 9, 10, 11], img = {};
let face = 0, turnT = 0;
function show(n) { if (face === n) return; if (img[face]) img[face].className = ''; face = n; img[n].className = 'on'; }
function act(list, ms, then) { clearInterval(turnT); let i = 0; show(list[0]); turnT = setInterval(() => { if (++i < list.length) return show(list[i]); clearInterval(turnT); turnT = 0; then && then(); }, ms); }
const TURNS = [[6, 5, 4, 4, 5, 4, 4, 5, 6, 7], [8, 9, 10, 11, 11, 11, 10, 9, 8, 7]];
let side = 0;
function stir() {
  if (S.stir > 0) return;
  S.stir = 1.7; $('bed').classList.add('stir'); sfx.play('stir'); tag('으응…', R.bx + R.bw * .2, +$('bed').offsetTop + R.bh * .2, '#fff', P.INK, true);
  $('clock').classList.remove('hold'); void $('clock').offsetWidth; $('clock').classList.add('hold');
  act(TURNS[side++ % 2], 130, () => $('bed').classList.remove('stir'));
}
function tag(text, x, y, fill, ink, long) {
  const e = document.createElement('div'); e.className = 'tag' + (long ? ' long' : ''); e.innerHTML = A.tag(text, fill, ink);
  const half = text.length * 10.5 + 16; e.style.left = clamp(half, x, R.w - half) + 'px'; e.style.top = y + 'px'; $('tags').append(e); setTimeout(() => e.remove(), long ? 1700 : 950);
}
$('pat').addEventListener('pointerdown', e => patted(e.clientX - app.getBoundingClientRect().left, e.clientY - app.getBoundingClientRect().top));
$('pat').addEventListener('click', e => { if (e.detail === 0) patted(R.w / 2, $('bed').offsetTop + R.bh / 2); });   // 키보드
let patAt = 0;
function patted(x, y) {
  if (app.dataset.mode === 'title') return start();
  if (app.dataset.mode === 'wake') return wakeUp();
  if (app.dataset.mode !== 'play' || performance.now() - patAt < 180) return; patAt = performance.now();
  sfx.play('pat'); tag('토닥', x, y - 26, '#a9cdea', P.INK); if (S.stir > .5) S.stir = .5;
}

// ---------- 소리 스티커
function spot(kind, w, h) {
  const up = kind.row ? kind.row === 'up' : Math.random() < .5, bedTop = R.by, bedEnd = R.by + R.bh;
  const ys = up ? [R.top + 2, Math.max(R.top + 2, bedTop + R.bh * .16 - h)] : [Math.min(R.ground - h - 2, bedEnd - R.bh * .12), R.ground - h - 2];
  const pad = kind.move === 'slide' ? w * .36 + 4 : kind.move === 'buzz' ? 26 : 8;
  let best = null;
  for (let i = 0; i < 24; i++) {
    const x = pad + Math.random() * (R.w - w - pad * 2); let y = ys[0] + Math.random() * Math.max(0, ys[1] - ys[0]);
    // 들어 올린 손과 발은 가리지 않는다
    if (up) for (const [a, b, c] of [[.2, .37, .02], [.66, .78, .1]]) if (x < R.bx + R.bw * b && x + w * .66 > R.bx + R.bw * a) y = Math.max(ys[0], Math.min(y, bedTop + R.bh * c - h));
    let d = 999; for (const n of live) d = Math.min(d, Math.max(Math.abs(n.x - x) / w, Math.abs(n.y - y) / h));
    if (last) d = Math.min(d, .25 + Math.hypot(last.x - x, last.y - y) / w);
    if (!best || d > best.d) best = { x, y, d }; if (d > 1.15) break;
  }
  return best;
}
let last = null;
function spawn(id, wait) {
  const kind = KIND[id], k = R.k, w = 150 * k, h = 124 * k; let p = spot(kind, w, h);
  if (p.d < .95 && live.size) return false;   // 겹칠 자리면 다음에
  const b = document.createElement('button'); b.className = 'noise ' + (kind.move || ''); b.style.cssText = `left:${p.x}px;top:${p.y}px;width:${w}px;height:${h}px`;
  b.setAttribute('aria-label', A.WORDS[id][0] + ' 소리 재우기'); b.innerHTML = `<div class="mv"><div class="in"><div class="sh">${A.noise(id, k)}</div></div></div>`;
  const n = { id, kind, b, x: p.x, y: p.y, t: 0, stay: HOURS[hour()].stay, next: 0, left: kind.taps, wait, sound: null }; last = p;
  b.addEventListener('pointerdown', e => { e.preventDefault(); hush(n); }); b.addEventListener('click', e => { if (e.detail === 0) hush(n); });
  live.add(n); $('noises').append(b);
  if (wait) pointAt(p.x + w * .62, p.y + h * .55);
  return true;
}
function hush(n) {
  if (!live.has(n)) return;
  if (--n.left > 0) {   // 큰 소리는 한 번에 안 자고 작아진다
    const w = n.b.querySelector('.word'); w.textContent = n.kind.softer; w.style.fontSize = parseFloat(w.style.fontSize) * .86 + 'px'; n.t = Math.max(0, n.t - 1.5); n.b.classList.remove('mad');
    n.b.classList.remove('poke'); void n.b.offsetWidth; n.b.classList.add('poke'); sfx.play('pat', .8); return;
  }
  live.delete(n); if (n.sound) n.sound.stop(); sfx.play('shh'); S.hushed++; $('hand').hidden = true;
  const box = n.b.getBoundingClientRect(), a = app.getBoundingClientRect(), mv = n.b.querySelector('.word').getBoundingClientRect();
  n.b.classList.add('off'); n.b.querySelector('.word').textContent = ''; tag('쉿', mv.left + mv.width / 2 - a.left, mv.top + mv.height / 2 - a.top, '#fff', P.TEAL);
  setTimeout(() => n.b.remove(), 760); calm();
}
function drop(n) { live.delete(n); if (n.sound) n.sound.stop(); n.b.classList.add('gone'); setTimeout(() => n.b.remove(), 320); }
function pointAt(x, y) { $('hand').innerHTML = A.hand(); $('hand').style.cssText = `left:${x}px;top:${y}px`; $('hand').hidden = false; }
// 소리가 커지면 실눈을 뜨고, 재우면 다시 감는다
function calm() { if (!turnT && S && S.stir <= 0 && app.dataset.mode === 'play') show([...live].some(n => !n.wait && n.t > n.stay * .62) ? 6 : 7); }

// ---------- 흐름: 화면을 그리는 박자와 상관없이 0.05초마다 센다
function start() {
  if (!img[7]) return;
  for (const n of [...live]) { live.delete(n); n.b.remove(); } $('noises').replaceChildren(); $('tags').replaceChildren();
  S = { min: 0, spawn: .7, stir: 0, pause: 0, hushed: 0, got: [], queue: [...HOURS[0].add], breath: 1, first: !keep.get('riha-nap-done', false), lastId: '' };
  last = null; $('end').hidden = true; $('hand').hidden = true; $('dream').hidden = true; clearInterval(turnT); turnT = 0; $('bed').classList.remove('stir'); MODE('play'); show(7); draw(); $('say').textContent = '리하가 낮잠을 자요. 소리를 누르면 조용해져요.';
}
function nextId() {
  if (S.queue.length) return S.queue[0];
  const all = HOURS.slice(0, hour() + 1).flatMap(h => h.add), busy = [...live].map(n => n.id); return pick(all.filter(i => i !== S.lastId && !busy.includes(i)));
}
function tick(dt) {
  if (app.dataset.mode === 'wake') { if ((S.pause -= dt) <= 0) wakeUp(); return; }
  if (app.dataset.mode !== 'play') return;
  if ((S.breath -= dt) <= 0) { S.breath = 3.6; if (!live.size && S.stir <= 0) sfx.play('breath'); }
  if (S.pause > 0) { S.pause -= dt; return; }
  if (S.stir > 0) { S.stir -= dt; if (S.stir <= 0) calm(); }
  const H = HOURS[hour()], h = hour(), waiting = [...live].some(n => n.wait);
  for (const n of [...live]) {
    n.t += dt; const u = n.t / n.stay;
    if ((n.next -= dt) <= 0) { n.next = n.kind.every; n.sound = sfx.play(n.id, n.wait ? .8 : .6 + .5 * Math.min(1, u)); }
    if (n.wait) continue;
    if (u > .62 && !n.b.classList.contains('mad')) { n.b.classList.add('mad'); calm(); }
    if (u >= 1) { drop(n); stir(); }
  }
  if (S.stir <= 0 && !waiting) { S.min += dt * 60 / H.sec; if (S.min >= (h + 1) * 60) { S.min = (h + 1) * 60; drawClock(); moveSun(); return dreamt(h); } drawClock(); moveSun(); }
  const rest = ((h + 1) * 60 - S.min) / 60 * H.sec;
  if ((S.spawn -= dt) <= 0 && !waiting && live.size < H.live && S.stir <= 0 && rest > 1.8) {
    const id = nextId(); if (id && spawn(id, S.first)) { if (S.queue[0] === id) S.queue.shift(); S.lastId = id; S.first = false; S.spawn = H.gap * (.8 + Math.random() * .4); } else S.spawn = .3;
  }
}
/** 한 시간을 잘 자면 꿈을 하나 꾼다. 아직 못 본 꿈이 먼저 나온다 */
function dreamt(h) {
  for (const n of [...live]) drop(n);
  const left = A.DREAMS.filter(d => !S.got.includes(d)), d = pick(left.filter(x => !seen.includes(x.id)).length ? left.filter(x => !seen.includes(x.id)) : left);
  S.got.push(d); d.fresh = !seen.includes(d.id); if (d.fresh) { seen = [...seen, d.id]; keep.set('riha-nap-dreams', seen); }
  S.pause = 2.9; S.spawn = .5; if (h < 3) S.queue = [...HOURS[h + 1].add];
  clearInterval(turnT); turnT = 0; $('bed').classList.remove('stir'); S.stir = 0; show(7);
  const e = $('dream'), x = clamp(8, R.w * .5 - 88, R.w - 184), y = Math.max(R.top, $('bed').offsetTop + R.bh * .12 - 150);
  e.className = ''; e.style.cssText = `left:${x}px;top:${y}px`; e.innerHTML = `${A.cloud()}<div class="pic">${A.dream(d, 80)}</div><span>${d.name} 꿈</span>`; e.hidden = false; sfx.play('dream' + h);
  $('say').textContent = `${h + 1}시간 잤어요. ${d.name} 꿈을 꿔요.`;
  const run = S;
  setTimeout(() => {
    if (run !== S) return; const w = $('tray').offsetWidth / 4, tx = $('tray').offsetLeft + w * (h + .5), ty = $('tray').offsetTop + 31;
    e.classList.add('fly'); e.style.transformOrigin = '88px 60px'; void e.offsetWidth; e.style.transform = `translate(${tx - x - 88}px, ${ty - y - 60}px) scale(.68)`;
  }, 1900 / FAST);
  setTimeout(() => { if (run !== S) return; e.hidden = true; drawTray(h); if (h === 3) ready(); }, 2450 / FAST);
}
/** 4시간을 다 잤다. 이제는 깨워도 된다 */
function ready() {
  MODE('wake'); S.pause = 9; pointAt(R.bx + R.bw * .3, $('bed').offsetTop + R.bh * .62); tag('이제 깨워도 돼요', R.w / 2, Math.max(R.top + 24, $('bed').offsetTop - 34), P.BUTTER, P.INK, true);
  $('say').textContent = '4시간을 다 잤어요. 리하를 눌러서 깨워요.';
}
function wakeUp() {
  if (app.dataset.mode !== 'wake') return; MODE('waking'); $('hand').hidden = true; $('bed').classList.add('stir'); sfx.play('stir', .8);
  act([6, 5, 5, 4, 5, 5, 5, 5], 150, finish);
}
function finish() {
  keep.set('riha-nap-done', true); MODE('end'); $('end').hidden = false; draw(); sfx.play('done'); $('say').textContent = `잘 잤다! 소리 ${S.hushed}개를 재웠어요.`; $('go').focus({ preventScroll: true });
}
function drawEnd() {
  const { w, h } = R, acts = $('acts').offsetTop, dy = acts - 26 - 108, g = dy - 22;
  $('dreams').style.top = dy + 'px'; $('esay').textContent = S ? `소리 ${S.hushed}개를 재웠어요` : '';
  const top = $('etitle').offsetTop + $('etitle').offsetHeight + 46, ih = dy + 14 - top, iw = ih * 632 / 1201, x = clamp(20, w * .5 - iw * .56, w - iw - 20);
  $('wake').style.cssText = `left:${x}px;top:${top}px;width:${iw}px;height:${ih}px`; $('room').innerHTML = A.room(w, h, { x, y: top, w: iw, h: ih }, g);
  const dw = w - 34, c = dw / 4; P.reseed(71); const bg = [[P.card(0, 0, dw, 108, 3), P.CREAM, true]];
  $('dreams').innerHTML = P.svg(dw, 108, `<g transform="translate(0 6)" style="filter:drop-shadow(0 2px 1px rgba(59,42,30,.26))">${A.edge(bg, P.THICK, 5)}</g>${A.edge(bg, '#fff', 5)}${P.piece(...bg[0])}`)
    + S.got.map((d, i) => `<div class="slot" style="left:${c * (i + .5) - 31}px;animation-delay:${.35 + i * .14}s">${A.dream(d, 62)}</div><span style="left:${c * i}px;width:${c}px">${d.name}</span>`).join('');
}

// ---------- 버튼
$('home').onclick = () => location.assign(HOME);
$('mute').onclick = () => { sfx.mute(!sfx.muted); keep.set('riha-nap-mute', sfx.muted); drawMute(); };
$('go').onclick = start; $('album').onclick = album;
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('ask').hidden) $('askb').firstChild.click(); });

// ---------- 시작
document.querySelector('#title h1').innerHTML = P.logo([['낮', P.RED, -5, 1], ['잠', P.RED, 4, -1], [' '], ['4', P.TEAL, -4, 0], ['시', P.TEAL, 3, 1], ['간', P.TEAL, -3, -1]]);
document.querySelector('#etitle h2').innerHTML = P.logo([['잘', P.RED, -4, 1], [' '], ['잤', P.TEAL, 3, -1], ['다', P.TEAL, -3, 1], ['!', P.RED, 6, 0]]);
const load = (src, el = new Image(), tries = 0) => new Promise((ok, no) => {   // 끊기면 세 번까지 다시 받는다
  el.onload = () => ok(el); el.src = src + (tries ? '?again=' + tries : '');
  el.onerror = () => tries < 3 ? setTimeout(() => load(src, el, tries + 1).then(ok, no), 300 * (tries + 1)) : no(new Error(src));
});
draw(); new ResizeObserver(draw).observe(app);
document.fonts && document.fonts.ready.then(draw);
(async () => {
  try {
    const first = await load('img/nap7.webp'); first.alt = '곰돌이 옷을 입고 낮잠 자는 리하'; img[7] = first; $('riha').append(first); show(7);
    await Promise.all([...FRAMES.slice(1).map(async n => { const i = await load(`img/nap${n}.webp`); i.alt = ''; img[n] = i; $('riha').append(i); }), load('img/wake.webp', $('wake'))]);
  } catch (e) { fail('사진을 불러오지 못했어요.\n' + e.message); }
})();
let before = performance.now();
setInterval(() => { const now = performance.now(), dt = Math.min(.1, (now - before) / 1000); before = now; if (!document.hidden && $('ask').hidden) tick(dt * FAST); }, 50);
