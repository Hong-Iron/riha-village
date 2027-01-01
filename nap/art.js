/* 낮잠 4시간 그림: 소리 나는 사물 7개, 꿈 12개, 손, 이불, 방. 모두 가위로 오린 색종이 조각이다. */
(function () {
  'use strict';
  const P = window.Paper, { INK, WHITE, THICK, RED, TEAL, BUTTER, CREAM, cut, card, piece, pen, pts } = P, K = P.kit;
  const dot = (x, y, r = 2.6, c = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const BROWN = '#5b4636', SKY = '#bfe0ea';
  /** "x,y x,y" 를 옮기고 늘린다 */
  const move = (s, k, dx, dy, ky = k) => s.trim().split(/\s+/).map(p => { const [x, y] = p.split(',').map(Number); return (x * k + dx).toFixed(1) + ',' + (y * ky + dy).toFixed(1); }).join(' ');
  const edge = (shapes, c, b) => shapes.map(s => `<polygon points="${s[0]}" fill="${c}" stroke="${c}" stroke-width="${b * 2}" stroke-linejoin="round"/>`).join('');
  const put = (x, y, s) => `<g transform="translate(${x} ${y})">${s}</g>`;

  // ---------- 소리 나는 사물 (84 x 80 칸)
  const THINGS = {
    bell: () => [[[card(16, 4, 50, 72, 3), TEAL], [cut(41, 46, 17, 17, 13), BUTTER], [cut(41, 46, 9.5, 9.5, 11), RED]], pen('M30 15h22M30 22h22', 3, WHITE)],
    dog: () => [[[pts([[14, 52], [68, 52], [74, 78], [8, 78]]), '#e0a865'], [cut(41, 34, 28, 26), '#e0a865'], [pts([[14, 14], [26, 8], [27, 24], [19, 44], [6, 40], [6, 24]]), '#a8683a'], [pts([[68, 14], [56, 8], [55, 24], [63, 44], [76, 40], [76, 24]]), '#a8683a'],
      [cut(41, 45, 15, 12, 12), '#fff3cf'], [pts([[32, 47], [50, 47], [47, 60], [41, 63], [35, 60]]), RED], [cut(41, 41, 6, 4.5, 8), INK]], dot(31, 30, 3) + dot(51, 30, 3)],
    bird: () => [[[pts([[58, 38], [82, 24], [84, 42], [66, 54]]), '#4a7db3'], [pts([[20, 34], [2, 26], [14, 42]]), '#f58a1f'], [pts([[20, 42], [4, 50], [20, 50]]), '#f58a1f'], [cut(42, 44, 27, 23), '#5f93c9'], [cut(36, 56, 15, 10, 11), CREAM], [pts([[40, 36], [64, 36], [60, 54], [46, 54]]), '#8fbbe0']], dot(28, 36, 3) + pen('M36 67v10M48 67v10', 3)],
    alarm: () => [[[pts([[16, 62], [26, 66], [20, 79], [10, 76]]), BROWN], [pts([[66, 62], [56, 66], [62, 79], [72, 76]]), BROWN], [cut(19, 13, 14, 10, 11), '#f58a1f'], [cut(63, 13, 14, 10, 11), '#f58a1f'], [cut(41, 43, 31, 30), RED], [cut(41, 43, 22, 21), CREAM]], pen('M41 43V28M41 43l9 6', 3.4) + dot(41, 43, 3)],
    vac: () => [[[pts([[34, 42], [46, 8], [60, 6], [74, 60], [64, 62], [54, 22], [46, 46]]), '#8dbab0'], [pts([[54, 60], [80, 57], [84, 74], [50, 76]]), RED], [cut(27, 54, 26, 20), TEAL], [cut(24, 47, 12, 8, 10), '#a9cfc4'], [cut(16, 70, 9, 9, 10), BROWN], [cut(40, 71, 7, 7, 9), BROWN]], ''],
    car: () => [[[pts([[3, 22], [10, 12], [64, 12], [78, 36], [82, 64], [3, 64]]), '#ffcb2e'], [pts([[11, 21], [33, 20], [33, 38], [11, 39]]), SKY], [pts([[40, 20], [59, 20], [68, 38], [40, 38]]), SKY], [pts([[3, 46], [80, 46], [81, 53], [3, 53]]), RED], [cut(21, 66, 11, 11, 12), BROWN], [cut(63, 66, 11, 11, 12), BROWN], [cut(21, 66, 4.5, 4.5, 8), CREAM], [cut(63, 66, 4.5, 4.5, 8), CREAM]], ''],
    bug: () => [[[cut(38, 20, 11, 18, 12), '#dcecf2'], [cut(58, 19, 11, 17, 12), '#dcecf2'], [pts([[28, 38], [60, 34], [82, 50], [62, 60], [30, 58]]), '#8c9ab5'], [pts([[46, 36], [54, 35], [56, 60], [47, 60]]), BROWN], [pts([[65, 38], [72, 43], [71, 56], [65, 59]]), BROWN], [cut(24, 47, 15, 14, 12), '#8c9ab5']], dot(18, 44, 3.4) + pen('M10 52L1 66M38 59l-5 15M50 60l0 15M62 59l6 14', 2.8)]
  };
  const WORDS = { bell: ['띵동', RED, WHITE], dog: ['멍멍', BUTTER, INK], bird: ['짹짹', SKY, INK], alarm: ['따르릉', TEAL, WHITE], vac: ['위이잉', RED, WHITE], car: ['빵빵', TEAL, WHITE], bug: ['애앵', BUTTER, INK] };
  const FAT = { bird: 1, car: 1 };   // 쌍자음이 뭉개지는 글자는 제목 글꼴로
  const STAR = '75,4 90,20 112,8 115,30 142,32 130,52 148,70 124,78 126,102 100,94 84,116 68,97 42,110 40,86 12,86 22,66 2,50 26,42 24,18 50,24';
  /** 사물 + 소리 글자를 흰 테두리 한 장으로. 150 x 124 */
  function noise(id, k) {
    P.reseed(id.length * 31 + id.charCodeAt(1));
    const [shapes, marks] = THINGS[id](), [word, c, ink] = WORDS[id], star = [[move(STAR, .7, 43, 0, .6), c]], body = shapes.map(s => [move(s[0], 1, 4, 42), s[1]]);
    const under = (col, b) => edge(body, col, b), sun = col => `<g class="burst">${edge(star, col, 5)}</g>`;
    return `<svg width="${150 * k}" height="${124 * k}" viewBox="0 0 150 124"><g transform="translate(0 6)" style="filter:drop-shadow(0 2px 1px rgba(59,42,30,.26))">${sun(THICK)}${under(THICK, 5)}</g>`
      + `${sun(WHITE)}${under(WHITE, 5)}<g class="burst">${star.map(s => piece(...s)).join('')}</g>${body.map(s => piece(...s)).join('')}${put(4, 42, marks)}</svg>`
      + `<span class="word${FAT[id] ? ' fat' : ''}" style="left:${43 * k}px;top:${18 * k}px;width:${105 * k}px;font-size:${(word.length > 2 ? 31 : FAT[id] ? 29 : 35) * k}px;line-height:${34 * k}px;color:${ink}">${word}</span>`;
  }

  // ---------- 꿈 (64 x 64 칸)
  const ring = r => Array.from({ length: 13 }, (_, i) => [32 + r * Math.cos(Math.PI * i / 12), 50 - r * Math.sin(Math.PI * i / 12)]);
  const star5 = (x, y, R, r) => pts(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; return [+(x + q * Math.cos(a)).toFixed(1), +(y + q * Math.sin(a)).toFixed(1)]; }));
  const nap = (x, y, d = 7) => pen(`M${x - d - 4} ${y}q4 4 8 0M${x + d - 4} ${y}q4 4 8 0`, 2.4);
  const DREAMS = [
    ['duck', '꽥꽥이', () => [[[move('8,46 20,52 38,54 46,42 62,44 80,46 90,56 90,70 80,82 58,87 34,84 18,74 10,60', .62, 0, 2), '#ffcb2e'], [move('86,26 102,30 98,38 84,40', .62, 0, 2), '#f27a1f'], [cut(42, 20, 13.5, 13), '#ffcb2e'], [move('32,62 46,56 62,60 58,72 42,75', .62, 0, 2), '#f5b312']], dot(47, 18, 2.2)]],
    ['gyul', '귤', () => [[[cut(32, 37, 25, 23), '#f58a1f'], [move('46,24 54,10 72,4 88,8 78,22 62,28', .6, 4, 3), '#4f9a48']], [[20, 38], [28, 46], [40, 42], [33, 32]].map(p => dot(...p, 1.3, '#c9620a')).join('')]],
    ['bear', '곰돌이', () => [[[cut(15, 17, 9, 9, 10), '#c98d55'], [cut(49, 17, 9, 9, 10), '#c98d55'], [cut(32, 32, 23, 21), '#c98d55'], [cut(32, 39, 10, 8, 10), '#fff3cf'], [pts([[32, 55], [18, 49], [18, 62]]), RED], [pts([[32, 55], [46, 49], [46, 62]]), RED]], dot(23, 30, 2.4) + dot(41, 30, 2.4) + dot(32, 36, 2.8)]],
    ['cookie', '까까', () => [[[cut(32, 32, 26, 25), '#dba765'], [cut(22, 24, 4.5, 4, 7), BROWN], [cut(40, 21, 4, 4, 7), BROWN], [cut(44, 38, 4.5, 4.5, 7), BROWN], [cut(28, 43, 5, 4, 7), BROWN], [cut(31, 32, 3, 3, 7), BROWN]], '']],
    ['ice', '아이스크림', () => [[[pts([[17, 30], [47, 29], [33, 62]]), '#dba765'], [cut(32, 21, 18, 16), '#f2a7a0'], [cut(33, 7, 5, 5, 9), RED]], pen('M24 34l14 16M40 34L27 47', 2, '#b9823f')]],
    ['berry', '딸기', () => [[[pts([[9, 22], [22, 14], [42, 14], [55, 22], [50, 42], [32, 60], [14, 42]]), RED], [pts([[14, 16], [24, 14], [30, 4], [38, 13], [50, 15], [40, 22], [32, 29], [24, 21]]), '#4f9a48']], [[22, 32], [42, 32], [32, 38], [25, 44], [39, 45]].map(p => dot(...p, 1.7, BUTTER)).join('')]],
    ['star', '별님', () => [[[star5(32, 34, 30, 14.5), '#ffcb2e']], nap(32, 33) + pen('M29 40q3 3 6 0', 2.2)]],
    ['moon', '달님', () => [[[pts([[38, 4], [22, 8], [10, 22], [9, 40], [20, 56], [38, 61], [53, 53], [56, 46], [44, 47], [33, 40], [28, 28], [30, 15]]), '#f9c56a']], pen('M16 33q4 4 8 0', 2.4) + `<polygon points="${star5(47, 23, 9, 4)}" fill="#fff"/>`]],
    ['bow', '무지개', () => [[[pts(ring(30)), RED], [pts(ring(23)), '#ffcb2e'], [pts(ring(16)), TEAL], [pts(ring(9)), CREAM], [cut(9, 52, 9, 6, 10), WHITE], [cut(55, 52, 9, 6, 10), WHITE]], '']],
    ['bunny', '토끼', () => [[[pts([[18, 28], [12, 6], [19, 1], [26, 6], [28, 26]]), '#f2a7a0'], [pts([[46, 28], [52, 6], [45, 1], [38, 6], [36, 26]]), '#f2a7a0'], [cut(32, 41, 24, 21), '#f2a7a0']], dot(22, 38, 2.8) + dot(42, 38, 2.8) + pen('M29 45l6 5M35 45l-6 5', 2.4)]],
    ['giraffe', '기린', () => [[[pts([[20, 14], [18, 3], [24, 2], [27, 14]]), BROWN], [pts([[44, 14], [46, 3], [40, 2], [37, 14]]), BROWN], [pts([[14, 20], [1, 18], [6, 28], [15, 30]]), '#e8b714'], [pts([[50, 20], [63, 18], [58, 28], [49, 30]]), '#e8b714'], [cut(32, 28, 19, 19), '#ffcb2e'], [cut(32, 47, 18, 13, 13), '#f3c9a0']], dot(24, 26, 2.6) + dot(40, 26, 2.6) + dot(27, 46, 1.6) + dot(37, 46, 1.6)]],
    ['balloon', '풍선', () => [[[pts([[28, 44], [36, 44], [38, 51], [26, 51]]), '#4a7db3'], [cut(32, 24, 20, 22.5), '#5f93c9']], pen('M32 51q-7 5 0 11', 2.2) + pen('M22 20q2 -7 8 -9', 3, '#cfe3f3')]]
  ].map(([id, name, make]) => ({ id, name, make }));
  /** 꿈 한 장. off 면 아직 못 본 꿈이라 종이 자국만 */
  function dream(d, size, off) {
    P.reseed(d.id.length * 17 + d.id.charCodeAt(0)); const [shapes, marks] = d.make();
    const body = off ? edge(shapes, '#eadcb8', 1) : `<g transform="translate(0 4)">${edge(shapes, THICK, 3.5)}</g>${edge(shapes, WHITE, 3.5)}${shapes.map(s => piece(...s)).join('')}${marks}`;
    return `<svg width="${size}" height="${size}" viewBox="-5 -5 74 76" aria-hidden="true">${body}</svg>`;
  }

  /** 톡 누르는 손. 손가락 끝이 (0, 47) */
  function hand() {
    const a = [['84,22 100,18 108,76 92,80', '#5f93c9'], ['90,26 97,74 76,78 56,74 50,64 46,54 8,56 1,50 2,42 10,38 50,36 62,28', '#f3b48c'], ['88,34 74,24 58,14 48,12 42,19 46,27 60,36 74,46 86,48', '#f3b48c']];
    return `<svg width="112" height="90" viewBox="0 0 112 90"><g style="filter:drop-shadow(0 3px 1px rgba(59,42,30,.3))">${edge(a, WHITE, 5)}</g>${a.map(s => piece(...s)).join('')}${pen('M52 56h18M56 66l16 -1', 2.4)}</svg>`;
  }

  /** 짧은 말 조각 */
  function tag(text, fill, ink) {
    P.reseed(text.length * 7); const w = text.length * 21 + 22, s = [[card(-w / 2, -20, w, 40, 3), fill, true]];
    return `<svg width="1" height="1"><g transform="translate(0 5)">${edge(s, THICK, 4)}</g>${edge(s, WHITE, 4)}${piece(...s[0])}</svg><span style="left:${-w / 2}px;top:-20px;width:${w}px;color:${ink}">${text}</span>`;
  }
  /** 꿈 구름. 176 x 150, 꼬리는 왼쪽 아래 리하 머리로 */
  function cloud() {
    P.reseed(4);
    const s = [[pts([[30, 128], [10, 112], [4, 88], [14, 66], [12, 42], [34, 24], [58, 22], [78, 6], [104, 6], [122, 20], [148, 24], [166, 46], [164, 68], [174, 90], [164, 114], [142, 128], [88, 133]]), CREAM], [cut(26, 149, 10, 8, 10), CREAM], [cut(6, 166, 6, 5, 9), CREAM]];
    return `<svg width="176" height="150" viewBox="0 0 176 150"><g transform="translate(0 6)" style="filter:drop-shadow(0 2px 2px rgba(59,42,30,.3))">${edge(s, THICK, 4)}</g>${edge(s, WHITE, 4)}${s.map(x => piece(...x)).join('')}</svg>`;
  }

  // ---------- 풍경: g = 앞쪽 땅이 시작되는 높이
  function hills(w, h, g, f) {
    P.reseed(11); const n = Math.min(g - 60, f + (g - f) * .42);
    return P.svg(w, h, K.cloud(-20, f - 74, .95) + K.cloud(w - 52, f - 92, .8) + K.cloud(w * .3, f - 26, .6)
      + K.hill(w, f, [0, -8, 4, 36, 60, 52, 26, 10, 18], '#e3ebc2')
      + K.house(8, f - 34, 42, 54, '#fbe3cf', '#eeb39a', '#d99c84') + K.house(60, f - 6, 32, 42, '#fff3cf', '#a9cfc4', '#8dbab0')
      + K.house(w - 52, f - 24, 42, 54, '#fff3cf', '#eeb39a', '#d99c84') + K.tree(w - 74, f + 4, 13, '#bcd394')
      + K.hill(w, n, [0, -12, 6, 34, 40, 30, 4, -14, -6], '#d3e0a6') + K.tree(20, n - 24, 22, '#a8c780', '#f6a04a') + K.tree(w - 20, n - 36, 21, '#a8c780', '#f6a04a')
      + K.flower(w * .3, n + 70, WHITE) + K.flower(26, n + 118, '#f7c2b4') + K.flower(w - 30, n + 96, BUTTER) + K.flower(w * .62, n + 142, '#f7c2b4') + K.grass(w * .44, n + 132) + K.grass(w - 66, n + 158) + K.grass(46, n + 84));
  }
  function ground(w, h, g) {
    P.reseed(13);
    return P.svg(w, h, K.hill(w, g, [4, -3, 3, -2, 4, -4, 2, -3, 3], BUTTER) + K.flower(12, g + 13, '#f7a48c') + K.flower(w - 14, g + 14, WHITE) + K.grass(w * .3, g + 17) + K.flower(w * .66, g + 11, '#f9c56a'));
  }
  const sun = () => `<svg width="104" height="104" viewBox="0 0 90 90">${(P.reseed(8), K.paper(cut(45, 45, 38, 38, 15, .03), '#ffd777'))}</svg>`;
  /** 허브의 줄무늬 이불을 리하 아래에 크게 */
  function mat(w, h) {
    const sx = w / 118, sy = h / 78, M = '10,12 2,4 14,6 40,12 72,10 102,4 114,2 110,14 106,38 110,62 116,74 102,72 70,68 42,70 14,76 4,74 10,60 13,36', s = [[move(M, sx, 0, 0, sy), '#a9cdea']];
    const line = [[24, 9.5, 24, 72], [41, 12, 42, 70], [58, 11, 58, 68.5], [75, 9.5, 74, 68], [92, 6.5, 91, 70.5]].map(([a, b, c, d]) => `<polygon points="${pts([[a * sx - 6, b * sy], [a * sx + 6, b * sy], [c * sx + 6, d * sy], [c * sx - 6, d * sy]])}" fill="#fff"/>`).join('');
    return P.svg(Math.round(w), Math.round(h), `<g transform="translate(0 7)" style="filter:drop-shadow(0 3px 2px rgba(59,42,30,.26))">${edge(s, THICK, 6)}</g>${edge(s, WHITE, 6)}${piece(...s[0])}${line}`);
  }
  /** 끝 화면의 방: 리하가 잡고 선 문틀. b = 사진 자리 */
  function room(w, h, b, g) {
    P.reseed(17);
    const jl = b.x - b.w * .05, jr = b.x + b.w * .3, or = b.x + b.w * 1.1, t = b.y - 20, all = c => `<rect x="-900" y="-100" width="${w + 1800}" height="${h + 200}" fill="${c}"/>`;
    let s = all('#f8dcae') + all('url(#grain)');
    for (let x = -12; x < w + 40; x += 52) s += `<polygon points="${pts([[x, -60], [x + 20, -60], [x + 21, g + 10], [x + 1, g + 10]])}" fill="#fbe7c4"/>`;
    s += K.paper(pts([[jr - 6, t + 8], [or + 6, t + 10], [or + 6, h], [jr - 6, h]]), '#6b5140')
      + K.paper(pts([[or, t + 4], [w + 60, t - 26], [w + 60, h], [or, h]]), '#e7bb85') + piece(pts([[or + 14, t + 40], [w + 60, t + 24], [w + 60, t + 190], [or + 14, t + 184]]), '#dcab72')
      + K.paper(pts([[jl - 8, t - 24], [or + 12, t - 22], [or + 10, t + 8], [jl - 6, t + 7]]), '#c9965f')
      + K.paper(pts([[jl, t + 2], [jr, t + 4], [jr + 1, h], [jl - 2, h]]), '#c9965f') + piece(pts([[jl + 9, t + 14], [jl + 15, t + 14], [jl + 14, h], [jl + 8, h]]), '#b58250');
    return P.svg(w, h, s + K.hill(w, g, [3, -3, 3, -2, 4, -3, 2, -3, 2], BUTTER));
  }
  window.Art = { noise, WORDS, DREAMS, dream, hand, tag, cloud, hills, ground, sun, mat, room, edge };
})();
