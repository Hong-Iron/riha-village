/* 낮잠 4시간 소리. 말랑게임/sfx.js 의 재료(울림통·마찰·구김·두드림)를 가져와 집 안 소리를 흉내 낸다.
 * 소리는 첫 터치 뒤에만 켜진다. 놀랄 만큼 크지 않게 종류마다 크기를 맞춘다. */
(function () {
  'use strict';
  const rnd = () => Math.random() * 2 - 1, uni = (a, b) => a + (b - a) * Math.random(), TAU = Math.PI * 2;
  function mode(rate, f, r) { const p = Math.exp(-6.9 / (r * rate)), a = 2 * p * Math.cos(TAU * f / rate), b = -p * p; let y1 = 0, y2 = 0; const g = Math.sqrt(1 - p * p) * Math.sin(TAU * f / rate); return x => { const y = x * g + a * y1 + b * y2; y2 = y1; y1 = y; return y; }; }
  function lowp(rate) { let s1 = 0, s2 = 0; return (x, f) => { const k = 1 - Math.exp(-TAU * f / rate); s1 += k * (x - s1); s2 += k * (s1 - s2); return s2; }; }
  function highp(rate, f) { let l = 0, l2 = 0; const k = 1 - Math.exp(-TAU * f / rate); return x => { l += k * (x - l); const y = x - l; l2 += k * (y - l2); return y - l2; }; }
  function unsteady(rate, f) { let a = Math.random(), b = Math.random(), t = 0; const n = rate / f; return () => { if ((t += 1) >= n) { t = 0; a = b; b = Math.random(); } const u = t / n; return a + (b - a) * u * u * (3 - 2 * u); }; }
  const hump = (t, a, r) => t < 0 ? 0 : t < a ? Math.sin(t / a * Math.PI / 2) ** 2 : Math.exp(-(t - a) / r);
  const gate = (t, a, len, r) => t < 0 ? 0 : Math.min(1, t / a) * (t < len ? 1 : Math.exp(-(t - len) / r));
  const fill = (rate, sec, f) => { const d = new Float32Array(Math.round(rate * sec)); for (let i = 0; i < d.length; i++) d[i] = f(i / rate, i); return d; };
  /** 여러 울림을 가진 쇠·나무를 때린다. at: [시각, 세기, 음높이][] */
  function strike(rate, sec, parts, at) {
    const d = new Float32Array(Math.round(rate * sec));
    for (const [t0, v, f] of at) for (const [q, r, g] of parts) { const s = Math.round(t0 * rate), w = TAU * f * q / rate; if (f * q > rate * .45) continue; for (let i = s; i < d.length; i++) { const t = (i - s) / rate; d[i] += Math.sin(w * (i - s)) * Math.exp(-t / r) * Math.min(1, t / .0015) * g * v; } }
    return d;
  }
  function rustle(rate, sec, { rate0, shape, f }) { const hp = highp(rate, 1100), ms = [1, 1.37, 1.83, 2.4].map(q => mode(rate, f * q, uni(.0015, .004))); return fill(rate, sec, t => { const e = shape(t); let x = Math.random() < rate0 * e / rate ? Math.sign(rnd()) * Math.min(1, .08 / Math.pow(Math.random() + .02, .8)) * e : 0; x += rnd() * .012 * e; let y = 0; for (const q of ms) y += q(x); return hp(y); }); }

  // [크기, 만드는 법(rate, 변주)]
  const MAKE = {
    // 초인종: 높은 종 한 번, 낮은 종 한 번
    bell: [.085, r => strike(r, 1.5, [[1, .42, 1], [2.76, .14, .3], [5.4, .05, .12]], [[0, 1, 740], [.4, 1, 587]])],
    // 작은 강아지: 목청이 떨리며 내려가고 입 모양 울림을 지난다
    dog: [.11, (r, k) => { const fm = [[620, .012, 1], [1150, .01, .8], [2500, .005, .35]].map(([f, t, g]) => [mode(r, f * k, t), g]); let ph = 0; return fill(r, .56, t => { const q = t < .27 ? t : t - .27, e = hump(q, .014, .05), f = (430 - 1100 * Math.max(0, q - .02)) * k; ph += Math.max(150, f) / r; const x = ((ph % 1) < .28 ? 1 : -.35) * e + rnd() * .5 * e; let y = 0; for (const [m, g] of fm) y += m(x) * g; return y; }); }],
    // 참새: 짧게 휘는 높은 소리 여러 번
    bird: [.05, (r, k) => { let ph = 0; const at = [0, .11, .3, .41, .52]; return fill(r, .66, t => { let y = 0; for (const s of at) { const q = t - s; if (q < 0 || q > .08) continue; const f = (3300 + 1700 * Math.sin(Math.PI * Math.min(1, q / .06)) ) * k; ph += f / r; y += Math.sin(TAU * ph) * Math.sin(Math.PI * q / .08) ** 2; } return y; }); }],
    // 자명종: 망치가 두 종을 빠르게 오간다
    alarm: [.06, r => strike(r, 1.15, [[1, .09, 1], [1.52, .07, .6], [2.31, .04, .4]], Array.from({ length: 20 }, (_, i) => [i * .043 + uni(0, .003), uni(.75, 1), i % 2 ? 1780 : 1960]))],
    // 청소기: 모터가 돌기 시작하며 높아지고 바람이 섞인다
    vac: [.1, r => { let a = 0, b = 0; const lp = lowp(r), m = mode(r, 820, .004), u = unsteady(r, 30); return fill(r, 1.25, t => { const e = gate(t, .12, 1, .07), f = 110 + 105 * (1 - Math.exp(-t / .22)); a += f / r; b += f * 2.98 / r; return lp(((a % 1) - .5) * .8 + ((b % 1) - .5) * .35 + rnd() * .5, 1500) * e + m(rnd()) * e * (.5 + .5 * u()); }); }],
    // 자동차: 두 음이 겹친 짧은 경적 두 번
    car: [.085, (r, k) => { const lp = lowp(r); return fill(r, .52, t => { const q = t < .2 ? t : t - .2, e = gate(q, .012, t < .2 ? .09 : .17, .025); let y = 0; for (const f of [392 * k, 494 * k]) for (let n = 1; n < 9; n++) y += Math.sin(TAU * f * n * t) / n * (n % 2 ? 1 : .6); return lp(y * e, 2300); }); }],
    // 모기: 다가왔다 멀어지는 가는 떨림
    bug: [.045, r => { let a = 0; const lp = lowp(r), hp = highp(r, 350); return fill(r, 1.1, t => { a += (590 + 70 * Math.sin(TAU * 1.7 * t) + 14 * Math.sin(TAU * 13 * t)) / r; return hp(lp((a % 1) - .5, 2600)) * Math.sin(Math.PI * t / 1.1) ** 1.3; }); }],
    // 쉿: 이 사이로 새는 바람
    shh: [.085, (r, k) => { const hp = highp(r, 2300), m = mode(r, 4300 * k, .0016), u = unsteady(r, 26); return fill(r, .5, t => { const e = gate(t, .05, .2, .075), x = rnd(); return (hp(x) * .35 + m(x)) * e * (.8 + .2 * u()); }); }],
    // 새근새근: 들이쉬고 내쉰다
    breath: [.02, (r, k) => { const lp = lowp(r), hp = highp(r, 300); return fill(r, 2.5, t => { const a = t < 1 ? Math.sin(Math.PI * t) ** 2 * .75 : 0, b = t > 1.15 ? Math.sin(Math.PI * Math.min(1, (t - 1.15) / 1.3)) ** 2 : 0; return hp(lp(rnd(), (a > 0 ? 1150 : 760) * k)) * (a + b); }); }],
    // 이불 뒤척이는 소리
    stir: [.09, r => { const a = rustle(r, .8, { rate0: 1700, f: 1500, shape: t => hump(t, .08, .07) + .8 * hump(t - .27, .07, .06) + .5 * hump(t - .5, .06, .07) }), lp = lowp(r), u = unsteady(r, 16); return fill(r, .8, (t, i) => a[i] + lp(rnd(), 620) * .18 * u() * Math.sin(Math.PI * t / .8)); }],
    // 토닥: 이불 위를 두드리는 손바닥
    pat: [.13, (r, k) => { const m = mode(r, 165 * k, .05), n = mode(r, 330 * k, .025), lp = lowp(r); return fill(r, .2, t => { const x = rnd() * hump(t, .003, .006); return m(x) + n(x) * .6 + lp(rnd(), 700) * hump(t, .006, .02) * .5; }); }],
    // 버튼: 두꺼운 종이를 손톱으로 톡 (말랑 볼과 같은 소리)
    button: [.07, (r, k) => { const hp = highp(r, 1300), ms = [[1720, .011, 1], [2480, .008, .8], [3650, .005, .6]].map(([f, t, g]) => [mode(r, f * k, t), g]); return fill(r, .09, t => { const x = t < .007 ? rnd() * Math.exp(-t / .0012) : 0; let y = x * .12; for (const [m, g] of ms) y += m(x) * g; return hp(y); }); }]
  };
  // 나무 건반: 꿈이 하나 생길 때와 다 잤을 때
  const KEY = [[1, .34, 1], [3.9, .07, .35], [9.2, .02, .12]], N = [523.3, 587.3, 659.3, 784, 880, 1046.5];
  for (let h = 0; h < 4; h++) MAKE['dream' + h] = [.075, r => strike(r, 1.1, KEY, [[0, .8, N[h]], [.13, .85, N[h + 1]], [.26, 1, N[h + 2]]])];
  MAKE.done = [.08, r => strike(r, 2, KEY, [[0, .8, N[0]], [.17, .8, N[2]], [.34, .85, N[3]], [.58, .8, N[4]], [.75, 1, N[5]], [.75, .6, N[2]]])];

  class Sfx {
    constructor(muted) { this.muted = muted; this.store = new Map(); this.last = {}; }
    wake() {
      if (!this.c) {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
        this.c = new C(); const l = this.c.createDynamicsCompressor(); l.threshold.value = -10; l.ratio.value = 8; l.attack.value = .002; l.release.value = .1;
        this.out = this.c.createGain(); this.out.gain.value = this.muted ? 0 : .9; this.out.connect(l); l.connect(this.c.destination);
        // 놀이 중에 멈칫하지 않게 미리 하나씩 만들어 둔다
        const all = Object.keys(MAKE); const next = () => { const k = all.shift(); if (!k) return; this.buffer(k, 0); setTimeout(next, 30); }; setTimeout(next, 60);
      }
      if (this.c.state !== 'running') this.c.resume().catch(() => {});
      return this.c;
    }
    mute(on) { this.muted = on; if (this.out) this.out.gain.setTargetAtTime(on ? 0 : .9, this.c.currentTime, .02); }
    buffer(key, i) {
      const id = key + i; let b = this.store.get(id); if (b) return b;
      const r = this.c.sampleRate, [want, make] = MAKE[key], d = make(r, [1, 1.06, .95][i]), w = Math.round(r * .05); let top = 0, pk = 0;
      for (let s = 0; s < d.length; s += w >> 1) { let e = 0, n = Math.min(d.length, s + w); for (let j = s; j < n; j++) { e += d[j] * d[j]; pk = Math.max(pk, Math.abs(d[j])); } top = Math.max(top, Math.sqrt(e / w)); }
      const g = Math.min(want / (top || 1), .8 / (pk || 1)), end = Math.round(r * .01);
      for (let j = 0; j < d.length; j++) d[j] *= g * Math.min(1, (d.length - j) / end);
      b = this.c.createBuffer(1, d.length, r); b.copyToChannel(d, 0); this.store.set(id, b); return b;
    }
    /** 한 번 내고, 도중에 끊을 수 있는 손잡이를 돌려준다 */
    play(key, v = 1) {
      if (!this.c || this.muted || this.c.state !== 'running') return null;
      let i; do i = Math.floor(Math.random() * 3); while (i === this.last[key]); this.last[key] = i;
      const t = this.c.currentTime, s = this.c.createBufferSource(), g = this.c.createGain(), tune = /^(dream|done|bell)/.test(key);
      s.buffer = this.buffer(key, tune ? 0 : i); s.playbackRate.value = tune ? 1 : 1 + rnd() * .03; g.gain.value = v; s.connect(g); g.connect(this.out); s.start(t);
      return { stop: () => { const n = this.c.currentTime; g.gain.setTargetAtTime(0, n, .015); try { s.stop(n + .1); } catch (_) { /* 이미 끝난 소리 */ } } };
    }
  }
  window.Sfx = Sfx; window.SFX_MAKE = MAKE;
})();
