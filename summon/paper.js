/* 색종이 재질: 리하 마을 허브(7안)와 같은 값으로 조각·스티커·풍경을 그린다. */
(function () {
  'use strict';
  const INK = '#3b2a1e', WHITE = '#ffffff', THICK = '#dcbf85', RED = '#cc3b28', TEAL = '#2f7f74', BUTTER = '#ffe39a', CREAM = '#fffbf0';
  let seed = 7;
  const reseed = n => { seed = n; };
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const uni = (a, b) => a + (b - a) * rand();
  const f1 = n => n.toFixed(1);

  /** 가위로 오린 둥근 조각 */
  function cut(cx, cy, rx, ry, n = 15, j = .035) {
    const o = [];
    for (let i = 0; i < n; i++) {
      const a = 2 * Math.PI * (i + uni(-.22, .22)) / n, k = 1 + uni(-j, j);
      o.push(f1(cx + rx * k * Math.cos(a)) + ',' + f1(cy + ry * k * Math.sin(a)));
    }
    return o.join(' ');
  }
  /** 가위로 오린 네모 조각 */
  function card(x, y, w, h, j = 2) {
    const u = () => uni(0, j);
    return [[x + u(), y + 1 + u()], [x + w * uni(.4, .6), y + u() * .6], [x + w - u(), y + 1 + u()], [x + w - u() * .5, y + h * uni(.4, .6)],
      [x + w - u(), y + h - u()], [x + w * uni(.4, .6), y + h - u() * .4], [x + u(), y + h - u()], [x + u() * .5, y + h * uni(.4, .6)]]
      .map(p => f1(p[0]) + ',' + f1(p[1])).join(' ');
  }
  const piece = (pts, fill, soft) => `<polygon points="${pts}" fill="${fill}"/><polygon points="${pts}" fill="url(#${soft ? 'grainsoft' : 'grain'})"/>`;
  const pen = (d, w = 2.6, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const lift = x => `<g style="filter:drop-shadow(0 2px 1px rgba(59,42,30,.26))">${x}</g>`;
  const under = (shapes, c, b) => shapes.map(s => `<polygon points="${s[0]}" fill="${c}" stroke="${c}" stroke-width="${b * 2}" stroke-linejoin="round"/>`).join('');
  const svg = (w, h, inner, cls = '') => `<svg class="${cls}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${inner}</svg>`;

  /** 스티커 한 장: 모든 조각이 흰 테두리·두께·그림자를 함께 쓰고, 누르면 윗면이 함께 내려간다.
   *  shapes: [점, 색, 연한 결?][]  marks: 위에 얹는 svg  label: 위에 얹는 html */
  function sticker(w, h, shapes, { marks = '', label = '', border = 5 } = {}) {
    return svg(w, h, `<g transform="translate(0 6)">${lift(under(shapes, THICK, border))}</g>`, 'base')
      + `<span class="face">${svg(w, h, under(shapes, WHITE, border) + shapes.map(s => piece(...s)).join('') + marks)}${label}</span>`;
  }

  /** 색종이 글자 제목. letters: [글자, 색, 기울기, 위아래][] */
  function logo(letters) {
    const row = top => `<span class="${top ? 'lt' : 'lb'}" aria-hidden="true">` + letters.map(([c, col, rot, dy]) =>
      c === ' ' ? '<i class="sp"></i>' : `<i style="color:${top ? col : WHITE};transform:translateY(${dy}px) rotate(${rot}deg)">${c}${top && c === '말' ? '<u></u>' : ''}${top ? `<b>${c}</b>` : ''}</i>`).join('') + '</span>';
    return row(false) + row(true);
  }

  // ---------- 풍경
  const paper = (pts, c) => lift(piece(pts, c));
  const pts = a => a.map(p => p.join(',')).join(' ');
  function house(x, y, w, h, wall, roof, door) {
    const r = h * .36;
    return paper(pts([[x, y + r], [x + w - 1, y + r - 1], [x + w + 1, y + h], [x + 1, y + h]]), wall)
      + paper(pts([[x - 6, y + r + 2], [x + w * .46, y - 4], [x + w + 6, y + r]]), roof)
      + piece(pts([[x + w * .36, y + h * .62], [x + w * .64, y + h * .61], [x + w * .65, y + h], [x + w * .35, y + h]]), door);
  }
  function tree(x, y, r, c, fruit) {
    let t = paper(pts([[x - 3, y], [x + 3, y], [x + 4, y + r * 1.9], [x - 4, y + r * 1.9]]), '#c9a06f') + paper(cut(x, y, r, r * 1.08, 11, .05), c);
    if (fruit) for (const [a, b] of [[-.45, .1], [.35, -.3], [.3, .45], [-.1, -.55]]) t += piece(cut(x + a * r, y + b * r, r * .22, r * .22, 7), fruit);
    return t;
  }
  const cloud = (x, y, s) => paper([[0, 20], [6, 9], [17, 8], [25, -2], [40, -3], [49, 6], [61, 7], [68, 19], [58, 25], [10, 26]].map(p => f1(x + p[0] * s) + ',' + f1(y + p[1] * s)).join(' '), WHITE);
  const flower = (x, y, c) => piece(cut(x, y, 6, 6, 8, .12), c) + piece(cut(x, y, 2.2, 2.2, 6), CREAM);
  const grass = (x, y) => pen(`M${x} ${y}l-3 -8M${x + 4} ${y}v-10M${x + 8} ${y}l4 -7`, 2, '#a9a35a');
  /** 언덕: 가로는 화면 폭에 맞추고 세로는 기준선 y 에 맞춘다 */
  const hill = (w, y, ys, c) => {
    const n = ys.length - 1, top = ys.map((v, i) => f1(w * i / n) + ',' + f1(y + v));
    return paper(`-900,${y + 30} -420,${y - 6} -160,${y + 10} ${top.join(' ')} ${w + 160},${y - 4} ${w + 420},${y + 14} ${w + 900},${y} ${w + 900},${y + 900} -900,${y + 900}`, c);
  };

  /** lift = 키 큰 화면에서 언덕을 얼마나 더 높일지. g = 앞쪽 땅이 시작되는 높이. back 은 리하 뒤, front 는 리하 앞(아래 버튼 자리). */
  function scene(w, h, g, lift = 0) {
    reseed(11);
    const far = g - Math.min(300, h * .37) - lift, near = g - Math.min(165, h * .2) - lift * .45;
    const back = `<rect x="-900" y="-300" width="${w + 1800}" height="${h + 900}" fill="${CREAM}"/><rect x="-900" y="-300" width="${w + 1800}" height="${h + 900}" fill="url(#grain)"/>`
      + paper(cut(w - 46, far - 118, 34, 34, 14, .03), '#ffe7ab')
      + cloud(w - 62, far - 92, .8) + cloud(-20, far - 128, .95) + cloud(w * .3, far - 176, .7) + cloud(-26, far - 46, .7) + cloud(w * .74, far - 210, .6)
      + hill(w, far, [0, -8, 4, 36, 60, 52, 26, 10, 18], '#e3ebc2')
      + house(10, far - 34, 42, 54, '#fbe3cf', '#eeb39a', '#d99c84') + house(62, far - 6, 32, 42, '#fff3cf', '#a9cfc4', '#8dbab0')
      + house(w - 52, far - 24, 42, 54, '#fff3cf', '#eeb39a', '#d99c84') + tree(w - 74, far + 4, 13, '#bcd394')
      + hill(w, near, [0, -12, 6, 44, 56, 40, 4, -14, -6], '#d3e0a6')
      + tree(24, near - 20, 23, '#a8c780', '#f6a04a') + tree(w - 22, near - 32, 21, '#a8c780', '#f6a04a')
      + flower(16, near + 60, '#f7c2b4') + flower(50, near + 92, WHITE) + flower(w - 20, near + 52, BUTTER) + flower(w - 46, near + 100, '#f7c2b4')
      + grass(20, near + 112) + grass(w - 30, near + 128)
      + (far > 430 ? cloud(w * .1, far - 262, .85) + cloud(w * .72, far - 300, .75) : '');
    const front = hill(w, g, [4, -3, 3, -2, 4, -4, 2, -3, 3], BUTTER)
      + flower(12, g + 14, '#f7a48c') + flower(w - 14, g + 15, WHITE) + grass(w * .3, g + 20) + flower(w * .66, g + 13, '#f9c56a')
      + flower(w * .22, h - 7, WHITE) + grass(w * .78, h - 2);
    return { back, front };
  }

  window.Paper = { INK, WHITE, THICK, RED, TEAL, BUTTER, CREAM, reseed, cut, card, piece, pen, svg, sticker, logo, scene, pts };
})();
