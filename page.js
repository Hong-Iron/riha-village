// 390 x 844로 그린 화면을 기기 크기에 맞추고, {{값}}과 누르기를 연결한다.
const stage = document.getElementById('stage');
const note = document.getElementById('note');

function fit() {
  const w = innerWidth, h = innerHeight, k = Math.min(w / 390, h / 844);
  stage.style.transform = `translate(${(w - 390 * k) / 2}px, ${(h - 844 * k) / 2}px) scale(${k})`;
  widen((w / k - 390) / 2);
}

// 화면이 풍경보다 넓으면 뒤집은 풍경을 양옆에 이어 붙인다. data-scene = "왼쪽 끝 x, 폭"
function widen(side) {
  const scene = stage.querySelector('[data-scene]');
  if (!scene) return;
  const [x, width] = scene.dataset.scene.split(' ').map(Number);
  const need = Math.min(12, Math.ceil(Math.max(0, side + x, side + 390 - x - width) / width));
  for (let i = stage.querySelectorAll('[data-side]').length / 2 + 1; i <= need; i++) {
    for (const at of [-i, i]) {
      const copy = scene.cloneNode(true);
      copy.removeAttribute('data-scene');
      copy.dataset.side = at;
      copy.querySelectorAll('defs, ellipse, g[transform]').forEach((e) => e.remove());
      copy.setAttribute('viewBox', `${x} 0 ${width} 844`);
      copy.setAttribute('width', width);
      copy.style.cssText = `position:absolute;top:0;left:${x + at * (width - 2)}px;overflow:hidden;${i % 2 ? 'transform:scaleX(-1)' : ''}`;
      scene.before(copy);
    }
  }
}
addEventListener('resize', fit);
fit();

let noteTimer;
function say(text) {
  note.textContent = text;
  note.classList.add('on');
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => note.classList.remove('on'), 1600);
}
stage.addEventListener('click', (e) => {
  const soon = e.target.closest('[data-soon], button');
  if (!soon || soon.onclick) return;
  e.preventDefault();
  say('아직 만드는 중이에요');
});
// 그림을 못 받으면 잠깐 숨기고 세 번까지 다시 받는다. 그래도 안 되면 화면에 알린다.
function retry(el) {
  const key = el.localName === 'img' ? 'src' : el.localName === 'image' ? 'href' : '';
  if (!key) return;
  const from = el.getAttribute(key).split('?')[0];
  const turn = Number(el.dataset.turn || 0) + 1;
  el.dataset.turn = turn;
  if (key === 'src') el.style.visibility = 'hidden';
  if (turn > 3) { say('사진을 불러오지 못했어요. 새로고침해 주세요'); return; }
  setTimeout(() => {
    const test = new Image();
    test.onload = () => { el.setAttribute(key, test.src); el.style.visibility = ''; };
    test.onerror = () => retry(el);
    test.src = `${from}?${turn}`;
  }, 400 * turn * turn);
}
addEventListener('error', (e) => { if (e.target !== window) retry(e.target); }, true);
(window.lost || []).forEach(retry);

class DCLogic {
  constructor(props) { this.props = props || {}; }
  setState(next) { this.state = Object.assign({}, this.state, next); this.update(); }
}

function start(Component) {
  const jobs = [];
  const only = /^\{\{\s*(\w+)\s*\}\}$/;
  const fill = (text, v) => text.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => v[key]);
  const walker = document.createTreeWalker(stage, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    if (node.nodeType === 3) {
      if (!node.data.includes('{{')) continue;
      const text = node.data;
      jobs.push((v) => { const s = fill(text, v); if (node.data !== s) node.data = s; });
      continue;
    }
    for (const { name, value } of [...node.attributes]) {
      if (!value.includes('{{')) continue;
      const key = (value.match(only) || [])[1];
      if (name === 'onclick') {
        node.removeAttribute(name);
        jobs.push((v) => { node.onclick = v[key]; });
      } else if (name === 'ref') {
        node.removeAttribute(name);
        let done = false;
        jobs.push((v) => { if (!done) { done = true; v[key](node); } });
      } else if (node.localName === 'sc-if') {
        if (name === 'value') jobs.push((v) => { node.hidden = !v[key]; });
      } else {
        let last;
        jobs.push((v) => { const s = fill(value, v); if (s !== last) node.setAttribute(name, last = s); });
      }
    }
  }
  const page = new Component({});
  page.update = () => { const v = page.renderVals(); jobs.forEach((job) => job(v)); };
  page.update();
  stage.classList.add('on');
}
