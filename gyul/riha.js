/* 리하 사진. 표정은 같은 날 찍은 실제 사진 넉 장을 얼굴 위치에 맞춰 바꿔 보여 주고,
 * 볼은 귤이 든 쪽 안에서만 조금 부풀린다. 좌표는 모두 사진(1000 x 1134) 안의 위치다. */
(function () {
  'use strict';
  const W = 1000, H = 1134, FACES = ['open', 'shut', 'chew', 'yum'];
  const MOUTH = { open: [501, 580], shut: [495, 574], chew: [503, 580], yum: [508, 551] };
  const CHEEK = [{ x: 400, y: 546, out: -1 }, { x: 604, y: 546, out: 1 }], RAD = 82;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /** 화면을 그리지 않는 탭에서도 멈추지 않게 타이머를 함께 건다 */
  const frame = f => { let done = false; const go = () => { if (!done) { done = true; f(performance.now()); } }; requestAnimationFrame(go); setTimeout(go, 70); };

  class Riha {
    constructor(canvas) {
      this.el = canvas; this.g = canvas.getContext('2d'); this.img = {}; this.face = 'shut'; this.s = 1;
      this.cheeks = CHEEK.map(c => ({ ...c, full: 0, now: 0, v: 0 })); this.chewing = 0; this.on = false;
    }
    load(onfail) {
      return Promise.all(FACES.map(n => new Promise((ok, no) => {
        const i = new Image(); i.onload = () => { this.img[n] = i; ok(); }; i.onerror = () => no(new Error(n)); i.src = `img/${n}.webp`;
      })));
    }
    /** x, y: 사진의 왼쪽 위가 놓일 자리, s: 배율 */
    place(x, y, s) {
      this.x = x; this.y = y; this.s = s;
      const q = this.q = s * Math.min(2, window.devicePixelRatio || 1), c = this.el;
      c.width = Math.round(W * q); c.height = Math.round(H * q);
      c.style.cssText = `left:${x}px;top:${y}px;width:${W * s}px;height:${H * s}px`;
      this.pic = {}; this.patch = {};
      for (const n of FACES) {
        const o = document.createElement('canvas'); o.width = c.width; o.height = c.height;
        const g = o.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(this.img[n], 0, 0, c.width, c.height); this.pic[n] = o;
        // 파일로 바로 열면 픽셀을 못 읽는다. 그때는 볼만 안 부풀고 놀이는 된다
        try { this.patch[n] = CHEEK.map(k => { const r = Math.ceil(RAD * q), x0 = Math.round(k.x * q) - r, y0 = Math.round(k.y * q) - r; return { r, x0, y0, d: g.getImageData(x0, y0, 2 * r, 2 * r), out: g.createImageData(2 * r, 2 * r) }; }); } catch (_) { this.patch[n] = null; }
      }
      this.draw();
    }
    mouth(n = this.face) { const m = MOUTH[n]; return { x: this.x + m[0] * this.s, y: this.y + m[1] * this.s }; }
    show(n) { if (this.face !== n) { this.face = n; this.draw(); } }
    /** 볼 안에 귤 넣기. i: 0 왼쪽, 1 오른쪽 */
    fill(i, full) { const c = this.cheeks[i]; c.full = full; c.v += 2.6; this.run(); }
    empty() { for (const c of this.cheeks) c.full = 0; this.run(); }
    poke(px, py) {
      const x = (px - this.x) / this.s, y = (py - this.y) / this.s;
      const c = this.cheeks.find(c => Math.hypot(x - c.x, y - c.y) < RAD * 1.05); if (!c) return false;
      c.v = -7; this.run(); return true;
    }
    chew(ms) { this.chewing = performance.now() + ms; this.run(); }
    run() { if (this.on) return; this.on = true; let last = performance.now(); const step = t => {
      let dt = Math.min(.05, (t - last) / 1000), busy = t < this.chewing; last = t;
      for (const c of this.cheeks) { for (let k = 0; k < 3; k++) { const h = dt / 3; c.v += (-210 * (c.now - c.full) - 15 * c.v) * h; c.now = clamp(c.now + c.v * h, -.75, 1.5); } if (Math.abs(c.v) > .02 || Math.abs(c.now - c.full) > .004) busy = true; }
      this.draw(t); if (busy) frame(step); else { for (const c of this.cheeks) { c.now = c.full; c.v = 0; } this.draw(t); this.on = false; }
    }; frame(step); }
    draw(t = 0) {
      if (!this.pic) return;
      const g = this.g, n = this.face; g.clearRect(0, 0, this.el.width, this.el.height); g.drawImage(this.pic[n], 0, 0);
      const left = this.chewing - t, wob = left > 0 && t ? .2 * Math.min(1, left / 250) : 0;
      if (this.patch[n] && n !== 'yum') this.cheeks.forEach((c, i) => { const a = c.now + wob * Math.sin(t / 72 + i * Math.PI) * (.4 + Math.min(1, c.full)); if (Math.abs(a) > .008) this.bulge(this.patch[n][i], a, c.out, i, n); });
    }
    /** 동그란 범위 안에서만 볼록하게. 가장자리로 갈수록 0 이라 둘레와 매끈하게 이어진다 */
    bulge(p, a, out, i, n) {
      const { r, d, x0, y0 } = p, S = d.data, D = p.out.data, w = 2 * r, q = this.q, mag = .2 * a, sx = 11 * q * a * out, sy = 4 * q * a;
      for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4, dx = x - r, dy = y - r, u = 1 - (dx * dx + dy * dy) / (r * r);
        if (u <= 0) { D[o] = S[o]; D[o + 1] = S[o + 1]; D[o + 2] = S[o + 2]; D[o + 3] = S[o + 3]; continue; }
        const k = u * u, fx = clamp(r + dx * (1 - mag * k) - sx * k, 0, w - 1.001), fy = clamp(r + dy * (1 - mag * k) - sy * k, 0, w - 1.001);
        const ix = fx | 0, iy = fy | 0, ax = fx - ix, ay = fy - iy, e = (iy * w + ix) * 4, f = e + w * 4;
        const w0 = (1 - ax) * (1 - ay) * S[e + 3], w1 = ax * (1 - ay) * S[e + 7], w2 = (1 - ax) * ay * S[f + 3], w3 = ax * ay * S[f + 7], A = w0 + w1 + w2 + w3;
        if (A > 0) for (let j = 0; j < 3; j++) D[o + j] = (S[e + j] * w0 + S[e + 4 + j] * w1 + S[f + j] * w2 + S[f + 4 + j] * w3) / A;
        D[o + 3] = A;
      }
      this.g.putImageData(p.out, x0, y0);
    }
  }
  Riha.W = W; Riha.H = H; Riha.CX = 501; Riha.frame = frame;
  window.Riha = Riha;
})();
