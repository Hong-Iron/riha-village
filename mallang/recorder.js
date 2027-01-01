/* 플레이 녹화: 마을 풍경 + 제목 + 리하(말랑 캔버스)를 영상용 캔버스 한 장에 모아 그리고 MediaRecorder 로 담는다.
 * 카메라·마이크는 쓰지 않는다. 영상은 이 기기의 메모리에만 있고 어디로도 보내지 않는다. */
(function () {
  'use strict';
  const TYPES = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const WIDTH = 720, FPS = 60, LIMIT = 60;
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('풍경 그림을 읽지 못했어요')); i.src = src; });
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  class PlayRecorder {
    constructor(engine, stage) { this.engine = engine; this.stage = stage; this.busy = false; this.grain = load('grain.png'); this.grain.catch(() => {}); }
    static type() { return window.MediaRecorder && MediaRecorder.isTypeSupported ? TYPES.find(t => MediaRecorder.isTypeSupported(t)) : undefined; }
    static supported() { return !!(PlayRecorder.type() !== undefined && HTMLCanvasElement.prototype.captureStream); }

    /** 풍경 svg 를 그림 한 장으로. 종이결은 svg 안의 그림 대신 캔버스에서 한 번에 입힌다 (사파리는 svg 속 그림을 첫 그리기에 빠뜨릴 수 있다) */
    async _layer(svg, s) {
      const box = document.createElement('div'); box.innerHTML = svg;
      const el = box.firstElementChild; el.querySelectorAll('[fill^="url("]').forEach(n => n.remove()); el.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      const w = +el.getAttribute('width'), h = +el.getAttribute('height'); el.setAttribute('width', w * s); el.setAttribute('height', h * s);
      const img = await load('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(el)));
      const c = canvas(Math.round(w * s), Math.round(h * s)), x = c.getContext('2d'); x.drawImage(img, 0, 0);
      x.globalCompositeOperation = 'source-atop'; await this._paper(x, c.width, c.height, s, .72); return c;
    }
    async _paper(x, w, h, s, alpha) {
      const g = await this.grain, t = canvas(Math.round(200 * s), Math.round(200 * s)); t.getContext('2d').drawImage(g, 0, 0, t.width, t.height);
      x.globalAlpha = alpha; x.fillStyle = x.createPattern(t, 'repeat'); x.fillRect(0, 0, w, h); x.globalAlpha = 1;
    }
    /** 화면의 색종이 제목을 같은 자리에 그린다 */
    async _title(logo, origin, w, h, s) {
      const under = canvas(w, h), top = canvas(w, h), size = parseFloat(getComputedStyle(logo).fontSize), font = `400 ${size}px 'Bagel Fat One', Jua, sans-serif`;
      const at = (x, el) => { let l = el.offsetLeft, t = el.offsetTop; const b = logo.getBoundingClientRect(); l += b.left - origin.left; t += b.top - origin.top;
        x.setTransform(s, 0, 0, s, 0, 0); x.translate(l + el.offsetWidth / 2, t + el.offsetHeight / 2); x.transform(...new DOMMatrix(getComputedStyle(el).transform).toFloat64Array().filter((_, i) => [0, 1, 4, 5, 12, 13].includes(i)));
        x.font = font; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; const m = x.measureText('말'), up = m.fontBoundingBoxAscent, dn = m.fontBoundingBoxDescent; return (up - dn) / 2; };
      const u = under.getContext('2d'), o = top.getContext('2d'); u.lineJoin = 'round'; u.lineWidth = 10;
      const glyphs = [...logo.querySelectorAll('.lb i:not(.sp)')], faces = [...logo.querySelectorAll('.lt i:not(.sp)')];
      for (const [dy, c, blur] of [[5, 'rgba(59,42,30,.25)', 1], [4, '#dcbf85', 0], [0, '#fff', 0]]) glyphs.forEach(el => { const y = at(u, el) + dy; u.filter = 'none'; u.strokeStyle = u.fillStyle = c; u.strokeText(el.textContent, 0, y + blur); u.fillText(el.textContent, 0, y + blur); });
      faces.forEach(el => { const y = at(o, el), ch = el.firstChild.textContent, p = el.querySelector('u'); o.fillStyle = getComputedStyle(el).color; o.fillText(ch, 0, y);
        if (p) o.fillRect(p.offsetLeft - el.offsetWidth / 2, p.offsetTop - el.offsetHeight / 2, p.offsetWidth, p.offsetHeight); });
      o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'source-atop'; await this._paper(o, w, h, s, .75);
      u.setTransform(1, 0, 0, 1, 0, 0); u.drawImage(top, 0, 0); return under;
    }

    /** back/front: 풍경 svg 글, logo: 제목 요소, w: 화면 폭, h: 영상에 담을 높이 (CSS px), app: 기준 요소. 녹화가 돌기 시작하면 끝난다. 결과는 done / stop() 으로 받는다 */
    async start({ back, front, logo, app, w, h, audio }) {
      const s = WIDTH / w, W = WIDTH, H = Math.round(h * s / 2) * 2, c = this.film = canvas(W, H), x = c.getContext('2d', { alpha: false });
      const [b, f] = await Promise.all([this._layer(back, s), this._layer(front, s)]), t = await this._title(logo, app.getBoundingClientRect(), W, H, s);
      b.getContext('2d').globalCompositeOperation = 'source-over'; b.getContext('2d').drawImage(t, 0, 0);
      const full = app.clientHeight, y = Math.max(0, Math.floor((h - 70) * s)), strip = H - y;   // 앞쪽 땅은 아래 띠에만 있다
      this.paint = () => { x.drawImage(b, 0, 0, W, H, 0, 0, W, H); x.drawImage(this.stage, 0, 0, W, full * s); x.drawImage(f, 0, y, W, strip, 0, y, W, strip); };
      this.engine.draw(); this.paint(); this.poster = c.toDataURL('image/jpeg', .85);
      // 시계에 맞춰 찍으면 같은 장면이 두 번 담기거나 빠진다. 그린 직후에 한 장씩 넘긴다
      let stream = c.captureStream(0), track = stream.getVideoTracks()[0];
      if (!track.requestFrame) { stream = c.captureStream(FPS); track = null; }
      if (audio) audio.getAudioTracks().forEach(a => stream.addTrack(a));
      const type = PlayRecorder.type(), chunks = [];
      const r = this.rec = new MediaRecorder(stream, { ...(type && { mimeType: type }), videoBitsPerSecond: 5e6, audioBitsPerSecond: 128e3 });
      this.done = new Promise((ok, no) => {
        r.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
        r.onerror = e => { this._end(); no(e.error || new Error('녹화 오류')); };
        r.onstop = () => { const sec = (performance.now() - this.began) / 1000; this._end(); stream.getVideoTracks().forEach(k => k.stop());
          const mime = (r.mimeType || type || 'video/mp4').split(';')[0], blob = new Blob(chunks, { type: mime });
          blob.size > 1000 ? ok({ blob, mime, sec, poster: this.poster, ext: mime.includes('webm') ? 'webm' : 'mp4', ratio: W / H }) : no(new Error('빈 영상')); };
      });
      this.done.catch(() => {});
      // 화면이 60장보다 빠르면 건너뛰고, 기기가 느려 45장도 못 그리면 고르게 30장으로 낮춘다
      let last = 0, gap = 1000 / FPS, seen = 0, from = 0;
      this.engine.onframe = () => {
        const n = performance.now(); if (!from) from = n;
        if (++seen === 45 && (n - from) / 44 > 22) gap = 1000 / 30;
        if (n - last < gap - 4) return;
        last = n; this.paint(); if (track) track.requestFrame();
      };
      r.start(1000); this.began = performance.now(); this.busy = true;
    }
    _end() { this.engine.onframe = null; this.busy = false; }
    stop() { if (this.rec && this.rec.state !== 'inactive') this.rec.stop(); return this.done; }
  }
  PlayRecorder.LIMIT = LIMIT;
  window.PlayRecorder = PlayRecorder;
})();
