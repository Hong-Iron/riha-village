/* 말랑 볼 화면. 사진을 누르고 당기는 계산은 engine.js, 색종이 조각은 paper.js 가 맡는다. */
'use strict';
const $ = id => document.getElementById(id), P = window.Paper;
const fromSounds = new URLSearchParams(location.search).has('sound');   // 소리 고르는 화면에서 왔으면 그리로 돌아간다
const HOME = fromSounds ? 'sounds.html' : '../';                       // 리하 마을 허브 주소. 이어지면 여기에 적는다.
const HINT = { '볼·배': '볼도 배도 당겨요', '전신': '팔도 다리도 당겨요' };
const app = $('app'), query = new URLSearchParams(location.search);

// 사진이 안 뜰 때 빈 화면 대신 이유를 보여 준다
function fail(msg) { ask({ title: '사진이 안 떠요', text: msg, buttons: [['다시 열기', () => location.reload(), true]] }); }

// ---------- 알림 종이
function ticket(text, main, w) {
  const b = document.createElement('button');
  b.className = 'stk'; b.style.cssText = `width:${w}px;height:50px`;
  b.innerHTML = P.sticker(w, 50, [[P.card(0, 0, w, 50), main ? P.RED : P.WHITE, true]], { label: `<span class="name" style="color:${main ? '#fff' : P.INK}">${text}</span>` });
  return b;
}
let askFrom = null;
function ask({ title, text, buttons }) {
  $('askt').textContent = title; $('askp').textContent = text; $('askb').replaceChildren();
  askFrom = document.activeElement;
  const w = buttons.length > 1 ? 118 : 150;
  for (const [t, f, main] of buttons) { const b = ticket(t, main, w); b.onclick = () => { closeAsk(); f && f(); }; $('askb').append(b); }
  $('ask').hidden = false; drawAsk();
  $('askb').lastChild.focus({ preventScroll: true });
}
function closeAsk() { $('ask').hidden = true; if (askFrom && askFrom.isConnected) askFrom.focus({ preventScroll: true }); }
function drawAsk() {
  const w = $('sheet').clientWidth, h = $('askin').offsetHeight;
  $('askbg').innerHTML = P.svg(w, h, `<g transform="translate(0 7)">${shape('#dcbf85')}</g>${shape('#fffbf0')}<polygon points="${pts()}" fill="url(#grain)"/>`);
  function pts() { P.reseed(5); return P.card(0, 0, w, h, 4); }
  function shape(c) { return `<polygon points="${pts()}" fill="${c}"/>`; }
}

// ---------- 사진을 화면에 필요한 크기로 줄이고 둘레에 빈 자리를 둔다 (흰 테두리는 engine.js 가 늘어난 모양을 따라 그린다)
function trim(img, full, fit) {
  const q = Math.min(1, fit * Math.min(2, devicePixelRatio || 1) * 1.15 / full.w), w = Math.round(full.w * q), h = Math.round(full.h * q), pad = Math.ceil(w * .04), W = w + pad * 2, H = h + pad * 2;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, pad, pad, w, h);
  const at = (px, py) => [(px * w + pad) / W, (py * h + pad) / H];
  return { image: c, w: W, h: H, pad, src: w, zones: full.zones.map(z => {
    if (z.path) return { name: z.name, r: z.r * w / W, path: z.path.map(p => at(...p)), cut: (z.cut || []).map(p => at(...p)) };
    const [x, y] = at(z.x, z.y); return { name: z.name, x, y, rx: z.rx * w / W, ry: z.ry * h / H, grip: z.grip * w / W };
  }) };
}

