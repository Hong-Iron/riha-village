/* 쓰다듬기 엔진: 사진을 격자에 입히고, 손이 닿은 동그라미 안의 점만 살짝 눌렀다가 돌려놓는다.
 * 좌표: 머리 크기(정수리~턱)를 1로 둔다. x 는 얼굴 가운데가 0, y 는 정수리가 0.
 * 사진은 모두 같은 자리·같은 머리 크기로 맞춰 두었다 (BOX).
 */
(function () {
  'use strict';
  const BOX = { x: -.86, y: -.07, w: 1.72, h: 1.44 };
  const NX = 65, NY = 55, N = NX * NY, STIFF = 420, DAMP = 36, STEP = 1 / 120;
  const VS = `attribute vec2 rest; attribute vec2 disp; uniform vec4 box; uniform vec2 scale, offset; varying vec2 uv;
    void main() { uv = (rest - box.xy) / box.zw; vec2 p = (rest + disp) * scale + offset; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.); }`;
  const FS = `precision mediump float; uniform sampler2D tex; varying vec2 uv; void main() { gl_FragColor = texture2D(tex, uv); }`;

  class Pet {
    constructor(canvas) {
      this.canvas = canvas; this.pics = {}; this.hand = { x: 0, y: 0, r: .3, on: 0, dx: 0, dy: 0 };
      const gl = this.gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
      if (!gl) throw new Error('이 브라우저에서는 사진을 움직일 수 없어요.\n다른 브라우저로 열어 주세요.');
      const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, p = gl.createProgram();
      gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); gl.useProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('사진을 그릴 준비를 하지 못했어요.');
      this.u = n => gl.getUniformLocation(p, n);
      this.rest = new Float32Array(N * 2); this.disp = new Float32Array(N * 2); this.vel = new Float32Array(N * 2);
      for (let j = 0, i = 0; j < NY; j++) for (let k = 0; k < NX; k++, i++) { this.rest[2 * i] = BOX.x + BOX.w * k / (NX - 1); this.rest[2 * i + 1] = BOX.y + BOX.h * j / (NY - 1); }
      const tri = []; for (let j = 0; j < NY - 1; j++) for (let k = 0; k < NX - 1; k++) { const a = j * NX + k; tri.push(a, a + 1, a + NX, a + 1, a + NX + 1, a + NX); }
      this.count = tri.length;
      const attr = (name, data, use) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); const a = gl.getAttribLocation(p, name); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); return b; };
      attr('rest', this.rest, gl.STATIC_DRAW); this.buf = attr('disp', this.disp, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(tri), gl.STATIC_DRAW);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform4f(this.u('box'), BOX.x, BOX.y, BOX.w, BOX.h);
      this.left = 0;
    }
    add(name, img) {
      const gl = this.gl, t = this.pics[name] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    show(name) { this.now = name; this.draw(); }
    /** H = 머리 크기(CSS px), (x, y) = 정수리의 화면 자리 */
    place(w, h, x, y, H) {
      const c = this.canvas, r = Math.min(2, devicePixelRatio || 1); c.width = Math.round(w * r); c.height = Math.round(h * r);
      this.view = { w, h, x, y, H }; this.draw();
    }
    toHead(px, py) { const v = this.view; return [(px - v.x) / v.H, (py - v.y) / v.H]; }
    toPage(x, y) { const v = this.view; return [v.x + x * v.H, v.y + y * v.H]; }
    step(dt) {
      this.left = Math.min(.05, this.left + dt);
      const { rest, disp, vel, hand: a } = this, r2 = a.r * a.r;
      // 누르는 쪽은 머리 한가운데, 손이 움직이는 쪽으로 머리카락이 조금 쓸린다
      const ex = -a.x, ey = .5 - a.y, el = Math.hypot(ex, ey) || 1, k = .13 * a.r * a.on, fx = ex / el * k, fy = ey / el * k;
      const q = Math.hypot(a.dx, a.dy), m = q ? .17 * a.r * Math.tanh(q / 1.1) / q * a.on : 0, gx = fx + a.dx * m, gy = fy + a.dy * m;
      while (this.left >= STEP) {
        this.left -= STEP;
        for (let i = 0; i < N; i++) {
          const X = 2 * i, Y = X + 1, ux = rest[X] - a.x, uy = rest[Y] - a.y, d2 = (ux * ux + uy * uy) / r2;
          const w = d2 < 1 ? (1 - d2) * (1 - d2) : 0;
          if (!w && !disp[X] && !disp[Y]) continue;
          vel[X] += ((gx * w - disp[X]) * STIFF - vel[X] * DAMP) * STEP; vel[Y] += ((gy * w - disp[Y]) * STIFF - vel[Y] * DAMP) * STEP;
          disp[X] += vel[X] * STEP; disp[Y] += vel[Y] * STEP;
          if (!w && Math.abs(disp[X]) + Math.abs(disp[Y]) < 1e-5) disp[X] = disp[Y] = vel[X] = vel[Y] = 0;
        }
      }
    }
    draw() {
      const gl = this.gl, v = this.view, t = this.pics[this.now]; if (!v || !t) return;
      gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(this.u('scale'), v.H / v.w, v.H / v.h); gl.uniform2f(this.u('offset'), v.x / v.w, v.y / v.h);
      gl.bindTexture(gl.TEXTURE_2D, t); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.disp);
      gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
    }
  }
  window.Pet = Pet;
})();
