/* 말랑 볼 소리. 녹음 파일 없이 Web Audio 로 그때그때 만든다.
 *
 * 음역대: 살 소리(누르기·당기기·놓기)는 150~1400Hz, 버튼·녹화는 1500Hz 위. 서로 겹치지 않게 필터로 나눈다.
 * 변주: 누르기·놓기·버튼은 변주 5개를 돌려 쓰고(같은 것 연속 금지) 음높이 ±5%, 크기 ±1.5dB 를 흔든다.
 * 정적: 놓을 때는 당기는 소리를 끊고 25ms 비운 뒤 튕긴다.
 */
(function () {
  'use strict';
  const LOW = 1400, HIGH = 1500, GAP = .025;
  let noiseBuf = null, noiseRate = 0;
  function noise(c) {
    if (noiseRate !== c.sampleRate) {
      noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); noiseRate = c.sampleRate;
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
  }
  const filt = (c, type, f, q = .7) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  /** 음량 곡선: 어택 a초, 릴리스 r초 */
  function env(c, out, t, a, r, v, hold = 0) {
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.setValueAtTime(v, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + r); g.connect(out); return g;
  }
  /** 음 하나. f: [[시각, 높이]...] */
  function tone(c, out, t, { type = 'sine', f, a = .004, r = .12, v = .5, hold = 0 }) {
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f[0][1], t);
    for (const [dt, hz] of f.slice(1)) o.frequency.exponentialRampToValueAtTime(hz, t + dt);
    o.connect(env(c, out, t, a, r, v, hold)); o.start(t); o.stop(t + a + hold + r + .02); return o;
  }
  /** 바람·종이 소리 한 조각 */
  function puff(c, out, t, { type = 'bandpass', f, q = 1, a = .002, r = .05, v = .5, to }) {
    const s = c.createBufferSource(); s.buffer = noise(c); s.loop = true;
    const b = filt(c, type, f, q); if (to) { b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + a + r); }
    s.connect(b); b.connect(env(c, out, t, a, r, v)); s.start(t, Math.random() * .8); s.stop(t + a + r + .02);
  }
  const low = (c, out) => { const a = filt(c, 'lowpass', LOW), b = filt(c, 'highpass', 130); a.connect(b); b.connect(out); return a; };
  const high = (c, out) => { const a = filt(c, 'highpass', HIGH), b = filt(c, 'highpass', HIGH * .8); a.connect(b); b.connect(out); return a; };

  // 각 소리: play(c, out, t, k, i)  k = 음높이 배수, i = 변주 0~4
  const PRESS = [
    { name: '찹쌀떡', say: '폭, 눌리는 떡', gain: 0.88, play(c, out, t, k, i) {
      const o = low(c, out), f = [330, 350, 312, 368, 340][i] * k;
      tone(c, o, t, { f: [[0, f], [.1, f * .55]], a: .008, r: .15, v: .6 });
      tone(c, o, t, { type: 'triangle', f: [[0, f * 2], [.07, f * 1.1]], a: .004, r: .07, v: .18 });
      puff(c, o, t, { type: 'lowpass', f: 800, r: .05 + i * .006, v: .25 }); } },
    { name: '뽁 공기방울', say: '작고 동그란 뽁', gain: 1.20, play(c, out, t, k, i) {
      const o = low(c, out), f = [300, 330, 280, 350, 315][i] * k;
      tone(c, o, t, { f: [[0, f], [.055, f * 2.5]], a: .003, r: .075, v: .65 });
      puff(c, o, t, { f: 900, q: 2, r: .012, v: .25 }); } },
    { name: '젤리', say: '꿀렁, 물기 있게', gain: 0.86, play(c, out, t, k, i) {
      const o = low(c, out), f = [420, 390, 450, 405, 435][i] * k;
      tone(c, o, t, { f: [[0, f], [.05, f * .6], [.11, f * .95], [.18, f * .5]], a: .006, r: .22, v: .55 });
      tone(c, o, t + .012, { f: [[0, f * 1.5], [.06, f * 2.3]], a: .004, r: .06, v: .2 }); } },
    { name: '고무 오리', say: '뽀옥, 살짝 삑', gain: 1.22, play(c, out, t, k, i) {
      const o = low(c, out), b = filt(c, 'bandpass', 820, 1.6), f = [470, 510, 450, 530, 490][i] * k; b.connect(o);
      tone(c, b, t, { type: 'sawtooth', f: [[0, f * .8], [.03, f * 1.15], [.13, f * .85]], a: .012, r: .11, v: .7, hold: .02 });
      puff(c, o, t, { f: 1100, q: 1, a: .01, r: .08, v: .12 }); } }
  ];
  const RELEASE = [
    { name: '뽀잉', say: '용수철처럼 통통', gain: 0.76, play(c, out, t, k, i) {
      const o = low(c, out), f = [300, 285, 318, 332, 292][i] * k;
      const x = tone(c, o, t, { type: 'triangle', f: [[0, f * 1.5], [.5, f * .8]], a: .004, r: .5, v: .6 });
      const l = c.createOscillator(), g = c.createGain(); l.frequency.setValueAtTime(15 + i * .6, t); l.frequency.linearRampToValueAtTime(9, t + .5);
      g.gain.setValueAtTime(f * .5, t); g.gain.exponentialRampToValueAtTime(3, t + .5); l.connect(g); g.connect(x.frequency); l.start(t); l.stop(t + .55); } },
    { name: '챱', say: '볼이 착 돌아와요', gain: 1.13, play(c, out, t, k, i) {
      const o = low(c, out), f = [250, 265, 238, 275, 245][i] * k;
      puff(c, o, t, { f: 950 * k, q: .8, a: .001, r: .055 + i * .004, v: 1 }); tone(c, o, t, { f: [[0, f * 1.7], [.05, f]], a: .002, r: .13, v: .55 });
      tone(c, o, t + .1, { f: [[0, f * 1.2], [.07, f * .8]], a: .01, r: .09, v: .16 }); } },
    { name: '푸딩 출렁', say: '출렁, 출렁, 출', gain: 0.98, play(c, out, t, k, i) {
      const o = low(c, out), f = [310, 295, 328, 340, 302][i] * k;
      [[0, 1, .6], [.12, .84, .36], [.23, .74, .2], [.33, .68, .1]].forEach(([d, m, v]) => tone(c, o, t + d, { f: [[0, f * m * 1.5], [.05, f * m * .8], [.1, f * m]], a: .01, r: .11, v })); } },
    { name: '뿅', say: '가볍게 튀어 올라요', gain: 1.08, play(c, out, t, k, i) {
      const o = low(c, out), f = [330, 350, 312, 365, 338][i] * k;
      tone(c, o, t, { f: [[0, f], [.13, f * 3.2]], a: .004, r: .14, v: .55 }); tone(c, o, t + .1, { f: [[0, f * 2.4], [.06, f * 2.9]], a: .004, r: .09, v: .2 }); } }
  ];
  const BUTTON = [
    { name: '종이 톡', say: '두꺼운 종이를 톡', gain: 1.44, play(c, out, t, k, i) {
      const o = high(c, out); puff(c, o, t, { f: [2600, 2900, 2400, 3100, 2700][i] * k, q: 1.4, a: .001, r: .028, v: 1 }); puff(c, o, t + .004, { type: 'highpass', f: 5000, r: .012, v: .25 }); } },
    { name: '바스락', say: '색종이를 집는 소리', gain: 1.53, play(c, out, t, k, i) {
      const o = high(c, out); [0, .018, .03, .055, .07, .096].forEach((d, j) => puff(c, o, t + d * (1 + i * .06), { f: (3000 + ((j * 1700 + i * 900) % 3200)) * k, q: 2.2, a: .002, r: .016 + (j % 3) * .008, v: .9 - j * .11 })); } },
    { name: '나무 블록', say: '똑, 작은 나무', gain: 0.53, play(c, out, t, k, i) {
      const o = high(c, out), f = [1850, 1950, 1780, 2030, 1900][i] * k; tone(c, o, t, { f: [[0, f]], a: .001, r: .05, v: .5 }); tone(c, o, t, { f: [[0, f * 1.52]], a: .001, r: .028, v: .3 }); puff(c, o, t, { f: 3500, r: .008, v: .4 }); } },
    { name: '실로폰', say: '딩, 맑은 한 음', gain: 0.35, play(c, out, t, k, i) {
      const o = high(c, out), f = [2093, 2349, 2093, 2637, 2349][i] * (1 + (k - 1) * .1); tone(c, o, t, { f: [[0, f]], a: .002, r: .26, v: .4 }); tone(c, o, t, { f: [[0, f * 2.76]], a: .001, r: .07, v: .12 }); } },
    { name: '똑딱 단추', say: '똑 누르고 딱 떼고', gain: 0.79, play(c, out, t, k, i) {
      const o = high(c, out), f = [2300, 2420, 2200, 2540, 2360][i] * k; [[0, 1, 1], [.055, 1.35, .6]].forEach(([d, m, v]) => { tone(c, o, t + d, { f: [[0, f * m], [.02, f * m * .8]], a: .001, r: .022, v: .5 * v }); puff(c, o, t + d, { f: 4200, q: 1.5, r: .008, v: .5 * v }); }); } },
    { name: '이슬방울', say: '또옥, 작게 맺혀요', gain: 0.46, play(c, out, t, k, i) {
      const o = high(c, out), f = [1700, 1800, 1640, 1900, 1750][i] * k; tone(c, o, t, { f: [[0, f], [.05, f * 1.9]], a: .003, r: .07, v: .5 }); } }
  ];
  // 녹화: i = 0 시작, 1 그만
  const REC = [
    { name: '딩동', say: '위로 시작, 아래로 끝', gain: 0.36, play(c, out, t, k, i) {
      const o = high(c, out); (i ? [2093, 1568] : [1568, 2093]).forEach((f, j) => { tone(c, o, t + j * .12, { f: [[0, f]], a: .003, r: .24, v: .45 }); tone(c, o, t + j * .12, { f: [[0, f * 3]], a: .002, r: .06, v: .08 }); }); } },
    { name: '찰칵', say: '카메라 셔터', gain: 1.73, play(c, out, t, k, i) {
      const o = high(c, out); (i ? [[0, 2200, .8], [.05, 3600, 1]] : [[0, 3600, 1], [.07, 2200, .8]]).forEach(([d, f, v]) => { puff(c, o, t + d, { f, q: 1.6, a: .001, r: .022, v }); puff(c, o, t + d + .006, { type: 'highpass', f: 6000, r: .01, v: v * .4 }); }); } },
    { name: '휘파람', say: '휘익, 부르는 소리', gain: 0.18, play(c, out, t, k, i) {
      const o = high(c, out), f = i ? [[0, 2500], [.2, 1650]] : [[0, 1650], [.2, 2500]]; tone(c, o, t, { f, a: .03, r: .12, hold: .09, v: .45 }); puff(c, o, t, { f: f[0][1], to: f[1][1], q: 9, a: .03, r: .2, v: .35 }); } },
    { name: '가위 싹둑', say: '색종이를 오려요', gain: 0.98, play(c, out, t, k, i) {
      const o = high(c, out); const snip = (d, v) => { puff(c, o, t + d, { f: 3200, to: 6200, q: 2.4, a: .03, r: .07, v: .8 * v }); puff(c, o, t + d + .085, { f: 4600, q: 3, a: .001, r: .025, v }); tone(c, o, t + d + .085, { f: [[0, 5200]], a: .001, r: .05, v: .1 * v }); };
      snip(0, 1); if (i) snip(.16, .8); } }
  ];

  // 당기기: 손을 움직이는 동안만 난다. make(c, out) → { move(세기 0~1, t), stop(t) }
  const swell = (g, v, t) => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v, t, .018); g.gain.setTargetAtTime(0, t + .1, .07); };
  const PULL = [
    { name: '쭈욱 고무줄', say: '멀리 갈수록 높아져요', gain: 0.42, make(c, out) {
      const o = low(c, out), g = c.createGain(), x = c.createOscillator(), y = c.createOscillator(), m = c.createGain(); g.gain.value = 0; g.connect(o);
      x.type = 'triangle'; y.frequency.value = 23; m.gain.value = 7; y.connect(m); m.connect(x.frequency); x.connect(g); x.frequency.value = 190; x.start(); y.start();
      return { move(a, t) { x.frequency.setTargetAtTime(190 + 330 * a, t, .03); swell(g, .22 + .28 * a, t); }, stop(t) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .006); x.stop(t + .08); y.stop(t + .08); } }; } },
    { name: '뽀드득', say: '풍선을 문지르는 느낌', gain: 1.88, make(c, out) {
      const o = low(c, out); let last = -1, n = 0;
      return { move(a, t) { if (t - last < .03 + .02 * Math.random()) return; last = t; n++; const f = (360 + 420 * a) * (1 + (n % 3) * .05);
        const b = filt(c, 'bandpass', f * 1.3, 3), b2 = filt(c, 'lowpass', 1100); b.connect(b2); b2.connect(o); tone(c, b, t, { type: 'sawtooth', f: [[0, f], [.03, f * 1.12]], a: .003, r: .034, v: .5 + .4 * a }); }, stop() {} }; } },
    { name: '찰떡 늘이기', say: '쩌억, 숨소리처럼', gain: 0.74, make(c, out) {
      const o = low(c, out), g = c.createGain(), s = c.createBufferSource(), b = filt(c, 'bandpass', 320, 5), b2 = filt(c, 'bandpass', 700, 4); g.gain.value = 0; g.connect(o);
      s.buffer = noise(c); s.loop = true; s.connect(b); s.connect(b2); b.connect(g); b2.connect(g); s.start();
      return { move(a, t) { b.frequency.setTargetAtTime(300 + 380 * a, t, .03); b2.frequency.setTargetAtTime(650 + 550 * a, t, .03); swell(g, .7 + .9 * a, t); }, stop(t) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .006); s.stop(t + .08); } }; } },
    { name: '도레미 계단', say: '당길수록 한 음씩', gain: 0.67, make(c, out) {
      const o = low(c, out), N = [262, 294, 330, 392, 440, 523, 587]; let step = -1;
      return { move(a, t) { const s = Math.min(N.length - 1, Math.floor(a * N.length)); if (s === step) return; step = s;
        tone(c, o, t, { f: [[0, N[s]]], a: .006, r: .16, v: .5 }); tone(c, o, t, { type: 'triangle', f: [[0, N[s] * 2]], a: .003, r: .05, v: .14 }); }, stop() {} }; } }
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
