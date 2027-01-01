/* 말랑 엔진: 사진을 촘촘한 격자에 입히고, 격자 점마다 스프링을 달아 늘어나고 출렁이게 한다.
 *
 * 좌표: "사진 좌표" = 사진 폭을 1로 둔 좌표 (x: 0~1, y: 0~높이/폭)
 * 격자 점마다 dx,dy(밀린 양)와 h(눌림 -, 볼록 +)를 스프링으로 계산한다.
 * 화면 디자인은 전혀 모르며, 바깥에는 이벤트만 알린다:
 *   grab / poke / stretch / release   (detail: {photo, zone, amount})
 */
(function () {
  'use strict';

  const TUNING = {
    cells: 72,        // 가로 격자 수
    stiffness: 900,   // 되돌아오는 힘 (클수록 빠르게 출렁)
    damping: 7,       // 놓은 뒤 흔들림이 잦아드는 정도 (작을수록 오래 출렁)
    holdDamping: 34,  // 잡고 있는 동안의 감쇠
    coupling: 1500,   // 이웃 점으로 출렁임이 번지는 정도
    maxPull: 1.05,    // 최대로 늘어나는 길이 (구역 grip 의 배수)
    pressDepth: 1,    // 눌림 깊이
    minHold: 0.09,    // 톡 건드려도 눌림이 보이도록 유지하는 최소 시간(초)
    shade: 0.1      // 눌림/볼록 음영 세기
  };
  const STEP = 1 / 120;

  const VS = `
    attribute vec2 rest; attribute vec2 disp; attribute vec2 slope;
    uniform vec2 scale, offset; uniform float aspect;
    varying vec2 uv; varying vec2 g;
    void main() {
      uv = vec2(rest.x, rest.y / aspect); g = slope;
      vec2 p = (rest + disp) * scale + offset;
      gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.);
    }`;
  const FS = `
    precision mediump float;
    uniform sampler2D tex; uniform float shade; uniform float line;
    varying vec2 uv; varying vec2 g;
    void main() {
      if (line > .5) { gl_FragColor = vec4(0., .35, .9, .35) * vec4(.35,.35,.35,1.); return; }
      if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) discard;
      vec4 c = texture2D(tex, uv);
      float l = clamp(dot(g, vec2(.55, .83)) * shade, -.32, .25);
      c.rgb = clamp(c.rgb * (1. + l) + l * .16 * c.a, vec3(0.), vec3(c.a));  // 더하기 항: 어두운 옷에서도 눌림이 보이게
      gl_FragColor = c;
    }`;

  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  class SquishyEngine extends EventTarget {
    constructor(canvas, tuning) {
      super();
      this.canvas = canvas;
      this.t = Object.assign({}, TUNING, tuning);
      this.grabs = new Map();
      this.debug = false;
      this.photo = null;
      const gl = this.gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
      if (!gl) throw new Error('이 브라우저에서는 WebGL을 쓸 수 없어요.');
      this._initGL();
      this._bindPointers();
      new ResizeObserver(() => this._layout()).observe(canvas);
      let last = performance.now(), acc = 0;
      const frame = now => {
        acc += Math.min(0.05, (now - last) / 1000); last = now;
        while (acc >= STEP) { this.step(STEP); acc -= STEP; }
        this.draw();
        if (this.onframe) this.onframe();   // 녹화: 그린 바로 그 순간에만 캔버스를 옮겨 담을 수 있다
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }

    _initGL() {
      const gl = this.gl, mk = (type, src) => {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const p = this.prog = gl.createProgram();
      gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(p); gl.useProgram(p);
      this.loc = {};
      for (const n of ['scale', 'offset', 'aspect', 'shade', 'line']) this.loc[n] = gl.getUniformLocation(p, n);
      this.buf = {};
      for (const n of ['rest', 'disp', 'slope']) {
        this.buf[n] = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buf[n]);
        const a = gl.getAttribLocation(p, n);
        gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      }
      this.buf.tri = gl.createBuffer(); this.buf.lines = gl.createBuffer();
      this.tex = gl.createTexture();
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }

    /** photo: {id, src, w, h, zones:[{name, x, y, rx, ry, grip}]}  x,y,rx,ry 는 사진 안의 비율(0~1), grip 은 사진 폭 기준
     *  선택: image = src 대신 쓸 그림, place(w, h, A) = 화면 안의 자리 {fit, x, y} (CSS px) */
    async load(photo) {
      const ticket = this._ticket = {};
      const img = photo.image || new Image();   // image: 이미 읽어 둔 그림이나 캔버스
      // img.decode() 는 가려진 탭에서 끝나지 않을 수 있어 onload 를 쓴다
      if (!photo.image) await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('사진을 읽지 못했어요: ' + photo.id)); img.src = photo.src; });
      if (ticket !== this._ticket) return;   // 그사이 다른 사진을 골랐다면 무시
      const gl = this.gl, A = photo.h / photo.w;
      this.grabs.clear();
      this.photo = photo; this.A = A;
      this.zones = photo.zones.map(z => ({ name: z.name, x: z.x, y: z.y * A, rx: z.rx, ry: z.ry * A, grip: z.grip }));
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this._buildMesh();
      this._layout();
    }

    _buildMesh() {
      const gl = this.gl, nx = this.t.cells + 1, ny = Math.round(this.t.cells * this.A) + 1, n = nx * ny;
      this.nx = nx; this.ny = ny; this.n = n; this.cell = 1 / (nx - 1);
      this.rest = new Float32Array(n * 2);
      this.disp = new Float32Array(n * 2); this.slope = new Float32Array(n * 2);
      for (const k of ['dx', 'dy', 'h', 'vx', 'vy', 'vh', 'gx', 'gy', 'gh', 'mask']) this[k] = new Float32Array(n);
      for (let j = 0, i = 0; j < ny; j++) for (let k = 0; k < nx; k++, i++) {
        const x = k / (nx - 1), y = j / (ny - 1) * this.A;
        this.rest[2 * i] = x; this.rest[2 * i + 1] = y;
        let keep = 1;
        for (const z of this.zones) keep *= 1 - smooth(2.3, 0.7, Math.hypot((x - z.x) / z.rx, (y - z.y) / z.ry));
        this.mask[i] = 1 - keep;             // 1 = 아주 말랑, 0 = 고정
      }
      const tri = [], ln = [];
      for (let j = 0; j < ny - 1; j++) for (let k = 0; k < nx - 1; k++) {
        const a = j * nx + k, b = a + 1, c = a + nx, d = c + 1;
        tri.push(a, b, c, b, d, c); ln.push(a, b, a, c);
      }
      this.nTri = tri.length; this.nLine = ln.length;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf.rest); gl.bufferData(gl.ARRAY_BUFFER, this.rest, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buf.tri); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(tri), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buf.lines); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ln), gl.STATIC_DRAW);
    }

    /** 사진을 캔버스 안에 맞춘다. 옆으로 늘어날 자리를 남긴다. */
    _layout() {
      const c = this.canvas, r = Math.min(2, window.devicePixelRatio || 1);
      const w = c.clientWidth, h = c.clientHeight;
      c.width = Math.round(w * r); c.height = Math.round(h * r);
      if (!this.photo || !w || !h) return;
      if (this.photo.place) { this.view = { ...this.photo.place(w, h, this.A), w, h }; return; }
      const fit = Math.min(w * 0.8, h * 0.94 / this.A);   // 사진 폭 (CSS px)
      this.view = { fit, x: (w - fit) / 2, y: h - fit * this.A - h * 0.02, w, h };
    }

    _toPhoto(e) {
      const b = this.canvas.getBoundingClientRect(), v = this.view;
      return [(e.clientX - b.left - v.x) / v.fit, (e.clientY - b.top - v.y) / v.fit];
    }

    /** 지금 화면에서 그 위치에 보이는 살(격자 점)을 찾는다. 출렁이는 중에도 정확히 잡힌다. */
    _pick(x, y) {
      let best = -1, bd = 1e9;
      for (let i = 0; i < this.n; i++) {
        const ex = this.rest[2 * i] + this.dx[i] - x, ey = this.rest[2 * i + 1] + this.dy[i] - y, d = ex * ex + ey * ey;
        if (d < bd) { bd = d; best = i; }
      }
      if (best < 0 || bd > this.cell * this.cell * 4) return null;
      const px = x - this.dx[best], py = y - this.dy[best];
      let zone = null, zd = 1.3;
      for (const z of this.zones) {
        const d = Math.hypot((px - z.x) / z.rx, (py - z.y) / z.ry);
        if (d < zd) { zd = d; zone = z; }
      }
      return zone && { px, py, zone };
    }

    _bindPointers() {
      const c = this.canvas;
      c.style.touchAction = 'none';
      c.addEventListener('pointerdown', e => {
        if (!this.photo || e.button > 0) return;
        const [x, y] = this._toPhoto(e), hit = this._pick(x, y);
        if (!hit) return;
        e.preventDefault();
        try { c.setPointerCapture(e.pointerId); } catch (_) { /* 이미 떨어진 손가락 */ }
        this.grabs.set(e.pointerId, { ...hit, sx: x, sy: y, tx: 0, ty: 0, age: 0, up: false, far: 0 });
        c.style.cursor = 'grabbing';
        this._emit('grab', hit.zone, 0);
      });
      c.addEventListener('pointermove', e => {
        const g = this.grabs.get(e.pointerId);
        if (g && !g.up) {
          const [x, y] = this._toPhoto(e);
          this._pull(g, x - g.sx, y - g.sy);
        } else if (e.pointerType === 'mouse' && this.photo) {
          c.style.cursor = this._pick(...this._toPhoto(e)) ? 'grab' : 'default';
        }
      });
      const up = e => {
        const g = this.grabs.get(e.pointerId);
        if (!g || g.up) return;
        g.up = true; c.style.cursor = 'default';
        // 같은 손가락 번호로 곧바로 다시 눌러도 겹치지 않게 키를 바꿔 둔다
        this.grabs.delete(e.pointerId); this.grabs.set(Symbol(), g);
      };
      c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('lostpointercapture', up);
      c.addEventListener('contextmenu', e => e.preventDefault());
    }

    /** 멀리 당길수록 점점 뻑뻑해진다 */
    _pull(g, x, y) {
      const d = Math.hypot(x, y), max = g.zone.grip * this.t.maxPull;
      const s = d > 1e-6 ? max * Math.tanh(d / max) / d : 0;
      g.tx = x * s; g.ty = y * s;
      const amount = d * s / max;
      g.far = Math.max(g.far, amount);
      if (amount > 0.08) this._emit('stretch', g.zone, amount);
    }

    _emit(type, zone, amount) {
      this.dispatchEvent(new CustomEvent(type, { detail: { photo: this.photo.id, zone: zone.name, amount } }));
    }

    step(dt) {
      if (!this.photo) return;
      const { n, nx, ny, dx, dy, h, vx, vy, vh, gx, gy, gh, mask, rest, t } = this;
      gx.fill(0); gy.fill(0); gh.fill(0);
      for (const [id, g] of this.grabs) {
        g.age += dt;
        if (g.up && g.age >= t.minHold) {
          this.grabs.delete(id);
          this._emit(g.far < 0.12 ? 'poke' : 'release', g.zone, g.far);
          continue;
        }
        const s2 = 2 * g.zone.grip * g.zone.grip, p2 = s2 * 0.5;
        const pulled = Math.hypot(g.tx, g.ty) / (g.zone.grip * t.maxPull);
        const press = t.pressDepth * Math.min(1, g.age / 0.07) * (1 - 0.75 * smooth(0.05, 0.6, pulled));
        for (let i = 0; i < n; i++) {
          const m = mask[i]; if (m < 0.002) continue;
          const ax = rest[2 * i] - g.px, ay = rest[2 * i + 1] - g.py, r2 = ax * ax + ay * ay;
          const w = Math.exp(-r2 / s2) * m, p = Math.exp(-r2 / p2) * m * press;
          gx[i] += g.tx * w - ax * p * 0.52;      // 당김 + 손가락 쪽으로 오므라듦
          gy[i] += g.ty * w - ay * p * 0.52;
          gh[i] += pulled * 0.5 * w - p;
        }
      }
      const K = t.stiffness, C = t.coupling, D = Math.exp(-(this.grabs.size ? t.holdDamping : t.damping) * dt);
      for (let j = 1; j < ny - 1; j++) for (let k = 1, i = j * nx + 1; k < nx - 1; k++, i++) {
        const m = mask[i]; if (m < 0.002) continue;
        const kk = K * (1.5 - 0.5 * m), cc = C * m;  // 가운데는 느리게, 가장자리는 빠르게 → 물결
        vx[i] = (vx[i] + dt * (kk * (gx[i] - dx[i]) + cc * (dx[i - 1] + dx[i + 1] + dx[i - nx] + dx[i + nx] - 4 * dx[i]))) * D;
        vy[i] = (vy[i] + dt * (kk * (gy[i] - dy[i]) + cc * (dy[i - 1] + dy[i + 1] + dy[i - nx] + dy[i + nx] - 4 * dy[i]))) * D;
        vh[i] = (vh[i] + dt * (kk * (gh[i] - h[i]) + cc * (h[i - 1] + h[i + 1] + h[i - nx] + h[i + nx] - 4 * h[i]))) * D;
      }
      for (let i = 0; i < n; i++) { dx[i] += vx[i] * dt; dy[i] += vy[i] * dt; h[i] += vh[i] * dt; }
    }

    draw() {
      const gl = this.gl; if (!this.view) return;
      const { n, nx, ny, disp, slope, dx, dy, h, view: v, loc } = this, q = 0.5 / this.cell;
      for (let i = 0; i < n; i++) { disp[2 * i] = dx[i]; disp[2 * i + 1] = dy[i]; }
      for (let j = 1; j < ny - 1; j++) for (let k = 1, i = j * nx + 1; k < nx - 1; k++, i++) {
        slope[2 * i] = (h[i + 1] - h[i - 1]) * q; slope[2 * i + 1] = (h[i + nx] - h[i - nx]) * q;
      }
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf.disp); gl.bufferData(gl.ARRAY_BUFFER, disp, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf.slope); gl.bufferData(gl.ARRAY_BUFFER, slope, gl.DYNAMIC_DRAW);
      gl.uniform2f(loc.scale, v.fit / v.w, v.fit / v.h); gl.uniform2f(loc.offset, v.x / v.w, v.y / v.h);
      gl.uniform1f(loc.aspect, this.A); gl.uniform1f(loc.shade, this.t.shade); gl.uniform1f(loc.line, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buf.tri); gl.drawElements(gl.TRIANGLES, this.nTri, gl.UNSIGNED_SHORT, 0);
      if (this.debug) {
        gl.uniform1f(loc.line, 1);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buf.lines); gl.drawElements(gl.LINES, this.nLine, gl.UNSIGNED_SHORT, 0);
      }
    }
  }
  window.SquishyEngine = SquishyEngine;
})();