// ---------- 자리 잡기: top = 위쪽 글자가 끝나는 곳, ground = 앞쪽 땅이 시작되는 곳
const PLACE = {   // 볼·배 모드: crop = 땅 위로 보일 만큼 (1 = 전부). 그 아래는 앞쪽 땅에 가려져 얼굴과 배가 크게 나온다. wide = 화면 폭의 몇 배까지 키울지, cx = 가운데에 둘 위치
  padding1: { crop: .76 }, belly1: { crop: .76 }, belly2: { crop: .69 }, belly3: { crop: .76 }, body1: { crop: .60, wide: 1.1 }, body2: { crop: .64 }, hanbok1: { crop: .82 }
};
const room = () => { const h = app.clientHeight; return { w: app.clientWidth, h, top: $('top').offsetTop + Math.max(82, $('title').offsetHeight - 2), ground: $('nav').offsetTop - 18 }; };
function spot(s) {
  const r = room(), near = s.group === '볼·배', p = near ? PLACE[s.id] : {}, A = s.h / s.w * (p.crop || 1), foot = near ? r.ground + 16 : r.ground - 12;
  const fit = Math.min(r.w * (p.wide || (near ? 1 : .9)), (foot - r.top - 6) / A);
  return { fit, x: r.w / 2 - fit * (p.cx || .5), y: foot - fit * A };
}

// ---------- 그리기
const DOT = '#cdb183';
function drawChrome() {
  const { w, h, ground } = room(), sc = P.scene(w, h, ground);
  $('back').innerHTML = P.svg(w, h, sc.back); $('front').innerHTML = P.svg(w, h, sc.front);
  P.reseed(21);
  const put = (id, W, H, shapes, o) => { $(id).style.width = W + 'px'; $(id).style.height = H + 'px'; $(id).innerHTML = P.sticker(W, H, shapes, o); };
  // 집 모양: 마을로
  put('home', 62, 70, [[P.pts([[9, 20], [53, 19], [54, 50], [8, 50]]), '#fbe3cf'], [P.pts([[1, 23], [30, 0], [61, 21], [58, 25], [4, 27]]), P.TEAL], [P.card(0, 46, 62, 24), P.WHITE, true]],
    { marks: P.pen('M40 36.500H23M29 30.500l-6 6 6 6', 3.4), label: `<span class="name" style="top:48px">${fromSounds ? '소리' : '마을로'}</span>` });
  drawRec(app.dataset.mode === 'rec');
  P.reseed(33);
  for (const [id, d] of [['prev', 'M30 16L18 26L30 36Z'], ['next', 'M22 16L34 26L22 36Z']])
    put(id, 52, 52, [[P.card(0, 0, 52, 52, 3), P.TEAL]], { marks: `<path d="${d}" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>` });
  drawWhere();
}
function drawRec(on) {
  P.reseed(41);
  const b = $('rec'); b.style.width = '62px'; b.style.height = '70px';
  b.setAttribute('aria-label', on ? '녹화 그만하기' : '녹화 시작');
  b.innerHTML = on
    ? P.sticker(62, 70, [[P.card(0, 0, 62, 70, 3), P.WHITE, true]], { marks: P.piece(P.card(16, 10, 30, 30, 2), P.RED), label: '<span class="name" style="top:46px">그만</span>' })
    // 작은 캠코더: 몸통, 렌즈, 빨간 단추
    : P.sticker(62, 70, [[P.pts([[41, 18], [59, 8], [60, 40], [41, 31]]), P.TEAL], [P.card(2, 2, 43, 46, 3), P.RED], [P.card(0, 46, 62, 24), P.WHITE, true]],
      { marks: P.piece(P.cut(23.5, 24, 10.5, 10.5, 13, .03), P.WHITE, true), label: '<span class="name" style="top:48px">녹화</span>' });
  P.reseed(43);
  $('timer').innerHTML = P.svg(158, 48, [6, 0].map(y => `<g transform="translate(0 ${y})"><polygon points="${(P.reseed(43), P.card(0, 0, 158, 48))}" fill="${y ? P.THICK : P.WHITE}" stroke="${y ? P.THICK : P.WHITE}" stroke-width="10" stroke-linejoin="round"/></g>`).join('') + P.piece((P.reseed(43), P.card(0, 0, 158, 48)), P.RED, true))
    + '<span class="t"><span>녹화 중</span><span class="s">0:00</span></span>';
}
// 모드마다 사진 수만큼 점, 지금 사진은 귤
function drawWhere() {
  const w = Math.max(188, Math.min(260, app.clientWidth - 24 - 104 - 28)), c = w / groups.length, g = groups.indexOf(STAGES[now].group);
  P.reseed(51);
  const bg = P.card(0, 0, w, 52), lit = P.card(c * g + 4, 4, c - 8, 44, 3);
  let dots = '';
  groups.forEach((name, i) => STAGES.filter(s => s.group === name).forEach((s, j, all) => {
    const x = c * (i + .5) + (j - (all.length - 1) / 2) * Math.min(15, (c - 24) / (all.length - 1)), y = 38;
    dots += s === STAGES[now] ? P.piece(P.cut(x, y + .5, 6.5, 6, 11, .03), '#f58a1f') + `<polygon points="${P.pts([[x, y - 5], [x + 3, y - 9], [x + 8, y - 9], [x + 5, y - 5]])}" fill="#4f9a48"/>`
      : P.piece(P.cut(x, y, 3.6, 3.6, 8, .04), DOT);
  }));
  $('where').style.width = w + 'px';
  const base = (c2, y) => `<polygon transform="translate(0 ${y})" points="${bg}" fill="${c2}" stroke="${c2}" stroke-width="10" stroke-linejoin="round"/>`;
  $('where').innerHTML = P.svg(w, 52, `<g style="filter:drop-shadow(0 2px 1px rgba(59,42,30,.26))">${base(P.THICK, 6)}</g>${base(P.WHITE, 0)}${P.piece(bg, P.WHITE, true)}${P.piece(lit, P.BUTTER)}${dots}`) + '<div class="row"></div>';
  groups.forEach((name, i) => {
    const b = document.createElement('button'); b.textContent = name; b.setAttribute('aria-pressed', i === g);
    // 보던 사진 그대로 모드만 바꾼다
    b.onclick = () => { const all = STAGES.filter(s => s.group === name); show(STAGES.indexOf(all.find(s => s.id === STAGES[now].id) || all[0])); }; $('where').lastChild.append(b);
    $('where').lastChild.append(b);
  });
}
// 제목을 먼저 넣어야 사진 자리를 잴 수 있다
const title = [['말', P.RED, -5, 1], ['랑', P.RED, 4, -1], [' '], ['볼', P.TEAL, -3, 1]];
document.querySelector('#title h1').innerHTML = P.logo(title);
document.querySelector('#rtitle h2').innerHTML = P.logo([['영', P.RED, -4, 1], ['상', P.RED, 3, -1], [' '], ['완', P.TEAL, -3, 1], ['성', P.TEAL, 4, -1]]);

