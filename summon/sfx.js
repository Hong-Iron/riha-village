/* 리하 소환 소리. 재료와 틀은 말랑 볼(sfx.js)에서 가져왔고, 전자음 없이 종이·나무·입김으로 만든다.
 * 변주 5개를 돌려 쓰고 음높이 ±5%, 크기 ±1.5dB 를 흔든다. 나무 막대만 가락이 맞게 음높이를 흔들지 않는다. */
(function () {
  'use strict';
  // ---------- 재료: 음 대신 마찰·눌림·잔 알갱이를 한 점씩 쌓아 만든다
  const rnd = () => Math.random() * 2 - 1, uni = (a, b) => a + (b - a) * Math.random();
  /** 울림통 하나 (2극 공명). r 초 만에 잦아든다 */
  function mode(rate, f, r) { const p = Math.exp(-6.9 / (r * rate)), a = 2 * p * Math.cos(2 * Math.PI * f / rate), b = -p * p; let y1 = 0, y2 = 0; const g = Math.sqrt(1 - p * p) * Math.sin(2 * Math.PI * f / rate) ; return x => { const y = x * g + a * y1 + b * y2; y2 = y1; y1 = y; return y; }; }
  function highp(rate, f) { let l = 0, l2 = 0; const k = 1 - Math.exp(-2 * Math.PI * f / rate); return x => { l += k * (x - l); const y = x - l; l2 += k * (y - l2); return y - l2; }; }
  /** 들쭉날쭉한 힘: f Hz 로 흔들리는 0~1 */
  function unsteady(rate, f) { let a = Math.random(), b = Math.random(), t = 0; const n = rate / f; return () => { if ((t += 1) >= n) { t = 0; a = b; b = Math.random(); } const u = t / n; return a + (b - a) * u * u * (3 - 2 * u); }; }
  const hump = (t, a, r) => t < 0 ? 0 : t < a ? Math.sin(t / a * Math.PI / 2) ** 2 : Math.exp(-(t - a) / r);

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
  /** 여러 소리를 시간차로 겹친다 */
  function mix(rate, sec, list) { const d = new Float32Array(Math.round(rate * sec)); for (const [src, at, v] of list) { const o = Math.round(at * rate); for (let i = 0; i < src.length && i + o < d.length; i++) d[i + o] += src[i] * v; } return d; }
  // 한 번 만든 소리는 변주 5개로 저장해 두고 돌려 쓴다
  const store = new Map(), LOUD = { b: .07, h: .13, a: .1, n: .08, f: .14, s: .1, g: .08, c: .07 };   // 종류별 크기 (가장 센 50ms 의 평균)
  /** 변주마다 크기가 들쭉날쭉하지 않게 맞춘다 */
  function level(d, rate, want) { const w = Math.round(rate * .05); let top = 0, pk = 0; for (let s = 0; s < d.length; s += w >> 1) { let e = 0; for (let i = s; i < Math.min(d.length, s + w); i++) { e += d[i] * d[i]; pk = Math.max(pk, Math.abs(d[i])); } top = Math.max(top, Math.sqrt(e / w)); } const g = Math.min(want / (top || 1), .85 / (pk || 1)); for (let i = 0; i < d.length; i++) d[i] *= g; }
  function buffer(c, key, make, i) {
    const id = key + i + '@' + c.sampleRate; let b = store.get(id);
    if (!b) { const d = make(c.sampleRate, i), n = d.length, end = Math.round(c.sampleRate * .008); level(d, c.sampleRate, LOUD[key[0]]); for (let j = 0; j < end; j++) d[n - 1 - j] *= j / end; b = c.createBuffer(1, n, c.sampleRate); b.copyToChannel(d, 0); store.set(id, b); }
    return b;
  }
  /** 작은 방에서 난 것처럼 벽에 부딪힌 소리를 조금 섞는다 */
  function room(c, out) { const g = c.createGain(); g.connect(out); for (const [dt, v, f] of [[.0071, .2, 3200], [.0127, .14, 2400], [.0213, .09, 1700]]) { const d = c.createDelay(.05), a = c.createGain(), b = c.createBiquadFilter(); d.delayTime.value = dt; a.gain.value = v; b.type = 'lowpass'; b.frequency.value = f; g.connect(d); d.connect(b); b.connect(a); a.connect(out); } return g; }
  const shot = (name, say, key, make) => ({ name, say, key, gain: 1, play(c, out, t, k, i) { const s = c.createBufferSource(); s.buffer = buffer(c, key, make, i); s.playbackRate.value = k; s.connect(room(c, out)); s.start(t); } });
  const V = [1, 1.07, .94, 1.12, .9];


  /** 종이 나팔: 떨리는 입술 소리를 고깔 통에 불어 넣는다. notes: [시작, 길이, 높이][] */
  function horn(rate, sec, notes, k) {
    const n = Math.round(rate * sec), d = new Float32Array(n), tube = [[620, .006, 1], [1180, .005, .9], [2050, .004, .55], [3100, .003, .25]].map(([f, t, v]) => [mode(rate, f, t), v]), wob = unsteady(rate, 9), air = unsteady(rate, 60), hp = highp(rate, 250); let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate; let e = 0, f = 300;
      for (const [s, len, h] of notes) if (t >= s && t < s + len + .08) { const u = t - s; e = Math.min(1, u / .018) * (u < len ? 1 - .25 * u / len : .75 * Math.exp(-(u - len) / .018)); f = h * (1 - .1 * Math.exp(-u / .03)) * (1 + .03 * (wob() - .5)); }
      ph += f * k / rate; if (ph > 1) ph -= 1;
      const reed = ph < .3 ? Math.sin(Math.PI * ph / .3) ** 2 : 0, x = (reed - .15) * e + rnd() * .09 * e * air(); let y = 0;
      for (const [q, v] of tube) y += q(x) * v;
      d[i] = hp(y);
    }
    return d;
  }
  /** 나무 막대를 통통. notes: [시작, 높이, 세기][] */
  const wood = (rate, sec, notes) => mix(rate, sec, notes.map(([t, f, v]) => [knock(rate, .4, { modes: [[f, .26, 1], [f * 3.93, .05, .35], [f * 9.2, .015, .2]], hit: .0012, k: 1 }), t, v]));
  /** 맨발로 타박타박 */
  const foot = (rate, k) => knock(rate, .1, { modes: [[210, .03, 1], [390, .018, .7], [900, .006, .25]], hit: .004, k });
  const BUTTON = [
    shot('두꺼운 종이 톡', '손톱으로 톡', 'b0', (r, i) => knock(r, .09, { modes: [[1720, .011, 1], [2480, .008, .8], [3650, .005, .6]], hit: .0012, k: V[i], hp: 1300 })),
    shot('색종이 집기', '사락, 집어 드는 소리', 'b1', (r, i) => rustle(r, .17, { rate0: 2600, f: 2500, k: V[i], shape: t => hump(t, .018, .035) + .55 * hump(t - .07, .01, .022) })),
    shot('뽁뽁이', '톡 터지는 작은 비닐', 'b2', (r, i) => mix(r, .12, [[knock(r, .06, { modes: [[1680, .007, 1], [2250, .006, 1], [3300, .004, .5]], hit: .0005, k: V[i], hp: 1300 }), .012, 1], [rustle(r, .08, { rate0: 1500, f: 3200, k: V[i], shape: t => .5 * hump(t, .01, .018) }), 0, .35]]))
  ];
  // 도레미솔라: 찾을 때마다 한 칸씩 올라간다
  const UP = [523, 587, 659, 784, 880, 1047], steady = s => (s.steady = true, s);
  const KINDS = {
    button: { title: '버튼', list: BUTTON },
    call: { title: '부르기', list: [shot('종이 나팔', '뿌, 뿌우', 'h0', (r, i) => horn(r, .62, [[0, .1, 392], [.17, .3, 330 + i * 4]], V[i]))] },
    answer: { title: '폴짝', list: [shot('통통', '여럿이 폴짝', 'a0', (r, i) => mix(r, .5, Array.from({ length: 7 }, (_, j) => [foot(r, uni(1, 1.7)), .03 + j * .05 + uni(0, .03), uni(.4, 1)])))] },
    nope: { title: '다른 리하', list: [shot('도리도리', '통 통', 'n0', (r, i) => mix(r, .34, [[knock(r, .15, { modes: [[440, .05, 1], [1150, .012, .3]], hit: .002, k: V[i] }), 0, .8], [knock(r, .15, { modes: [[350, .06, 1], [960, .012, .3]], hit: .002, k: V[i] }), .12, 1]]))] },
    find: { title: '찾았다', list: [steady(shot('나무 막대', '통통통', 'f0', (r, i) => wood(r, .85, [[0, UP[i] / 1.335, .6], [.09, UP[i], .8], [.2, UP[Math.min(5, i + 1)] * 1.25, 1]])))] },
    step: { title: '타박타박', list: [shot('맨발', '타박', 's0', (r, i) => foot(r, V[i] * 1.1))] },
    gim: { title: '김', list: [shot('김 바스락', '바사삭', 'g0', (r, i) => rustle(r, .3, { rate0: 3200, f: 2300, k: V[i], shape: t => hump(t, .012, .04) + .7 * hump(t - .11, .01, .05) }))] },
    bite: { title: '앙', list: [shot('앙 바사삭', '김밥을 앙', 'g1', (r, i) => mix(r, .36, [[rustle(r, .16, { rate0: 5200, f: 2000, k: V[i], shape: t => hump(t, .006, .03) }), 0, 1], [foot(r, V[i] * 1.3), .004, .8], [rustle(r, .2, { rate0: 2200, f: 2600, k: V[i], shape: t => hump(t, .02, .04) }), .13, .5]]))] },
    cheer: { title: '소환 성공', list: [steady(shot('나무 막대와 종이 꽃가루', '통통통 사라락', 'f9', r => mix(r, 1.9, [[wood(r, 1.5, [[0, 523, .7], [.11, 659, .7], [.22, 784, .8], [.33, 1047, 1], [.52, 784, .6], [.63, 1047, 1], [.63, 1319, .6]]), 0, 1], [rustle(r, 1.4, { rate0: 900, f: 2600, k: 1, shape: t => hump(t, .2, .35) }), .3, .5]])))] }
  };

  class Sfx {
    constructor(pick) { this.pick = Object.assign({ button: 0 }, pick); this.last = {}; this.at = {}; }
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
    /** 한 번 나는 소리. variant = 변주를 직접 고른다, force = 세기 0~1 */
    play(kind, { variant, force = 1, delay = 0 } = {}) {
      const c = this.wake(); if (!c) return;
      const now = performance.now(), before = this.at[kind]; if (before && now - before < 60) return; this.at[kind] = now;   // 겹쳐서 커지지 않게
      let i = variant; if (i === undefined) { do i = Math.floor(Math.random() * 5); while (i === this.last[kind]); this.last[kind] = i; }
      const list = KINDS[kind].list, s = list[this.pick[kind] || 0] || list[0], k = s.steady ? 1 : 1 + (Math.random() * 2 - 1) * .05, g = c.createGain();
      g.gain.value = (.45 + .55 * force) * Math.pow(10, (Math.random() * 3 - 1.5) / 20); g.connect(this.out);
      s.play(c, g, c.currentTime + .005 + delay, k, i);
    }
    /** root 안의 버튼마다 소리를 붙인다. 눌리는 순간 나고, 아직 소리를 못 켠 첫 터치나 키보드면 click 때 난다. skip = 따로 소리 나는 버튼 */
    buttons(root, skip = '') {
      let done = null; const find = e => { const b = e.target.closest && e.target.closest('button'); return b && !(skip && b.matches(skip)) ? b : null; };
      root.addEventListener('pointerdown', e => { const b = find(e); done = null; if (b && this.c && this.c.state === 'running') { this.play('button'); done = b; } }, true);
      root.addEventListener('click', e => { const b = find(e); if (b && done !== b) this.play('button'); done = null; }, true);
    }
  }
  window.Sfx = Sfx; window.SFX_KINDS = KINDS;
})();
