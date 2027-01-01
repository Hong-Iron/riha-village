/* 복복복 소리. 재료(마찰·눌림·잔 알갱이)와 버튼 소리는 '말랑 볼' sfx.js 에서 가져왔다.
 * 쓰담 = 천이 스치는 결, 효자손 = 사각사각, 복 = 낮고 둥근 두드림, 깜짝 = 종이가 휙, 단계 = 나무 토막 셋
 */
(function () {
  'use strict';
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
  const store = new Map(), LOUD = { b: .07, k: .15, w: .09, s: .1, t: .06, o: .16 };   // 종류별 크기 (가장 센 50ms 의 평균)
  /** 변주마다 크기가 들쭉날쭉하지 않게 맞춘다 */
  function level(d, rate, want) { const w = Math.round(rate * .05); let top = 0, pk = 0; for (let s = 0; s < d.length; s += w >> 1) { let e = 0; for (let i = s; i < Math.min(d.length, s + w); i++) { e += d[i] * d[i]; pk = Math.max(pk, Math.abs(d[i])); } top = Math.max(top, Math.sqrt(e / w)); } const g = Math.min(want / (top || 1), .85 / (pk || 1)); for (let i = 0; i < d.length; i++) d[i] *= g; }
  function buffer(c, key, make, i) {
    const id = key + i + '@' + c.sampleRate; let b = store.get(id);
    if (!b) { const d = make(c.sampleRate, i), n = d.length, end = Math.round(c.sampleRate * .008); level(d, c.sampleRate, LOUD[key[0]]); if (key[0] !== 's' && key[0] !== 't') for (let j = 0; j < end; j++) d[n - 1 - j] *= j / end; b = c.createBuffer(1, n, c.sampleRate); b.copyToChannel(d, 0); store.set(id, b); }
    return b;
  }
  /** 작은 방에서 난 것처럼 벽에 부딪힌 소리를 조금 섞는다 */
  function room(c, out) { const g = c.createGain(); g.connect(out); for (const [dt, v, f] of [[.0071, .2, 3200], [.0127, .14, 2400], [.0213, .09, 1700]]) { const d = c.createDelay(.05), a = c.createGain(), b = c.createBiquadFilter(); d.delayTime.value = dt; a.gain.value = v; b.type = 'lowpass'; b.frequency.value = f; g.connect(d); d.connect(b); b.connect(a); a.connect(out); } return g; }
  const shot = (name, say, key, make) => ({ name, say, key, gain: 1, play(c, out, t, k, i) { const s = c.createBufferSource(); s.buffer = buffer(c, key, make, i); s.playbackRate.value = k; s.connect(room(c, out)); s.start(t); } });
  const V = [1, 1.07, .94, 1.12, .9];

  const wood = (f, k) => r => knock(r, .2, { modes: [[f, .05, 1], [f * 2.7, .02, .35], [f * 5.1, .008, .2]], hit: .002, k });
  const ONCE = {
    button: shot('두꺼운 종이 톡', '손톱으로 톡', 'b0', (r, i) => knock(r, .09, { modes: [[1720, .011, 1], [2480, .008, .8], [3650, .005, .6]], hit: .0012, k: V[i], hp: 1300 })),
    bok: shot('복', '', 'k0', (r, i) => mix(r, .16, [[knock(r, .14, { modes: [[240, .045, 1], [430, .022, .6]], hit: .004, k: V[i] }), 0, .8], [flesh(r, .14, { a: .008, r: .022, top: 620, body: [[230, .03, .8]], sticky: 60, k: V[i] }), 0, .6]])),
    whoosh: shot('깜짝', '', 'w0', (r, i) => mix(r, .4, [[breath(r, .36, { a: .07, r: .06, top: 2600, k: V[i] }), 0, 1], [rustle(r, .2, { rate0: 2200, f: 2600, k: V[i], shape: t => hump(t, .02, .05) }), .05, .4]])),
    spot: shot('꽃 톡', '', 'w1', (r, i) => mix(r, .3, [[wood(620, V[i])(r), 0, .7], [rustle(r, .2, { rate0: 2400, f: 2700, k: V[i], shape: t => hump(t, .012, .04) }), .02, .5]])),
    clear: shot('한 단계', '', 'o0', r => mix(r, .6, [[wood(440, 1)(r), 0, .7], [wood(554, 1)(r), .12, .8], [wood(660, 1)(r), .24, 1], [rustle(r, .3, { rate0: 1800, f: 2600, k: 1, shape: t => hump(t, .03, .08) }), .22, .25]])),
    done: shot('활짝', '', 'o1', r => mix(r, 1.3, [[440, 0], [554, .13], [660, .26], [880, .42], [660, .62], [880, .76]].map(([f, t]) => [wood(f, 1)(r), t, .9]).concat([[rustle(r, .7, { rate0: 2600, f: 2600, k: 1, shape: t => hump(t, .1, .2) }), .4, .35]])))
  };
  const LOOP = {
    stroke: { key: 's0', lo: 500, hi: 900, make: r => loop(r, 2.2, n => { const d = new Float32Array(n), u = unsteady(r, 34), w = unsteady(r, 7), lp = lowp(r), hp = highp(r, 180); for (let i = 0; i < n; i++) d[i] = hp(lp(rnd() * (.3 + .7 * u()) * (.5 + .5 * w()), 1100)); return d; }) },
    scratch: { key: 't0', lo: 1800, hi: 3600, make: r => loop(r, 2.2, n => { const a = rustle(r, n / r, { rate0: 900, f: 1500, k: 1, shape: () => .8 }), d = new Float32Array(n), u = unsteady(r, 16), lp = lowp(r); for (let i = 0; i < n; i++) d[i] = ((a[i] || 0) * .8 + lp(rnd(), 1800) * .12) * (.3 + .7 * u()); return d; }) }
  };

  class Sfx {
    constructor() { this.last = {}; this.at = {}; this.loops = {}; try { this.off = localStorage.getItem('riha-bok-mute') === '1'; } catch (_) { this.off = false; } }
    /** 첫 터치 뒤에만 소리를 켤 수 있다 */
    wake() {
      if (!this.c) {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
        this.c = new C(); const l = this.c.createDynamicsCompressor(); l.threshold.value = -8; l.ratio.value = 8; l.attack.value = .002; l.release.value = .08;
        this.out = this.c.createGain(); this.out.gain.value = this.off ? 0 : .8; this.out.connect(l); l.connect(this.c.destination);
      }
      if (this.c.state !== 'running') this.c.resume().catch(() => {});
      return this.c;
    }
    mute(off) { this.off = off; try { localStorage.setItem('riha-bok-mute', off ? '1' : '0'); } catch (_) { /* 저장을 막아 둔 브라우저 */ } if (this.out) this.out.gain.setTargetAtTime(off ? 0 : .8, this.c.currentTime, .01); }
    play(kind, { force = 1, pitch = 1 } = {}) {
      const c = this.c; if (!c || c.state !== 'running') return;
      const now = performance.now(); if (now - (this.at[kind] || -1e9) < 60) return; this.at[kind] = now;
      let i; do i = Math.floor(Math.random() * 5); while (i === this.last[kind]); this.last[kind] = i;
      const g = c.createGain(); g.gain.value = (.45 + .55 * force) * Math.pow(10, uni(-1.5, 1.5) / 20); g.connect(this.out);
      ONCE[kind].play(c, g, c.currentTime + .005, pitch * uni(.97, 1.03), i);
    }
    /** 손이 움직이는 동안만 나는 소리. a = 빠르기 0~1 */
    rub(kind, a) {
      const c = this.c; if (!c || c.state !== 'running') return;
      let p = this.loops[kind];
      if (!p) { const q = LOOP[kind], s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = buffer(c, q.key, q.make, 0); s.loop = true; f.type = 'lowpass'; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.out); s.start(); p = this.loops[kind] = { s, f, g, q }; }
      const t = c.currentTime; p.f.frequency.setTargetAtTime(p.q.lo + (p.q.hi - p.q.lo) * a, t, .04); p.s.playbackRate.setTargetAtTime(.9 + .25 * a, t, .05);
      p.g.gain.cancelScheduledValues(t); p.g.gain.setTargetAtTime(.25 + .6 * a, t, .03); p.g.gain.setTargetAtTime(0, t + .07, .05);
    }
    buttons(root) {
      let done = null; const find = e => e.target.closest && e.target.closest('button');
      root.addEventListener('pointerdown', e => { const b = find(e); done = null; if (b && this.c && this.c.state === 'running') { this.play('button'); done = b; } }, true);
      root.addEventListener('click', e => { const b = find(e); if (b && done !== b) { this.wake(); this.play('button'); } done = null; }, true);
      for (const t of ['pointerdown', 'pointerup', 'touchend', 'click']) addEventListener(t, () => this.wake(), { capture: true, passive: true });
    }
  }
  window.Sfx = Sfx;
})();