// ---------- 사진 넘기기
const groups = [...new Set(STAGES.map(s => s.group))];
let now = 0, turn = 0, engine;
function readImage(src, name) {
  return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('사진을 읽지 못했어요: ' + name)); i.src = src; });
}
// 오려 둔 사진. 넘길 때마다 새로 오리면 그 순간 화면과 녹화가 멈춘다
const ready = new Map(), key = s => s.group + s.id + '@' + Math.round(spot(s).fit);
async function prepare(s) { const k = key(s), c = trim(await readImage(s.src, s.id), s, spot(s).fit); ready.set(k, c); return c; }
let idle = 0;
function prepareRest() {
  clearTimeout(idle);
  idle = setTimeout(async () => {
    if (engine.grabs.size || app.dataset.mode === 'rec') return prepareRest();   // 만지거나 녹화하는 동안은 쉰다
    const order = STAGES.map((_, j) => STAGES[(now + j) % STAGES.length]), next = order.map(t => ({ ...PHOTOS[t.id], ...t })).find(s => !ready.has(key(s)));
    for (const k of [...ready.keys()]) if (!STAGES.some(t => k === key({ ...PHOTOS[t.id], ...t }))) ready.delete(k);   // 화면 크기가 바뀌어 못 쓰는 것
    if (next) { try { await prepare(next); } catch (_) { return; } prepareRest(); }
  }, 120);
}
async function show(i) {
  now = (i + STAGES.length) % STAGES.length;
  const mine = ++turn, st = STAGES[now], s = { ...PHOTOS[st.id], ...st }, same = STAGES.filter(t => t.group === st.group);
  drawWhere(); $('hint').textContent = HINT[st.group];
  $('say').textContent = `${st.group} ${same.indexOf(st) + 1} / ${same.length}`;
  try {
    const cutout = ready.get(key(s)) || await prepare(s);
    if (mine !== turn) return;
    await engine.load({ id: s.id, ...cutout, place: () => { const p = spot(s), k = p.fit / cutout.src; return { fit: cutout.w * k, x: p.x - cutout.pad * k, y: p.y - cutout.pad * k }; } });
    prepareRest();
  } catch (e) { if (mine === turn) fail(e.message); }
}
// 화살표는 지금 모드 안에서만 넘긴다
function flip(d) { const all = STAGES.filter(s => s.group === STAGES[now].group); show(STAGES.indexOf(all[(all.indexOf(STAGES[now]) + d + all.length) % all.length])); }
$('prev').onclick = () => flip(-1);
$('next').onclick = () => flip(1);
$('home').onclick = () => HOME ? location.assign(HOME)
  : ask({ title: '마을 가는 길은 준비 중', text: '리하 마을 화면과 아직 이어지지 않았어요.', buttons: [['확인', null, true]] });

