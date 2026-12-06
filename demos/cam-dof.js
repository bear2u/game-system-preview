import * as D from '../src/engine/draw.js';
import * as P from '../src/engine/cam-a-post.js';
import { cocRadius, diskBlur } from '../src/core/cam-a.js';

// 장면을 깊이별 레이어 세 장(먼 배경 50m · 주인공 10m · 앞 풀 3m)으로 그리고,
// 초점 거리에서 구한 흐림 원(CoC) 반경으로 레이어마다 원판 흐림을 건 뒤 뒤에서 앞으로 겹친다.
// 배경 가로등 전구와 앞쪽 보석은 밝은 HDR 점이라 흐려지면 동그란 보케가 된다.
const W = 320, H = 180, N = 2, K = 150, MAX = 9;
const LAYERS = [
  { key: 'far', name: '먼 배경', depth: 50, y: 70 },
  { key: 'mid', name: '주인공', depth: 10, y: 104 },
  { key: 'near', name: '앞 풀', depth: 3, y: 150 },
];
// 초점 이동 일정: [시작 프레임, 초점 거리]. 사이 18프레임 동안 1/거리 공간에서 부드럽게 옮긴다.
const PLAN = [[0, 10], [80, 50], [160, 3], [240, 10]];
const MOVE = 18;
function focusAt(f) {
  let cur = PLAN[0][1];
  for (const [at, d] of PLAN.slice(1)) {
    if (f >= at + MOVE) cur = d;
    else if (f >= at) { const k = (f - at) / MOVE, e = k * k * (3 - 2 * k); return 1 / (1 / cur + (1 / d - 1 / cur) * e); }
  }
  return cur;
}
const LAMPS = [[40, 60], [120, 54], [196, 62], [276, 56]];

function drawLayer(c, key, assets) {
  c.clearRect(0, 0, W, H);
  if (key === 'far') {
    P.sky(c, W, H, '#6f9fd8', '#dbe8f5', 126);
    P.hills(c, W, 96, '#9cc7ae', 8, 0.03, 0, H);
    if (assets.tree) for (const x of [70, 160, 250]) D.sprite(c, assets.tree, x, 116, 48);
    if (assets.tower) D.sprite(c, assets.tower, 300, 118, 76);
    c.fillStyle = '#3d4f63';
    for (const [x, y] of LAMPS) c.fillRect(x - 1, y, 2, 120 - y);
    c.fillStyle = '#86a879'; c.fillRect(0, 116, W, H - 116);
  } else if (key === 'mid') {
    P.ground(c, W, 136, 160);
    if (assets.crate) D.sprite(c, assets.crate, 222, 137, 26);
    if (assets.npc) D.sprite(c, assets.npc, 196, 137, 40, { flip: true });
    if (assets.hero) D.sprite(c, assets.hero, 150, 137, 44);
  } else {
    c.fillStyle = '#2f5d34'; c.fillRect(0, 158, W, H - 158);
    for (let x = -4; x < W; x += 9) {
      const h = 18 + ((x * 37) % 23);
      c.fillStyle = x % 2 ? '#3f7d3f' : '#2f6a36';
      c.beginPath(); c.moveTo(x, 162); c.lineTo(x + 4, 162 - h); c.lineTo(x + 9, 162); c.fill();
    }
    for (const [x, col] of [[34, '#e5484d'], [262, '#ffb224'], [300, '#e5484d']]) {
      c.fillStyle = '#2f6a36'; c.fillRect(x - 1, 132, 2, 30);
      c.fillStyle = col; c.beginPath(); c.arc(x, 130, 6, 0, Math.PI * 2); c.fill();
    }
    if (assets.gem) D.sprite(c, assets.gem, 80, 168, 20);
  }
}

// 밝은 점(HDR): 레이어 버퍼에 직접 더한다
function addLights(buf, key) {
  const put = (x, y, v) => { const i = (y * W + x) * 4; buf[i] = v[0]; buf[i + 1] = v[1]; buf[i + 2] = v[2]; buf[i + 3] = 1; };
  if (key === 'far') for (const [x, y] of LAMPS) for (let dy = -3; dy <= 0; dy++) for (let dx = -1; dx <= 1; dx++) put(x + dx, y + dy, [16, 13, 7]);
  if (key === 'near') for (let dy = -2; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) put(80 + dx, 158 + dy, [6, 16, 18]);
}

export default {
  id: 'cam-dof',
  keys: [],
  frames: 280,
  variants: [
    { label: 'OFF', sub: '핀홀: 거리와 상관없이 전부 선명', params: { dof: false } },
    { label: 'ON', sub: `조리개 f/${N}: 초점 밖 레이어를 CoC만큼 흐림`, params: { dof: true } },
  ],
  init: () => ({ focus: focusAt(0), cache: new Map() }),
  update(s, inp, { frame }) { s.focus = focusAt(frame); },
  trace: (s) => ({ focus: +s.focus.toFixed(2) }),
  draw(ctx, s, { assets, params, index }) {
    const radii = LAYERS.map((L) => (params.dof ? Math.min(MAX, cocRadius(L.depth, s.focus, N, K)) : 0));
    const buf = new Float32Array(W * H * 3);
    LAYERS.forEach((L, li) => {
      const r = Math.round(radii[li] * 4) / 4;
      const key = `${L.key}-${r}`;
      let layer = s.cache.get(key);
      if (!layer) {
        const sf = P.surface(`dof-${L.key}-${index}`);
        drawLayer(sf.ctx, L.key, assets);
        const raw = P.readLinear(sf, true);
        addLights(raw, L.key);
        layer = diskBlur(raw, W, H, 4, r);
        s.cache.set(key, layer);
      }
      P.over(buf, layer);
    });
    P.present(ctx, `dof-${index}`, buf, W, H);

    // 글자: 초점 거리, 레이어별 흐림 반경
    P.card(ctx, params.dof ? `초점 거리 ${s.focus.toFixed(1)}m` : '초점 없음 (핀홀)', 8, 30, params.dof ? D.C.info : 'rgba(27,31,39,0.82)');
    LAYERS.forEach((L, li) => {
      const sharp = radii[li] < 1;
      P.card(ctx, `${L.name} ${L.depth}m: 흐림 ${radii[li].toFixed(1)}px`, 312, L.y - 22, sharp ? D.C.on : D.C.off, 'right', 8);
    });
  },
};
