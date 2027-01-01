/* 말랑 볼 소리. 음(전자음)을 쓰지 않고 마찰·눌림·잔 알갱이를 쌓아 만든다.
 *
 * 음역대: 살 소리(누르기·당기기·놓기)는 1400Hz 아래, 종이 소리(버튼·녹화)는 1500Hz 위에 둔다.
 * 변주: 누르기·놓기·버튼은 변주 5개를 돌려 쓰고(같은 것 연속 금지) 음높이 ±5%, 크기 ±1.5dB 를 흔든다.
 * 정적: 놓을 때는 당기는 소리를 끊고 25ms 비운 뒤 튕긴다.
 */
(function () {
  'use strict';
  const GAP = .025;
  // ---------- 재료: 음 대신 마찰·눌림·잔 알갱이를 한 점씩 쌓아 만든다
  const rnd = () => Math.random() * 2 - 1, uni = (a, b) => a + (b - a) * Math.random();
  /** 울림통 하나 (2극 공명). r 초 만에 잦아든다 */
  function mode(rate, f, r) { const p = Math.exp(-6.9 / (r * rate)), a = 2 * p * Math.cos(2 * Math.PI * f / rate), b = -p * p; let y1 = 0, y2 = 0; const g = Math.sqrt(1 - p * p) * Math.sin(2 * Math.PI * f / rate) ; return x => { const y = x * g + a * y1 + b * y2; y2 = y1; y1 = y; return y; }; }
  function lowp(rate) { let s1 = 0, s2 = 0; return (x, f) => { const k = 1 - Math.exp(-2 * Math.PI * f / rate); s1 += k * (x - s1); s2 += k * (s1 - s2); return s2; }; }
  function highp(rate, f) { let l = 0, l2 = 0; const k = 1 - Math.exp(-2 * Math.PI * f / rate); return x => { l += k * (x - l); const y = x - l; l2 += k * (y - l2); return y - l2; }; }
  /** 들쭉날쭉한 힘: f Hz 로 흔들리는 0~1 */
  function unsteady(rate, f) { let a = Math.random(), b = Math.random(), t = 0; const n = rate / f; return () => { if ((t += 1) >= n) { t = 0; a = b; b = Math.random(); } const u = t / n; return a + (b - a) * u * u * (3 - 2 * u); }; }
  const hump = (t, a, r) => t < 0 ? 0 : t < a ? Math.sin(t / a * Math.PI / 2) ** 2 : Math.exp(-(t - a) / r);

  /** 살이 눌리는 소리: 넓은 저음 바람 + 몸통 울림 + 살갗이 붙었다 떨어지는 잔소리 */
  function flesh(rate, sec, { a, r, top, body, sticky, k }) {
    const n = Math.round(rate * sec), d = new Float32Array(n), lp = lowp(rate), m = body.map(([f, t]) => mode(rate, f * k, t)), w = mode(rate, uni(780, 980) * k, .006), rough = unsteady(rate, 70);
    for (let i = 0; i < n; i++) {
      const t = i / rate, e = hump(t, a, r), x = rnd();
      let y = lp(x, top * k * (.35 + .65 * e)) * e * (.7 + .6 * rough()) * 2.2;
      for (let j = 0; j < m.length; j++) y += m[j](x * e * e) * body[j][2];
      const drop = Math.random() < sticky * e / rate ? uni(.3, 1) * Math.sign(rnd()) : 0;
      d[i] = y + w(drop) * 5;
    }
    return d;
  }
  /** 종이: 크고 작은 구김이 불규칙하게 튄다 */
  function rustle(rate, sec, { rate0, shape, f, k }) {
    const n = Math.round(rate * sec), d = new Float32Array(n), hp = highp(rate, 1500), ms = [1, 1.37, 1.83, 2.4].map(q => mode(rate, Math.min(f * q * k, rate * .42), uni(.0015, .004)));
    for (let i = 0; i < n; i++) { const e = shape(i / rate); let x = 0; if (Math.random() < rate0 * e / rate) x = Math.sign(rnd()) * Math.min(1, .08 / Math.pow(Math.random() + .02, .8)) * e; x += rnd() * .012 * e; let y = 0; for (const q of ms) y += q(x); d[i] = hp(y); }
    return d;
  }
  /** 두드림: 짧은 잡음 한 번이 여러 울림을 깨운다 */
  function knock(rate, sec, { modes, hit, k, at = [[0, 1]], hp }) {
    const n = Math.round(rate * sec), d = new Float32Array(n), m = modes.map(([f, t]) => mode(rate, f * k, t)), h = hp ? highp(rate, hp) : x => x;
    for (let i = 0; i < n; i++) { const t = i / rate; let x = 0; for (const [t0, v] of at) if (t >= t0 && t < t0 + hit * 6) x += rnd() * v * Math.exp(-(t - t0) / hit); let y = x * .12; for (let j = 0; j < m.length; j++) y += m[j](x) * modes[j][2]; d[i] = h(y); }
    return d;
  }
  /** 작은 물방울·젤리: 공기 방울 하나하나가 울리며 작아진다 (방울이 작을수록 높고 빨리 사라진다) */
  function bubbles(rate, sec, { n, from, to, lo, hi, k, rise = .6 }) {
    const d = new Float32Array(Math.round(rate * sec));
    for (let b = 0; b < n; b++) {
      const f = lo * Math.pow(hi / lo, Math.random() ** 1.6) * k, t0 = uni(from, to), damp = .13 * f / 3 + .0072 * Math.pow(f, 1.5) / 6, v = uni(.25, 1) * Math.pow(lo * k / f, .5); let ph = 0;
      for (let i = Math.round(t0 * rate), t = 0; i < d.length && t < .16; i++, t += 1 / rate) { ph += 2 * Math.PI * f * (1 + rise * damp * .02 * t * 50) / rate; d[i] += Math.sin(ph) * Math.exp(-damp * t) * Math.min(1, t / .0015) * v; }
    }
    return d;
  }
  /** 고무·장갑이 붙었다 미끄러지는 마찰. 간격이 계속 흔들려 한 음으로 들리지 않는다 */
  function rubber(rate, n, { f, rough, top }) {
    const d = new Float32Array(n), m = [[f * 1.9, .006], [f * 3.1, .004], [f * 4.3, .003]].map(x => mode(rate, ...x)), grip = unsteady(rate, 5), u = unsteady(rate, 40), lp = lowp(rate); let next = 0;
    for (let i = 0; i < n; i++) { const g = grip(), e = Math.max(0, g - .25) / .75; let x = rnd() * .03 * (.3 + e); if (i >= next) { x += uni(.5, 1) * e; next = i + rate / (f * (.8 + .5 * g)) * (1 + rough * rnd()); } d[i] = lp(m[0](x) + .8 * m[1](x) + .5 * m[2](x), top) * (.6 + .6 * u()); }
    return d;
  }
  /** 스펀지가 숨을 내쉬고 들이쉬는 바람 */
  function breath(rate, sec, { a, r, top, k }) { const n = Math.round(rate * sec), d = new Float32Array(n), lp = lowp(rate), hp = highp(rate, 260), u = unsteady(rate, 55); for (let i = 0; i < n; i++) { const e = hump(i / rate, a, r); d[i] = hp(lp(rnd(), top * k * (.4 + .6 * e))) * e * (.75 + .5 * u()); } return d; }

  /** 여러 소리를 시간차로 겹친다 */
  function mix(rate, sec, list) { const d = new Float32Array(Math.round(rate * sec)); for (const [src, at, v] of list) { const o = Math.round(at * rate); for (let i = 0; i < src.length && i + o < d.length; i++) d[i + o] += src[i] * v; } return d; }
  /** 계속 이어지는 결. 끝과 처음을 겹쳐 이음매를 없앤다 */
  function loop(rate, sec, fn) { const n = Math.round(rate * sec), f = Math.round(rate * .15), s = fn(n + f), d = new Float32Array(n); for (let i = 0; i < n; i++) { const u = i / f; d[i] = i < f ? s[i] * Math.sqrt(u) + s[n + i] * Math.sqrt(1 - u) : s[i]; } return d; }

  // 한 번 만든 소리는 변주 5개로 저장해 두고 돌려 쓴다
  const store = new Map(), LOUD = { p: .2, s: .12, r: .2, b: .07, c: .08 };   // 종류별 크기 (가장 센 50ms 의 평균)
  /** 변주마다 크기가 들쭉날쭉하지 않게 맞춘다 */
  function level(d, rate, want) { const w = Math.round(rate * .05); let top = 0, pk = 0; for (let s = 0; s < d.length; s += w >> 1) { let e = 0; for (let i = s; i < Math.min(d.length, s + w); i++) { e += d[i] * d[i]; pk = Math.max(pk, Math.abs(d[i])); } top = Math.max(top, Math.sqrt(e / w)); } const g = Math.min(want / (top || 1), .85 / (pk || 1)); for (let i = 0; i < d.length; i++) d[i] *= g; }
  function buffer(c, key, make, i) {
    const id = key + i + '@' + c.sampleRate; let b = store.get(id);
    if (!b) { const d = make(c.sampleRate, i), n = d.length, end = Math.round(c.sampleRate * .008); level(d, c.sampleRate, LOUD[key[0]]); if (key[0] !== 's') for (let j = 0; j < end; j++) d[n - 1 - j] *= j / end; b = c.createBuffer(1, n, c.sampleRate); b.copyToChannel(d, 0); store.set(id, b); }
    return b;
  }
  /** 작은 방에서 난 것처럼 벽에 부딪힌 소리를 조금 섞는다 */
  function room(c, out) { const g = c.createGain(); g.connect(out); for (const [dt, v, f] of [[.0071, .2, 3200], [.0127, .14, 2400], [.0213, .09, 1700]]) { const d = c.createDelay(.05), a = c.createGain(), b = c.createBiquadFilter(); d.delayTime.value = dt; a.gain.value = v; b.type = 'lowpass'; b.frequency.value = f; g.connect(d); d.connect(b); b.connect(a); a.connect(out); } return g; }
  const shot = (name, say, key, make) => ({ name, say, key, gain: 1, play(c, out, t, k, i) { const s = c.createBufferSource(); s.buffer = buffer(c, key, make, i); s.playbackRate.value = k; s.connect(room(c, out)); s.start(t); } });
  const V = [1, 1.07, .94, 1.12, .9];

  /* 비슷한 게임·말랑이에서 배운 것
   *  떡   : 누르면 먹먹한 '툭', 늘이면 고무 마찰, 놓으면 재빨리 돌아온다 (SquishyGame 의 모찌)
   *  폭신이: 누르면 바람이 빠지고 놓으면 천천히 부푼다 (SquishyGame 의 폼)
   *  젤리  : 작은 방울이 꿀럭, 놓으면 출렁 (Slime Rancher 처럼 귀엽게, 질척이지 않게)
   *  늘이는 소리는 장갑·풍선·가죽에 젖은 천을 조금 섞는 방식 (영화 Tightly Wound 폴리) */
  const PRESS = [
    shot('떡 말랑이', '먹먹하게 툭, 쫀득', 'p0', (r, i) => mix(r, .24, [[flesh(r, .22, { a: .01, r: .028 + i * .002, top: 700, body: [[225, .04, 1.1], [410, .022, .7]], sticky: 120, k: V[i] }), 0, 1], [rubber(r, Math.round(r * .07), { f: 190 * V[i], rough: .35, top: 900 }), .02, .25]])),
    shot('폭신 말랑이', '푸욱, 바람이 빠져요', 'p1', (r, i) => mix(r, .34, [[breath(r, .32, { a: .035, r: .055 + i * .004, top: 1250, k: V[i] }), 0, 1], [flesh(r, .2, { a: .012, r: .03, top: 480, body: [[240, .035, .8]], sticky: 30, k: V[i] }), 0, .35]])),
    shot('젤리 말랑이', '꿀럭, 작은 방울', 'p2', (r, i) => mix(r, .28, [[bubbles(r, .26, { n: 7 + i, from: .004, to: .075, lo: 330, hi: 1050, k: V[i] }), 0, .5], [flesh(r, .2, { a: .012, r: .03, top: 650, body: [[230, .04, 1]], sticky: 350, k: V[i] }), 0, .7]]))
  ];
  const RELEASE = [
    shot('떡 말랑이', '착, 금세 제자리로', 'r0', (r, i) => mix(r, .3, [[knock(r, .12, { modes: [[270, .035, 1], [520, .02, .9], [880, .011, .5]], hit: .003, k: V[i] }), 0, .8], [flesh(r, .2, { a: .006, r: .026, top: 850, body: [[300, .03, .8]], sticky: 260, k: V[i] }), .003, .8], [flesh(r, .16, { a: .012, r: .026, top: 600, body: [[250, .035, .8]], sticky: 40, k: V[i] }), .09, .22]])),
    shot('폭신 말랑이', '스르르 부풀어요', 'r1', (r, i) => mix(r, .62, [[breath(r, .6, { a: .16 + i * .01, r: .12, top: 1050, k: V[i] }), 0, 1], [flesh(r, .16, { a: .01, r: .02, top: 600, body: [[260, .03, .7]], sticky: 40, k: V[i] }), 0, .3]])),
    shot('젤리 말랑이', '출렁출렁 잦아들어요', 'r2', (r, i) => mix(r, .58, [0, .1, .195, .285].flatMap((t, j) => [[bubbles(r, .2, { n: 5 - j, from: 0, to: .05, lo: 360 - j * 25, hi: 900 - j * 90, k: V[i] }), t, [.5, .3, .17, .09][j]], [flesh(r, .18, { a: .018, r: .028, top: 800 - j * 80, body: [[250 - j * 10, .045, .9], [420 - j * 15, .025, .7]], sticky: 120, k: V[i] }), t, [.9, .5, .28, .15][j]]])))
  ];
  const BUTTON = [
    shot('두꺼운 종이 톡', '손톱으로 톡', 'b0', (r, i) => knock(r, .09, { modes: [[1720, .011, 1], [2480, .008, .8], [3650, .005, .6]], hit: .0012, k: V[i], hp: 1300 })),
    shot('색종이 집기', '사락, 집어 드는 소리', 'b1', (r, i) => rustle(r, .17, { rate0: 2600, f: 2500, k: V[i], shape: t => hump(t, .018, .035) + .55 * hump(t - .07, .01, .022) })),
    shot('뽁뽁이', '톡 터지는 작은 비닐', 'b2', (r, i) => mix(r, .12, [[knock(r, .06, { modes: [[1680, .007, 1], [2250, .006, 1], [3300, .004, .5]], hit: .0005, k: V[i], hp: 1300 }), .012, 1], [rustle(r, .08, { rate0: 1500, f: 3200, k: V[i], shape: t => .5 * hump(t, .01, .018) }), 0, .35]]))
  ];
  // 녹화: 변주 0 = 시작, 1 = 그만
  const REC = [
    shot('카메라 셔터', '찰칵, 그만은 철컥', 'c0', (r, i) => knock(r, .22, { modes: [[1950, .012, 1], [3100, .009, .9], [4700, .006, .7]], hit: .002, k: i ? .9 : 1, at: i ? [[0, .7], [.018, .4], [.085, 1]] : [[0, 1], [.012, .5], [.062, .7], [.074, .35]], hp: 1300 })),
    shot('가위로 오리기', '사각, 그만은 사각사각', 'c1', (r, i) => { const snip = () => mix(r, .2, [[rustle(r, .16, { rate0: 5200, f: 3000, k: 1, shape: t => t < .1 ? .25 + t * 7 : hump(t - .1, .002, .012) }), 0, 1], [knock(r, .06, { modes: [[3900, .012, 1], [5600, .008, .8]], hit: .001, k: 1, hp: 1500 }), .102, .5]]); return mix(r, .44, i ? [[snip(), 0, 1], [snip(), .19, .85]] : [[snip(), 0, 1]]); })
  ];

  // 당기기: 손이 움직이는 동안만 난다. make(c, out) → { move(세기 0~1, t), stop(t) }
  const swell = (g, v, t) => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v, t, .025); g.gain.setTargetAtTime(0, t + .09, .06); };
  const pull = (name, say, key, make) => ({ name, say, key, gain: 1, make(c, out) {
    const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = buffer(c, key, make, 0); s.loop = true; f.type = 'lowpass'; f.frequency.value = 600; g.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(room(c, out)); s.start(c.currentTime, Math.random() * s.buffer.duration);
    return { move(a, t) { s.playbackRate.setTargetAtTime(.88 + .32 * a, t, .05); f.frequency.setTargetAtTime(550 + 750 * a, t, .04); swell(g, .45 + .55 * a, t); }, stop(t) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .006); s.stop(t + .08); } };
  } });
  const PULL = [
    pull('떡 말랑이', '뿌드드, 멀수록 팽팽하게', 's0', r => loop(r, 2.6, n => { const a = rubber(r, n, { f: 150, rough: .3, top: 950 }), b = rubber(r, n, { f: 92, rough: .45, top: 700 }), d = new Float32Array(n), lp = lowp(r), u = unsteady(r, 18); for (let i = 0; i < n; i++) d[i] = a[i] + .7 * b[i] + lp(rnd(), 520) * .05 * (.4 + u()); return d; })),
    pull('폭신 말랑이', '스윽, 부드러운 천', 's1', r => loop(r, 2.2, n => { const d = new Float32Array(n), m = [[310, .008], [620, .005], [1040, .004]].map(x => mode(r, ...x)), u = unsteady(r, 34), w = unsteady(r, 7), lp = lowp(r); for (let i = 0; i < n; i++) { const e = (.25 + .75 * u()) * (.5 + .5 * w()), x = rnd() * e; d[i] = lp(x, 700) * 1.1 + m[0](x) + m[1](x) * .7 + m[2](x) * .35; } return d; })),
    pull('젤리 말랑이', '쭈우욱, 살짝 꿀럭', 's2', r => loop(r, 2.4, n => { const d = new Float32Array(n), b = bubbles(r, n / r, { n: Math.round(n / r * 26), from: 0, to: n / r - .05, lo: 340, hi: 1100, k: 1 }), a = rubber(r, n, { f: 120, rough: .5, top: 800 }); for (let i = 0; i < n; i++) d[i] = b[i] * .1 + a[i] * .6; return d; }))
  ];
  const KINDS = {
    press: { title: '누르기', list: PRESS }, pull: { title: '당기기', list: PULL }, release: { title: '놓기', list: RELEASE },
    button: { title: '버튼', list: BUTTON }, rec: { title: '녹화', list: REC }
  };

  class Sfx {
    constructor(pick) { this.pick = Object.assign({ press: 0, pull: 0, release: 0, button: 0, rec: 0 }, pick); this.pulls = new Map(); this.last = {}; this.after = 0; }
    /** 첫 터치 뒤에만 소리를 켤 수 있다 */
    wake() {
      if (!this.c) {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
        this.c = new C(); const l = this.c.createDynamicsCompressor(); l.threshold.value = -8; l.ratio.value = 8; l.attack.value = .002; l.release.value = .08;
        this.out = this.c.createGain(); this.out.gain.value = .8; this.out.connect(l); l.connect(this.c.destination);
      }
      if (this.c.state !== 'running') this.c.resume().catch(() => {});
      return this.c;
    }
    /** 살 소리만 영상에도 담는다. 버튼·녹화 소리는 영상에 넣지 않는다 */
    _bus(v, kind) { const g = this.c.createGain(); g.gain.value = v; g.connect(this.out); if (this.film && kind !== 'button' && kind !== 'rec') g.connect(this.film); return g; }
    stream() { const c = this.wake(); if (!c || !c.createMediaStreamDestination) return null; if (!this.film) { const g = this.film = c.createGain(); g.gain.value = .8; g.connect(this.tape = c.createMediaStreamDestination()); } return this.tape.stream; }
    /** 한 번 나는 소리. force = 놓기의 세기 0~1, variant = 녹화 0 시작 / 1 그만 */
    play(kind, { n = this.pick[kind], variant, force = 1, delay = 0 } = {}) {
      const c = this.wake(); if (!c) return;
      const now = performance.now(), before = (this.at = this.at || {})[kind]; if (before && now - before < 60) return; this.at[kind] = now;   // 겹쳐서 커지지 않게
      let i = variant;
      if (i === undefined) { do i = Math.floor(Math.random() * 5); while (i === this.last[kind]); this.last[kind] = i; }
      const s = KINDS[kind].list[n], k = 1 + (Math.random() * 2 - 1) * .05, db = (Math.random() * 2 - 1) * 1.5;
      s.play(c, this._bus(s.gain * (.45 + .55 * force) * Math.pow(10, db / 20), kind), c.currentTime + .005 + delay, k, i);
    }
    pullMove(id, amount, n = this.pick.pull) {
      const c = this.wake(); if (!c) return;
      let p = this.pulls.get(id); if (!p) { const s = KINDS.pull.list[n]; this.pulls.set(id, p = s.make(c, this._bus(s.gain, 'pull'))); }
      p.move(Math.min(1, amount), c.currentTime);
    }
    /** 당기는 소리를 끊는다. 당기고 있었으면 true */
    pullStop(id) { const p = this.pulls.get(id); if (!p) return false; p.stop(this.c.currentTime); this.pulls.delete(id); return true; }
    /** root 안의 버튼마다 소리를 붙인다. 눌리는 순간 나고, 아직 소리를 못 켠 첫 터치나 키보드면 click 때 난다. skip = 따로 소리 나는 버튼 */
    buttons(root, skip = '') {
      let done = null; const find = e => { const b = e.target.closest && e.target.closest('button'); return b && !(skip && b.matches(skip)) ? b : null; };
      root.addEventListener('pointerdown', e => { const b = find(e); done = null; if (b && this.c && this.c.state === 'running') { this.play('button'); done = b; } }, true);
      root.addEventListener('click', e => { const b = find(e); if (b && done !== b) this.play('button'); done = null; }, true);
    }
    /** 엔진의 사건에 소리를 붙인다 */
    attach(engine) {
      for (const t of ['pointerdown', 'pointerup', 'touchend', 'click']) addEventListener(t, () => this.wake(), { capture: true, passive: true });
      engine.addEventListener('grab', e => this.play('press', { force: .8 }));
      engine.addEventListener('stretch', e => this.pullMove(e.detail.zone, e.detail.amount));
      engine.addEventListener('poke', e => this.pullStop(e.detail.zone));
      engine.addEventListener('release', e => { this.pullStop(e.detail.zone); this.play('release', { force: e.detail.amount, delay: GAP }); });
    }
  }
  window.Sfx = Sfx; window.SFX_KINDS = KINDS;
})();
