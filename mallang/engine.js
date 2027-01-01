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
    cells: 90,        // 가로 격자 수 (팔과 몸 사이 틈이 격자에 잡힐 만큼 촘촘하게)
    edge: 0,          // 흰 스티커 테두리 굵기(CSS px). 늘어난 모양을 따라 매번 새로 그린다
    stiffness: 900,   // 되돌아오는 힘 (클수록 빠르게 출렁)
    damping: 7,       // 놓은 뒤 흔들림이 잦아드는 정도 (작을수록 오래 출렁)
    holdDamping: 34,  // 잡고 있는 동안의 감쇠
    coupling: 2344,   // 이웃 점으로 출렁임이 번지는 정도
    maxPull: 1.05,    // 최대로 늘어나는 길이 (구역 grip 의 배수)
    pressDepth: 1,    // 눌림 깊이
    minHold: 0.09,    // 톡 건드려도 눌림이 보이도록 유지하는 최소 시간(초)
    shade: 0        // 눌림/볼록 음영 세기. 회색 그늘이 멍처럼 보여 껐다 (사용자 요청)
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

  // 테두리와 그림자: 먼저 그려 둔 사진의 바깥 모양을 따라 흰 띠를 두른다
  const VS2 = `attribute vec2 rest; varying vec2 uv; void main() { uv = rest; gl_Position = vec4(rest * 2. - 1., 0., 1.); }`;
  const FS2 = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform sampler2D tex; uniform vec2 px; uniform float edge; uniform float one;
    varying vec2 uv;
    void main() {
      vec4 c = texture2D(tex, uv);
      if (c.a > .995) { gl_FragColor = c; return; }
      float b = c.a, s = 0.; vec2 d = vec2(edge, 0.);
      for (int i = 0; i < 20; i++) { b = max(b, texture2D(tex, uv + d * px).a); d = mat2(.951057, .309017, -.309017, .951057) * d; }
      d = vec2(edge * .5, 0.);
      for (int i = 0; i < 8; i++) { b = max(b, texture2D(tex, uv + d * px).a); d = mat2(.707107, .707107, -.707107, .707107) * d; }
      b = smoothstep(.25, .8, b);
      if (b < 1.) { d = vec2(edge + 2. * one, 0.);
        for (int i = 0; i < 12; i++) { s += texture2D(tex, uv + (d + vec2(0., 3. * one)) * px).a; d = mat2(.866025, .5, -.5, .866025) * d; }
        s = smoothstep(0., .55, s / 12.) * .3; }
      vec4 o = c + vec4(b * (1. - c.a));
      gl_FragColor = o + vec4(vec3(.23, .165, .118) * s, s) * (1. - o.a);
    }`;

  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  /** 팔다리: 꺾인 선까지의 거리와, 몸(0)에서 끝(1)까지 어디쯤인지 */
  function along(z, x, y) {
    let d = 1e9, t = 0, run = 0;
    for (let i = 1; i < z.path.length; i++) {
      const [ax, ay] = z.path[i - 1], ex = z.path[i][0] - ax, ey = z.path[i][1] - ay, len = Math.hypot(ex, ey);
      const u = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / (len * len))), q = Math.hypot(x - ax - ex * u, y - ay - ey * u);
      if (q < d) { d = q; t = (run + len * u) / z.len; }
      run += len;
    }
    return [d, t];
  }
  const reach = (z, x, y) => z.path ? along(z, x, y)[0] / (z.r * 1.15) : Math.hypot((x - z.x) / z.rx, (y - z.y) / z.ry);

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
      this.buf = {}; this.at = {};
      for (const n of ['rest', 'disp', 'slope']) {
        this.buf[n] = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buf[n]);
        const a = this.at[n] = gl.getAttribLocation(p, n);
        gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      }
      if (this.t.edge) {
        const q = this.post = gl.createProgram();
        gl.attachShader(q, mk(gl.VERTEX_SHADER, VS2)); gl.attachShader(q, mk(gl.FRAGMENT_SHADER, FS2));
        gl.bindAttribLocation(q, gl.getAttribLocation(p, 'rest'), 'rest'); gl.linkProgram(q);
        for (const n of ['px', 'edge', 'one']) this.loc['q' + n] = gl.getUniformLocation(q, n);
        this.buf.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
        this.flat = gl.createTexture(); this.fbo = gl.createFramebuffer();
      }
      this.buf.tri = gl.createBuffer(); this.buf.lines = gl.createBuffer(); this.buf.seam = gl.createBuffer();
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
      this.zones = photo.zones.map(z => {
        if (!z.path) return oval(z);
        const path = z.path.map(([x, y]) => [x, y * A]); let len = 0;
        for (let i = 1; i < path.length; i++) len += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
        const [x, y] = path[path.length - 1].map((v, k) => v * .8 + path[path.length - 2][k] * .2);   // 잡는 자리: 손·발
        return { name: z.name, path, r: z.r, len, x, y, grip: len * .4, cut: (z.cut || []).map(([x, y]) => [x, y * A]) };
      });
      function oval(z) { return { name: z.name, x: z.x, y: z.y * A, rx: z.rx, ry: z.ry * A, grip: z.grip }; }
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this._buildMesh(img);
      this._layout();
    }

    /** 팔다리마다 점들이 얼마나 그 팔다리에 속하는지(own)와 몸에서 끝까지 어디쯤인지(part)를 구한다.
     *  거리를 몸 위로만 걸어서 재기 때문에, 틈 건너에 있는 치마나 바지는 가까워도 딸려 오지 않는다 */
    _limbs(img) {
      const limbs = this.zones.filter(z => z.path); if (!limbs.length) return;
      const { nx, ny, n, rest, cell } = this, c = document.createElement('canvas'); c.width = nx; c.height = ny;
      const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, nx, ny);
      const a = x.getImageData(0, 0, nx, ny).data, solid = new Uint8Array(n), step = [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.414], [1, -1, 1.414]];
      for (let i = 0; i < n; i++) solid[i] = a[4 * i + 3] > 150 ? 1 : 0;
      // 앞뒤로 훑으며 가장 가까운 점의 값을 옮겨 받는다
      const sweep = (d, ok, take) => {
        for (let pass = 0, more = true; more && pass < 24; pass++) {
          more = false; const back = pass % 2, s = back ? -1 : 1;
          for (let q = 0; q < n; q++) {
            const i = back ? n - 1 - q : q; if (!ok(i)) continue; const k = i % nx, j = (i / nx) | 0;
            for (const [u, v, l] of step) { const k2 = k + u * s, j2 = j + v * s; if (k2 < 0 || k2 >= nx || j2 < 0 || j2 >= ny) continue; const o = j2 * nx + k2; if (d[o] + l * cell < d[i] - 1e-6) { d[i] = d[o] + l * cell; take(i, o); more = true; } }
          }
        }
      };
      const gap = new Float32Array(n), near = new Int32Array(n);
      for (let i = 0; i < n; i++) { gap[i] = solid[i] ? 0 : 1e9; near[i] = i; }
      sweep(gap, i => !solid[i], (i, o) => { near[i] = near[o]; });
      for (const z of limbs) {
        const d = new Float32Array(n).fill(1e9), t = new Float32Array(n);
        // cut: 사진에서 팔과 몸이 맞닿은 선. 이 선은 건너지 않는다
        const open = z.cut.length ? solid.map((s, i) => s && along({ path: z.cut, len: 1 }, rest[2 * i], rest[2 * i + 1])[0] > cell * .75 ? 1 : 0) : solid;
        for (let i = 0; i < n; i++) if (open[i]) { const [q, u] = along(z, rest[2 * i], rest[2 * i + 1]); if (q < z.r * .45) { d[i] = q; t[i] = u; } }
        sweep(d, i => open[i], (i, o) => { t[i] = t[o]; });
        z.own = new Float32Array(n); z.part = new Float32Array(n);
        for (let i = 0; i < n; i++) { const o = near[i]; z.own[i] = 1 - smooth(z.r * 1.2, z.r * 1.7, d[o]); z.part[i] = t[o]; }
        for (let i = 0; i < n - nx; i++) { if (i % nx < nx - 1 && Math.abs(z.own[i] - z.own[i + 1]) > .5) { this.tear[i] |= 2; this.tear[i + 1] |= 1; } if (Math.abs(z.own[i] - z.own[i + nx]) > .5) { this.tear[i] |= 8; this.tear[i + nx] |= 4; } }
      }
    }

    _buildMesh(img) {
      const gl = this.gl, nx = this.t.cells + 1, ny = Math.round(this.t.cells * this.A) + 1, n = nx * ny;
      this.nx = nx; this.ny = ny; this.n = n; this.cell = 1 / (nx - 1);
      this.rest = new Float32Array(n * 2);
      this.disp = new Float32Array(n * 2); this.slope = new Float32Array(n * 2);
      for (const k of ['dx', 'dy', 'h', 'vx', 'vy', 'vh', 'gx', 'gy', 'gh', 'mask']) this[k] = new Float32Array(n);
      for (let j = 0, i = 0; j < ny; j++) for (let k = 0; k < nx; k++, i++) { this.rest[2 * i] = k / (nx - 1); this.rest[2 * i + 1] = j / (ny - 1) * this.A; }
      this.tear = new Uint8Array(n);   // 갈라지는 점: 이웃의 출렁임을 받지 않는 쪽 (1 왼, 2 오른, 4 위, 8 아래)
      this._limbs(img);
      for (let i = 0; i < n; i++) {
        const x = this.rest[2 * i], y = this.rest[2 * i + 1];
        let keep = 1;
        for (const z of this.zones) {
          if (z.path) keep *= 1 - z.own[i] * smooth(0, .3, z.part[i]);
          else keep *= 1 - smooth(2.3, 0.7, reach(z, x, y));
        }
        this.mask[i] = 1 - keep;             // 1 = 아주 말랑, 0 = 고정
      }
      const tri = [], ln = [], limbs = this.zones.filter(z => z.path && z.cut.length), seam = this.seam = [];   // seam: 팔과 몸을 잇는 조각. 많이 늘어나면 그리지 않아 깔끔하게 갈라진다
      const put = (a, b, c) => (limbs.some(z => Math.max(z.own[a], z.own[b], z.own[c]) - Math.min(z.own[a], z.own[b], z.own[c]) > .5) ? seam : tri).push(a, b, c);
      for (let j = 0; j < ny - 1; j++) for (let k = 0; k < nx - 1; k++) {
        const a = j * nx + k, b = a + 1, c = a + nx, d = c + 1;
        put(a, b, c); put(b, d, c); ln.push(a, b, a, c);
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
        const d = reach(z, px, py);
        if (d < zd) { zd = d; zone = z; }
      }
      return zone && { px, py, zone };
    }

    /** 잡은 순간 점마다 얼마나 따라올지 정해 둔다. w = 당김, p = 눌림
     *  볼·배는 손끝 둘레만, 팔다리는 몸 쪽은 그대로 두고 끝으로 갈수록 통째로 따라온다 */
    _hold(g) {
      const { n, rest, mask } = this, z = g.zone, w = g.w = new Float32Array(n), p = g.p = new Float32Array(n);
      const s2 = 2 * z.grip * z.grip, p2 = z.path ? z.r * z.r : s2 * 0.5, at = z.path ? Math.max(.4, along(z, g.px, g.py)[1]) : 0;
      for (let i = 0; i < n; i++) {
        const m = mask[i]; if (m < 0.002) continue;
        const x = rest[2 * i], y = rest[2 * i + 1], r2 = (x - g.px) ** 2 + (y - g.py) ** 2;
        p[i] = Math.exp(-r2 / p2) * m;
        if (z.path) w[i] = z.own[i] * Math.min(1, z.part[i] / at) ** 1.3;
        else w[i] = Math.exp(-r2 / s2) * m;
      }
      return g;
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
        this.grabs.set(e.pointerId, this._hold({ ...hit, sx: x, sy: y, tx: 0, ty: 0, age: 0, up: false, far: 0 }));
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
      const { n, nx, ny, dx, dy, h, vx, vy, vh, gx, gy, gh, mask, rest, t, tear } = this;
      gx.fill(0); gy.fill(0); gh.fill(0);
      for (const [id, g] of this.grabs) {
        g.age += dt;
        if (g.up && g.age >= t.minHold) {
          this.grabs.delete(id);
          this._emit(g.far < 0.12 ? 'poke' : 'release', g.zone, g.far);
          continue;
        }
        const pulled = Math.hypot(g.tx, g.ty) / (g.zone.grip * t.maxPull);
        const press = t.pressDepth * Math.min(1, g.age / 0.07) * (1 - 0.75 * smooth(0.05, 0.6, pulled));
        for (let i = 0; i < n; i++) {
          const m = mask[i]; if (m < 0.002) continue;
          const ax = rest[2 * i] - g.px, ay = rest[2 * i + 1] - g.py, w = g.w[i], p = g.p[i] * press;
          gx[i] += g.tx * w - ax * p * 0.52;      // 당김 + 손가락 쪽으로 오므라듦
          gy[i] += g.ty * w - ay * p * 0.52;
          gh[i] += pulled * 0.5 * w - p;
        }
      }
      const K = t.stiffness, C = t.coupling, D = Math.exp(-(this.grabs.size ? t.holdDamping : t.damping) * dt);
      for (let j = 1; j < ny - 1; j++) for (let k = 1, i = j * nx + 1; k < nx - 1; k++, i++) {
        const m = mask[i]; if (m < 0.002) continue;
        const kk = K * (1.5 - 0.5 * m), cc = C * m, b = tear[i];  // 가운데는 느리게, 가장자리는 빠르게 → 물결
        const l = b & 1 ? i : i - 1, r = b & 2 ? i : i + 1, u = b & 4 ? i : i - nx, d = b & 8 ? i : i + nx;
        vx[i] = (vx[i] + dt * (kk * (gx[i] - dx[i]) + cc * (dx[l] + dx[r] + dx[u] + dx[d] - 4 * dx[i]))) * D;
        vy[i] = (vy[i] + dt * (kk * (gy[i] - dy[i]) + cc * (dy[l] + dy[r] + dy[u] + dy[d] - 4 * dy[i]))) * D;
        vh[i] = (vh[i] + dt * (kk * (gh[i] - h[i]) + cc * (h[l] + h[r] + h[u] + h[d] - 4 * h[i]))) * D;
      }
      for (let i = 0; i < n; i++) { dx[i] += vx[i] * dt; dy[i] += vy[i] * dt; h[i] += vh[i] * dt; }
      // 사진 가장자리는 바로 안쪽을 따라간다. 고정해 두면 손발이 그 밖으로 나갈 때 접힌다
      for (const a of [dx, dy]) {
        for (let k = 0; k < nx; k++) { a[k] = a[k + nx]; a[(ny - 1) * nx + k] = a[(ny - 2) * nx + k]; }
        for (let j = 0; j < ny; j++) { a[j * nx] = a[j * nx + 1]; a[j * nx + nx - 1] = a[j * nx + nx - 2]; }
      }
    }

    draw() {
      const gl = this.gl; if (!this.view) return;
      const { n, nx, ny, disp, slope, dx, dy, h, view: v, loc } = this, q = 0.5 / this.cell;
      for (let i = 0; i < n; i++) { disp[2 * i] = dx[i]; disp[2 * i + 1] = dy[i]; }
      for (let j = 1; j < ny - 1; j++) for (let k = 1, i = j * nx + 1; k < nx - 1; k++, i++) {
        slope[2 * i] = (h[i + 1] - h[i - 1]) * q; slope[2 * i + 1] = (h[i + nx] - h[i - nx]) * q;
      }
      const edge = this.post && !this.debug, W = this.canvas.width, H = this.canvas.height;
      gl.useProgram(this.prog); gl.enable(gl.BLEND);
      if (edge) {
        gl.bindTexture(gl.TEXTURE_2D, this.flat);
        if (this.flatW !== W || this.flatH !== H) {
          this.flatW = W; this.flatH = H; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          for (const [k, u] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, u);
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.flat, 0);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
      }
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf.rest); gl.vertexAttribPointer(this.at.rest, 2, gl.FLOAT, false, 0, 0);
      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf.disp); gl.bufferData(gl.ARRAY_BUFFER, disp, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf.slope); gl.bufferData(gl.ARRAY_BUFFER, slope, gl.DYNAMIC_DRAW);
      gl.uniform2f(loc.scale, v.fit / v.w, v.fit / v.h); gl.uniform2f(loc.offset, v.x / v.w, v.y / v.h);
      gl.uniform1f(loc.aspect, this.A); gl.uniform1f(loc.shade, this.t.shade); gl.uniform1f(loc.line, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buf.tri); gl.drawElements(gl.TRIANGLES, this.nTri, gl.UNSIGNED_SHORT, 0);
      if (this.seam.length) {
        const { seam, rest, cell } = this, show = [], far = (a, b) => Math.hypot(rest[2 * a] + dx[a] - rest[2 * b] - dx[b], rest[2 * a + 1] + dy[a] - rest[2 * b + 1] - dy[b]) > cell * 3;
        for (let i = 0; i < seam.length; i += 3) { const a = seam[i], b = seam[i + 1], c = seam[i + 2]; if (!far(a, b) && !far(b, c) && !far(a, c)) show.push(a, b, c); }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buf.seam); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(show), gl.DYNAMIC_DRAW); gl.drawElements(gl.TRIANGLES, show.length, gl.UNSIGNED_SHORT, 0);
      }
      if (edge) {
        const one = W / v.w;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(this.post); gl.disable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, this.flat);
        gl.uniform2f(loc.qpx, 1 / W, 1 / H); gl.uniform1f(loc.qedge, this.t.edge * one); gl.uniform1f(loc.qone, one);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buf.quad); gl.vertexAttribPointer(this.at.rest, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (this.debug) {
        gl.uniform1f(loc.line, 1);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buf.lines); gl.drawElements(gl.LINES, this.nLine, gl.UNSIGNED_SHORT, 0);
      }
    }
  }
  window.SquishyEngine = SquishyEngine;
})();
