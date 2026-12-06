import * as D from '../src/engine/draw.js';
import { panel, pixels, tag, card, FLOOR } from '../src/engine/mat-a-draw.js';
import { brickWall, normalFromHeight, pointDiffuse } from '../src/core/mat-a.js';

// 벽: 160×60칸을 2배로 그린다(화면 y 22~142). 칸 좌표 → 빛 계산 좌표 [x, -y, 0].
const W = 160, H = 60, S = 2, TOP = 22, FEET = 161, STRENGTH = 2.5;
const hm = brickWall(W, H);
const NORMALS = [];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) NORMALS.push(normalFromHeight(hm, x, y, STRENGTH));
const FLAT = [0, 0, 1];
const TORCH = [1.0, 0.72, 0.42];
const RANGE = 62; // 칸. 이보다 먼 곳은 횃불이 닿지 않는다(GIF 용량을 위해 빛 범위를 자름)

const torchAt = (s) => [(s.x + 12) / S, -(113 - TOP) / S, 9];
function light(n, x, y, lp) {
  const dx = x - lp[0], dy = -y - lp[1];
  const k = Math.max(0, 1 - Math.hypot(dx, dy) / RANGE);
  return pointDiffuse(n, [x, -y, 0], lp, 30) * k * k * 2.4;
}
function albedo(x, y) {
  const h = hm.at(x, y);
  if (h <= 0.01) return [0.3, 0.29, 0.27];
  return [0.55, 0.2, 0.12];
}
// 가운데 벽돌(칸 x 81~94, 6번째 줄)의 왼쪽 비탈과 오른쪽 비탈 밝기(횃불 바로 앞 평면 ≈ 100)
const EDGE = { xl: 81, xr: 94, y: 6 * 8 + 4 };
function edges(s, map) {
  const lp = torchAt(s);
  const at = (x) => Math.round(60 * light(map ? NORMALS[EDGE.y * W + x] : FLAT, x, EDGE.y, lp));
  return { l: at(EDGE.xl), r: at(EDGE.xr) };
}

export default {
  id: 'mat-normal-map',
  keys: ['left', 'right'],
  frames: 225,
  variants: [
    { label: 'OFF', sub: '평평한 벽: 법선 하나', params: { map: false } },
    { label: 'ON', sub: '노멀 맵: 칸마다 법선', params: { map: true } },
  ],
  // 20프레임 걷고 25프레임 서기: 오른쪽으로 세 번, 왼쪽으로 두 번
  input: (f) => { const k = Math.floor(f / 45), walk = f % 45 < 20; return { right: walk && k < 3, left: walk && k >= 3 && k < 5 }; },
  init: ({ params }) => { const s = { x: 40, dir: 1 }; s.edge = edges(s, params.map); return s; },
  update(s, inp, { params }) {
    if (inp.right) { s.x = Math.min(290, s.x + 3.3); s.dir = 1; }
    if (inp.left) { s.x = Math.max(30, s.x - 3.3); s.dir = -1; }
    s.edge = edges(s, params.map);
  },
  trace: (s) => ({ x: Math.round(s.x), ...s.edge }),
  draw(ctx, s, { params, assets }) {
    panel(ctx);
    const lp = torchAt(s);
    pixels(ctx, 0, TOP, W, H, S, (x, y) => {
      const a = albedo(x, y);
      // 빛 세기를 0.2 단위 9단계로 끊어 색 수를 줄인다(GIF 디더 방지)
      const L = Math.min(1.6, Math.round(light(params.map ? NORMALS[y * W + x] : FLAT, x, y, lp) * 5) / 5);
      return [a[0] * (0.05 + L * TORCH[0]), a[1] * (0.05 + L * TORCH[1]), a[2] * (0.05 + L * TORCH[2])];
    }, 12);
    ctx.fillStyle = FLOOR; ctx.fillRect(0, TOP + H * S, 320, 180);
    // 비교하는 벽돌 표시
    ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2; ctx.strokeRect(EDGE.xl * S - 3, TOP + 48 * S + 1, 15 * S + 4, 7 * S); ctx.lineWidth = 1;
    if (assets.hero) D.sprite(ctx, assets.hero, s.x, FEET, 34, { flip: s.dir < 0 });
    // 횃불
    const tx = s.x + 12, ty = 113;
    ctx.fillStyle = '#6b4329'; ctx.fillRect(tx - 1, ty, 3, 14);
    ctx.fillStyle = '#ffb224'; ctx.beginPath(); ctx.arc(tx, ty - 1, 4, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(tx, ty, 2, 0, 7); ctx.fill();
    card(ctx, `노란 테 벽돌: 왼쪽 비탈 ${s.edge.l} · 오른쪽 비탈 ${s.edge.r}`, 196, 32, params.map ? D.C.on : D.C.off);
    tag(ctx, params.map ? '벽은 여전히 평평한 사각형 하나' : '요철 없음: 거리만큼만 어두워짐', 320, 170);
  },
};
