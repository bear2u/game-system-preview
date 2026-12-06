import * as D from '../src/engine/draw.js';
import { lowres, q } from '../src/engine/sky-ui.js';
import { godRays } from '../src/core/sky.js';

// 숲 옆모습: 위쪽 나뭇잎(원 여러 개) 사이 틈으로 해가 비친다. 공기는 80×45칸(칸 4px).
const CELL = 4, GW = 80, GH = 45;
const GROUND = 150;
const rand = D.rng(42);
const LEAVES = [];
// 잎 덩어리 사이 틈 폭이 6~16px로 제각각
for (const [cx, hw] of [[8, 22], [66, 18], [118, 20], [176, 16], [226, 22], [286, 20]]) {
  for (let k = -1; k <= 1; k++) LEAVES.push({ x: cx + k * (hw - 11) + rand() * 2, y: 44 + rand() * 6 - (k === 0 ? 10 : 0), r: 11 + rand() * 1.5 });
}
const TRUNKS = [{ x: 4, w: 8 }, { x: 114, w: 9 }, { x: 222, w: 8 }];

function blocked(px, py) {
  if (py >= GROUND) return true;
  for (const t of TRUNKS) if (px >= t.x && px < t.x + t.w && py > 50) return true;
  for (const l of LEAVES) if ((px - l.x) ** 2 + (py - l.y) ** 2 < l.r * l.r) return true;
  return false;
}
const MASK = new Float32Array(GW * GH);
for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) MASK[j * GW + i] = blocked(i * CELL + 2, j * CELL + 2) ? 1 : 0;
const BELOW = []; // 잎 아래 공기 칸(빛줄기가 보이는 곳)
for (let j = 20; j < GH; j++) for (let i = 0; i < GW; i++) if (!MASK[j * GW + i]) BELOW.push(j * GW + i);

// 해는 멀리 (X, -400) 쪽에 있다. 8프레임마다 X가 한 번 움직인다(같은 프레임을 늘려 GIF를 작게).
// 화면에 그리는 해는 그 방향이 위쪽 가장자리와 만나는 곳.
const sunAt = (f) => {
  const X = -80 + Math.floor(Math.min(f, 232) / 8) * 17;
  return { X, x: 160 + (X - 160) * 0.184, y: 8 };
};

export default {
  id: 'sky-godrays',
  keys: [],
  frames: 250,
  variants: [
    { label: 'OFF', sub: '빛줄기 없음', params: { rays: false } },
    { label: 'ON', sub: '공기 칸마다 해 쪽으로 광선 행진', params: { rays: true } },
  ],
  init: () => {
    const sun = sunAt(0);
    const rays = godRays(MASK, GW, GH, sun.X / CELL, -400 / CELL, { steps: 64 });
    return { sun, rays, lit: BELOW.filter((k) => rays[k] > 0.5).length };
  },
  update(s, inp, { frame, params }) {
    const sun = sunAt(frame);
    if (!s.rays || sun.X !== s.sun.X) {
      s.sun = sun;
      s.rays = godRays(MASK, GW, GH, sun.X / CELL, -400 / CELL, { steps: 64 });
      s.lit = BELOW.filter((k) => s.rays[k] > 0.5).length;
    }
  },
  draw(ctx, s, { params, index }) {
    const g = ctx.createLinearGradient(0, 0, 0, GROUND);
    g.addColorStop(0, '#f3e7c0'); g.addColorStop(0.45, '#6f8a70'); g.addColorStop(1, '#3f5a46');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#ffe9a6'; ctx.beginPath(); ctx.arc(s.sun.x, s.sun.y, 10, 0, 7); ctx.fill();
    if (params.rays) {
      const rays = s.rays || godRays(MASK, GW, GH, s.sun.X / CELL, -400 / CELL, { steps: 64 });
      // 잎 아래 공기만: 해를 보는 칸은 밝게(빛줄기), 막힌 칸은 그대로
      // 잎 아래 공기만 칠한다. 가로 이웃 3칸 평균으로 가장자리를 부드럽게, 아래로 갈수록 옅게.
      lowres(ctx, `god${index}`, GW, GH, (i, j) => {
        if (j * CELL < 30) return [255, 236, 170, 0];
        const r = (k) => rays[j * GW + Math.max(0, Math.min(GW - 1, k))];
        const v = (r(i - 1) + 2 * r(i) + r(i + 1)) / 4;
        const a = q(v * 0.62 * (1 - ((j * CELL - 30) / 120) * 0.55), 6);
        return [255, 236, 170, Math.round(a * 255)];
      }, { scale: CELL, smooth: true });
    }
    ctx.fillStyle = '#3b2a1e';
    for (const t of TRUNKS) ctx.fillRect(t.x, 50, t.w, GROUND - 50);
    ctx.fillStyle = '#2f4a2a';
    for (const l of LEAVES) { ctx.beginPath(); ctx.arc(l.x, l.y, l.r, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#2b3a22'; ctx.fillRect(0, GROUND, 320, 30);
    ctx.fillStyle = '#3d5530'; ctx.fillRect(0, GROUND, 320, 3);
    const msg = params.rays ? `잎 아래 공기 ${BELOW.length}칸 중 ${s.lit}칸이 해를 봄` : '틈으로 해가 보여도 공기는 그대로';
    D.text(ctx, msg, 8, 166, { size: 10, color: D.C.white, bg: params.rays ? D.C.on : D.C.off });
    if (params.rays) D.text(ctx, '칸마다 64걸음', 312, 166, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'right' });
  },
};