// ---------- 녹화 흐름
let recorder = null, began = 0, tick = 0, clip = null, saved = false, starting = false;
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const canRecord = () => query.get('show') !== 'unsupported' && PlayRecorder.supported();
function mode(m) { app.dataset.mode = m; $('result').hidden = m !== 'result'; }
async function startRec() {
  if (starting) return;
  if (!canRecord()) return ask({ title: '여기서는 녹화가 안 돼요', text: '아이폰은 Safari,\n안드로이드는 Chrome\n최신 버전으로 열어 주세요.\n놀이는 그대로 할 수 있어요.', buttons: [['확인', null, true]] });
  starting = true; dropClip();
  try {
    const { w, ground } = room();
    recorder = recorder || new PlayRecorder(engine, $('stage'));
    sfx.play('rec', { variant: 0 });
    // 게임 소리는 마이크 없이 바로 영상에 담는다
    await recorder.start({ back: $('back').innerHTML, front: $('front').innerHTML, logo: document.querySelector('#title .logo'), app, w, h: Math.round(ground + 44), audio: sfx.stream() });
  } catch (e) { console.error(e); starting = false; return recFailed(); }
  starting = false; began = performance.now(); mode('rec'); drawRec(true);
  recorder.done.catch(e => { console.error(e); if (app.dataset.mode === 'rec') recFailed(); });
  tick = setInterval(() => {
    const s = (performance.now() - began) / 1000; document.querySelector('#timer .s').textContent = clock(s);
    if (s >= PlayRecorder.LIMIT) stopRec('1분이 다 돼서 멈췄어요');
  }, 200);
}
async function stopRec(why) {
  if (app.dataset.mode !== 'rec' || !tick) return;
  clearInterval(tick); tick = 0; sfx.play('rec', { variant: 1 });
  const short = 1000 - (performance.now() - began); if (short > 0) await new Promise(r => setTimeout(r, short));   // 너무 짧으면 빈 영상이 된다
  try { clip = await recorder.stop(); } catch (e) { console.error(e); return recFailed(); }
  clip.url = URL.createObjectURL(clip.blob); clip.file = makeFile(clip); saved = false;
  drawRec(false); mode('result'); drawResult(); note(why || '');
}
function recFailed() {
  clearInterval(tick); tick = 0; if (engine) engine.onframe = null; mode('play'); drawRec(false);
  ask({ title: '녹화가 멈췄어요', text: '영상을 만들지 못했어요.\n다시 찍어 볼까요?', buttons: [['그만두기'], ['다시 찍기', startRec, true]] });
}
function dropClip() { if (clip) { URL.revokeObjectURL(clip.url); clip = null; } $('clip').replaceChildren(); film = null; }
$('rec').onclick = () => app.dataset.mode === 'rec' ? stopRec() : startRec();
// 다른 앱으로 넘어가면 화면이 멈추므로 거기까지만 담는다
document.addEventListener('visibilitychange', () => { if (document.hidden) stopRec('화면을 벗어나서 멈췄어요'); });

