/* 꽥꽥이 산책 소리. 말랑 볼의 재료(두드림·방울·종이)를 이어 쓴다.
 * 걸음 = 맨발이 바닥에 닿는 '톡' + 나무 실로폰 한 음. 오리 = 울대 떨림을 입 모양(공명)으로 거른 '꽥'. */
(function () {
  'use strict';
  const rnd = () => Math.random() * 2 - 1, uni = (a, b) => a + (b - a) * Math.random();
  function mode(rate, f, r) { f = Math.min(f, rate * .42); const p = Math.exp(-6.9 / (r * rate)), a = 2 * p * Math.cos(2 * Math.PI * f / rate), b = -p * p, g = Math.sqrt(1 - p * p) * Math.sin(2 * Math.PI * f / rate); let y1 = 0, y2 = 0; return x => { const y = x * g + a * y1 + b * y2; y2 = y1; y1 = y; return y; }; }
  function lowp(rate) { let a = 0, b = 0; return (x, f) => { const k = 1 - Math.exp(-2 * Math.PI * f / rate); a += k * (x - a); b += k * (a - b); return b; }; }
  const fillBuf = (rate, sec, fn) => { const d = new Float32Array(Math.round(rate * sec)); for (let i = 0; i < d.length; i++) d[i] = fn(i / rate, i); return d; };

  /** 나무 막대: 실제 실로폰처럼 1 : 3.9 : 9.2 배 울림이 짧게 겹친다 */
  function wood(rate, f) { const m = [mode(rate, f, .42), mode(rate, f * 3.93, .09), mode(rate, f * 9.2, .025)]; return fillBuf(rate, .5, t => { const x = t < .003 ? rnd() * .5 + 1 : 0; return m[0](x) + m[1](x) * .28 + m[2](x) * .12; }); }
  /** 맨발 톡 */
  function pat(rate, k) { const m = [mode(rate, 125 * k, .05), mode(rate, 260 * k, .03)], lp = lowp(rate); return fillBuf(rate, .16, t => { const e = Math.exp(-t / .012), x = rnd() * e; return m[0](x) * 1.3 + m[1](x) * .7 + lp(x, 1500) * .5; }); }
  /** 꽥: 떨리는 울대 소리를 부리 모양 공명 세 개로 거른다. k 가 클수록 아기 */
  function quack(rate, k) {
    const f0 = 235 * k, F = [mode(rate, 980 * k ** .5, .008), mode(rate, 1750 * k ** .5, .006), mode(rate, 2900 * k ** .5, .004)]; let ph = 0, next = 1;
    return fillBuf(rate, .2, t => {
      const u = t / .17; if (u > 1) return F[0](0) * .9 + F[1](0) * .7;
      const f = f0 * (1 + .22 * Math.sin(Math.min(1, u * 1.5) * Math.PI) - .22 * u); ph += f / rate; let x = rnd() * .05;
      if (ph >= next) { x += uni(.75, 1.1); next += 1 + rnd() * .05; }
      const e = Math.min(1, t / .012) * Math.pow(Math.max(0, 1 - u), .6); return (F[0](x) + F[1](x) * .8 + F[2](x) * .4) * e;
    });
  }
  /** 물방울 무리 */
  function splash(rate, sec, n, lo, hi) {
    const d = new Float32Array(Math.round(rate * sec)), lp = lowp(rate);
    for (let b = 0; b < n; b++) { const f = lo * Math.pow(hi / lo, Math.random()), t0 = Math.random() ** 1.7 * (sec - .15), v = uni(.3, 1) * Math.sqrt(lo / f), q = .045 * f; let ph = 0; for (let i = Math.round(t0 * rate), t = 0; i < d.length && t < .14; i++, t += 1 / rate) { ph += 2 * Math.PI * f * (1 + 2.2 * t) / rate; d[i] += Math.sin(ph) * Math.exp(-q * t) * Math.min(1, t / .0015) * v; } }
    for (let i = 0; i < d.length; i++) { const t = i / rate; d[i] += lp(rnd(), 2600) * Math.exp(-t / (sec * .2)) * Math.min(1, t / .01) * 1.1; }
    return d;
  }
  /** 뻥튀기 바삭: 잔 알갱이가 부서진다 */
  function crunch(rate) { const m = [1500, 2300, 3400, 5200].map(f => mode(rate, f * uni(.9, 1.1), uni(.002, .005))), lp = lowp(rate); return fillBuf(rate, .24, t => { const e = Math.exp(-t / .05) + .6 * Math.exp(-(((t - .1) / .025) ** 2)); let x = Math.random() < 900 * e / rate ? rnd() * 1.6 : 0; x += rnd() * .05 * e; let y = 0; for (const q of m) y += q(x); return y + lp(x, 900) * .8; }); }
  /** 종이 버튼 톡 */
  function paper(rate) { const m = [[1720, .011], [2480, .008], [3650, .005]].map(a => mode(rate, a[0] * uni(.95, 1.05), a[1])); return fillBuf(rate, .09, t => { const x = rnd() * Math.exp(-t / .0012); return m[0](x) + m[1](x) * .8 + m[2](x) * .6; }); }
  /** 개굴: 나무 개구리를 긁는 소리 */
  function croak(rate) { const m = [mode(rate, 620, .02), mode(rate, 1240, .01)]; let n = 0; return fillBuf(rate, .36, t => { const on = t < .12 || (t > .18 && t < .33); let x = 0; if (on && t >= n) { x = uni(.7, 1); n = t + .0125; } return m[0](x) + m[1](x) * .5; }); }

  const LOUD = { wood: .13, pat: .16, quack: .1, splash: .13, crunch: .1, paper: .07, croak: .08 };
  function level(d, rate, want) { const w = Math.round(rate * .05); let top = 0, pk = 0; for (let s = 0; s < d.length; s += w >> 1) { let e = 0; for (let i = s; i < Math.min(d.length, s + w); i++) { e += d[i] * d[i]; pk = Math.max(pk, Math.abs(d[i])); } top = Math.max(top, Math.sqrt(e / w)); } const g = Math.min(want / (top || 1), .8 / (pk || 1)), n = d.length, end = Math.round(rate * .01); for (let i = 0; i < n; i++) d[i] *= g * Math.min(1, (n - i) / end); return d; }

  class Sound {
    constructor() { this.store = new Map(); for (const t of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => this.wake(), { capture: true, passive: true }); }
    wake() {
      if (!this.c) {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
        this.c = new C(); const l = this.c.createDynamicsCompressor(); l.threshold.value = -10; l.ratio.value = 6; l.attack.value = .003; l.release.value = .1;
        const o = this.out = this.c.createGain(); o.gain.value = .8; o.connect(l); l.connect(this.c.destination);
        for (const [dt, v, f] of [[.0113, .16, 3000], [.0237, .1, 2000]]) { const d = this.c.createDelay(.05), a = this.c.createGain(), b = this.c.createBiquadFilter(); d.delayTime.value = dt; a.gain.value = v; b.type = 'lowpass'; b.frequency.value = f; o.connect(d); d.connect(b); b.connect(a); a.connect(l); }
      }
      if (this.c.state !== 'running') this.c.resume().catch(() => {});
      return this.c;
    }
    _play(kind, id, make, { gain = 1, rate = 1, at = 0 } = {}) {
      const c = this.wake(); if (!c) return;
      const k = kind + id; let b = this.store.get(k);
      if (!b) { const d = level(make(c.sampleRate), c.sampleRate, LOUD[kind]); b = c.createBuffer(1, d.length, c.sampleRate); b.copyToChannel(d, 0); this.store.set(k, b); }
      const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); g.connect(this.out); s.start(c.currentTime + .003 + at);
    }
    _any(kind, n, make, o = {}) { let i; do i = Math.floor(Math.random() * n); while (i === this['l' + kind]); this['l' + kind] = i; this._play(kind, i, r => make(r, i), { ...o, rate: (o.rate || 1) * uni(.96, 1.04) }); }
    note(midi, gain = 1, at = 0) { this._play('wood', midi, r => wood(r, 440 * Math.pow(2, (midi - 69) / 12)), { gain, at }); }
    step(side) { this._any('pat', 5, (r, i) => pat(r, [1, 1.08, .93, 1.14, .88][i] * (side ? 1.06 : .96))); }
    quack(baby = 1.7, o) { this._any('quack', 4, (r, i) => quack(r, [1, 1.05, .95, 1.1][i]), { rate: baby, ...o }); }
    splash(big) { this._any('splash', 3, r => big ? splash(r, .9, 46, 320, 1900) : splash(r, .4, 14, 420, 2000), { gain: big ? 1.3 : .9 }); }
    bigSplash() { this._play('splash', 'big', r => splash(r, 1.1, 60, 280, 1900), { gain: 1.4 }); }
    crunch() { this._any('crunch', 4, crunch); }
    button() { this._any('paper', 5, paper); }
    croak() { this._play('croak', 0, croak); }
  }
  window.Sound = Sound;
})();