let film = null;   // 결과 화면의 <video>
function drawResult() {
  const { w, h } = room();
  // 액자를 올려 둘 색종이 책상: 뒤 풍경이 영상 속 풍경과 겹쳐 보이지 않게 한다
  P.reseed(91);
  $('desk').innerHTML = P.svg(w, h, `<rect x="-900" y="-100" width="${w + 1800}" height="${h + 200}" fill="#a9cfc4"/><rect x="-900" y="-100" width="${w + 1800}" height="${h + 200}" fill="url(#grain)"/>`) + $('front').innerHTML;
  P.reseed(71);
  for (const [id, t, main] of [['again', '다시 찍기', false], ['save', '저장하기', true]]) {
    const W = Math.min(168, (w - 42) / 2), b = $(id), x = W - 24, c = main ? '#fff' : P.RED, d = main ? P.RED : '#fff';
    b.style.width = W + 'px'; b.style.height = '52px';
    b.innerHTML = P.sticker(W, 52, [[P.card(0, 0, W, 52), main ? P.RED : P.WHITE, true]], {
      marks: `<circle cx="${x}" cy="26" r="13" fill="${c}"/>` + (main ? P.pen(`M${x} 19v12M${x - 5} 26.500l5 5 5 -5`, 3, d) : `<circle cx="${x}" cy="26" r="5" fill="${d}"/>`),
      label: `<span class="name" style="left:${W > 150 ? 16 : 13}px;color:${main ? '#fff' : P.INK}">${t}</span>` });
  }
  P.reseed(81);
  $('close').style.cssText = 'width:52px;height:52px';
  $('close').innerHTML = P.sticker(52, 52, [[P.card(0, 0, 52, 52, 3), P.WHITE, true]], { marks: P.pen('M18 18L34 34M34 18L18 34', 4.5) });
  const top = $('rtitle').offsetTop + 76, bottom = $('acts').offsetTop - 20;
  const bar = 54, H = bottom - top, ch = H - 10 - bar, cw = Math.min(w - 56, ch * clip.ratio), chh = cw / clip.ratio;
  const fw = cw + 20, fh = chh + 10 + bar, f = $('frame');
  f.style.cssText = `width:${fw}px;height:${fh}px;left:${(w - fw) / 2}px;top:${top + (H - fh) / 2}px`;
  P.reseed(61); const edge = P.card(0, 0, fw, fh, 3);
  $('paper').innerHTML = P.svg(fw, fh, `<polygon points="${edge}" transform="translate(0 7)" fill="${P.THICK}" style="filter:drop-shadow(0 2px 2px rgba(59,42,30,.3))"/><polygon points="${edge}" fill="#fff"/><polygon points="${edge}" fill="url(#grainsoft)"/>`);
  $('clip').style.cssText = `width:${cw}px;height:${chh}px`;
  if (!film) {
    film = document.createElement('video'); film.playsInline = true; film.preload = 'auto'; film.poster = clip.poster; film.src = clip.url;
    film.onplay = film.onpause = film.onended = drawPlay; film.onclick = () => $('play').click();
    film.onerror = () => { if (film && clip) note('이 영상은 여기서 볼 수 없어요'); };
    $('clip').replaceChildren(film);
  }
  drawPlay();
}
function drawPlay() {
  const on = film && !film.paused && !film.ended;
  $('play').innerHTML = P.svg(36, 36, `<circle cx="18" cy="18" r="17" fill="${P.RED}"/>` + (on ? '<path d="M13.500 12v12M22.500 12v12" stroke="#fff" stroke-width="4.500" stroke-linecap="round"/>' : '<path d="M14.500 11.500L25 18L14.500 24.500Z" fill="#fff" stroke="#fff" stroke-width="2.500" stroke-linejoin="round"/>'));
  $('play').setAttribute('aria-label', on ? '잠깐 멈춤' : '다시 보기'); $('dur').textContent = clock(Math.round(clip ? clip.sec : 0));
  if (on) requestAnimationFrame(function move() { if (!film || film.paused) return; $('track').firstChild.style.transform = `scaleX(${Math.min(1, film.currentTime / clip.sec)})`; requestAnimationFrame(move); });
  else if (!film || film.ended) $('track').firstChild.style.transform = '';
}
$('play').onclick = () => { if (!film) return; if (film.paused || film.ended) film.play().catch(e => { console.error(e); note('다시 한번 눌러 주세요'); }); else film.pause(); };
const note = t => { $('rnote').textContent = t || ''; };

// 저장: 아이폰은 공유 창의 '비디오 저장'으로 사진 앱에, 그 밖에는 파일로 내려받는다
const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function makeFile({ blob, mime, ext }) {
  const d = new Date(), z = n => String(n).padStart(2, '0');
  return new File([blob], `말랑볼-${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.${ext}`, { type: mime });
}
async function save() {
  if (!clip) return;
  const files = [clip.file];
  if (iOS && navigator.canShare && navigator.canShare({ files })) {
    try { await navigator.share({ files }); saved = true; note('영상을 내보냈어요'); }
    catch (e) { if (e.name === 'AbortError') note("공유 창에서 '비디오 저장'을 눌러요"); else { console.error(e); note('저장하지 못했어요. 다시 눌러 주세요'); } }
    return;
  }
  try {
    const a = document.createElement('a'); a.href = clip.url; a.download = clip.file.name; document.body.append(a); a.click(); a.remove();
    saved = true; note('내려받은 파일에 있어요');
  } catch (e) { console.error(e); note('저장하지 못했어요. 다시 눌러 주세요'); }
}
function leave(then, yes) {
  if (film) film.pause();
  if (saved) return then();
  ask({ title: '아직 저장 안 했어요', text: '그냥 나가면 이 영상은 사라져요.', buttons: [[yes, then], ['그대로 두기', null, true]] });
}
$('again').onclick = () => leave(() => { mode('play'); startRec(); }, '다시 찍기');
$('close').onclick = () => leave(() => { dropClip(); mode('play'); }, '나가기');
$('save').onclick = save;

// ---------- 소리: sounds.html 에서 고른 것을 쓴다
let picks = {}; try { picks = JSON.parse(localStorage.getItem('riha-sfx-3')) || {}; } catch (_) { /* 저장을 막아 둔 브라우저 */ }
const sfx = window.sfx = new Sfx(picks);
sfx.buttons(document, '#rec');

// ---------- 시작
addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('ask').hidden) return closeAsk();
  if (!$('ask').hidden || app.dataset.mode === 'result') return;
  // ←·→: 사진 넘기기, 1~9: 바로 가기, D: 격자 보기
  if (e.key === 'ArrowLeft') flip(-1);
  if (e.key === 'ArrowRight') flip(1);
  if (STAGES[e.key - 1]) show(e.key - 1);
  if (e.code === 'KeyD') engine.debug = !engine.debug;
});
drawChrome();
if (!window.PHOTOS || !window.SquishyEngine) fail('사진 파일을 불러오지 못했어요. 주소로 다시 열어 주세요.');
else {
  try { engine = window.engine = new SquishyEngine($('stage'), { edge: 6 }); } catch (e) { fail(e.message); }
  if (engine) {
    sfx.attach(engine);
    new ResizeObserver(() => { drawChrome(); if (app.dataset.mode === 'result') drawResult(); if (!$('ask').hidden) drawAsk(); }).observe(app);
    show((+query.get('photo') || 1) - 1).then(() => {
      // 모양 확인용: ?show=fail | unsupported
      if (query.get('show') === 'fail') recFailed();
      if (query.get('show') === 'unsupported') startRec();
    });
  }
}
