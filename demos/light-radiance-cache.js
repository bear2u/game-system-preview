import * as D from '../src/engine/draw.js';
import { CELL, roomImage, blit, tag, sunArrow, rays, roomSolution, probeRays } from '../src/engine/light-a-grid.js';
import { createIrradianceCache } from '../src/core/light-a.js';

// 간접광을 구할 점이 방을 가로질러 갔다가 같은 길로 돌아온다(칸 좌표). HOP프레임마다 STEP칸씩 건너뛴다.
const PATH = [[6, 31], [44, 31], [60, 28], [72, 20]];
const HOP = 6, STEP = 3.5, RAYS = 16, RADIUS = 5;
const lens = PATH.slice(1).map((p, k) => Math.hypot(p[0] - PATH[k][0], p[1] - PATH[k][1]));
const TOTAL = lens.reduce((a, b) => a + b, 0);
function at(f) {
  const go = Math.floor(Math.max(0, f - 6) / HOP) * STEP;
  let d = go % (2 * TOTAL);
  if (d > TOTAL) d = 2 * TOTAL - d; // 돌아오는 길
  for (let k = 0; k < lens.length; k++) {
    if (d <= lens[k] || k === lens.length - 1) {
      const u = Math.min(1, d / lens[k]);
      return { x: PATH[k][0] + (PATH[k + 1][0] - PATH[k][0]) * u, y: PATH[k][1] + (PATH[k + 1][1] - PATH[k][1]) * u };
    }
    d -= lens[k];
  }
}

// 그 자리에서 광선 RAYS개로 간접광 계산 (한 번 튕긴 빛을 받는 표면 밝기 평균)
function trace(x, y) {
  const { room, L } = roomSolution();
  const hits = probeRays(room, L[1], x, y, RAYS, 0.37);
  const v = hits.reduce((a, h) => a + h.L, 0) / RAYS;
  return [v, v, v];
}

export default {
  id: 'light-radiance-cache',
  keys: [],
  frames: 260,
  variants: [
    { label: 'OFF', sub: '매번 새로 계산', params: { cache: false } },
    { label: 'ON', sub: '이러디언스 캐시: 저장해 두고 재사용', params: { cache: true } },
  ],
  init: () => {
    roomSolution();
    // 첫 계산은 update(0)에서 한다. draw가 먼저 불려도 되도록 빈 값을 채워 둔다.
    return { p: at(0), rays: 0, reused: false, used: [], value: 0, cache: createIrradianceCache({ radius: RADIUS, raysPerRecord: RAYS, compute: trace }) };
  },
  update(s, inp, { frame, params }) {
    s.p = at(frame);
    step(s, params);
  },
  trace: (s) => ({ x: +s.p.x.toFixed(1), rays: s.rays, recs: s.cache.records.length, reused: s.reused, v: (s.value * 100).toFixed(1) }),
  draw(ctx, s, { params }) {
    const { room, gi, L } = roomSolution();
    blit(ctx, roomImage('gi2', room, gi.steps[2]));
    sunArrow(ctx, room);
    const px = s.p.x * CELL, py = s.p.y * CELL;
    if (params.cache) {
      // 저장된 기록(점)과 반경
      for (const r of s.cache.records) {
        ctx.fillStyle = 'rgba(255,178,36,0.9)';
        ctx.beginPath(); ctx.arc(r.x * CELL, r.y * CELL, 3, 0, 7); ctx.fill();
      }
    }
    if (s.reused) {
      ctx.strokeStyle = '#8cffb8'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.arc(px, py, RADIUS * CELL, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = '#8cffb8'; ctx.lineWidth = 3;
      for (const r of s.used) { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(r.x * CELL, r.y * CELL); ctx.stroke(); }
      ctx.lineWidth = 1;
      rays(ctx, px, py, []);
    } else {
      const hits = probeRays(room, L[1], s.p.x, s.p.y, RAYS, 0.37).map((h) => ({ ...h, col: params.cache ? 'rgba(255,178,36,0.95)' : 'rgba(229,72,77,0.85)' }));
      rays(ctx, px, py, hits);
    }
    const what = params.cache ? (s.reused ? `기록 ${s.used.length}개 재사용 · 새 광선 0` : `기록 없음 → 광선 ${RAYS}개로 계산해 저장`) : `광선 ${RAYS}개 새로 쏨`;
    D.text(ctx, what, 8, 162, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.8)' });
    D.text(ctx, `누적 광선 ${s.rays.toLocaleString('en-US')}개`, 8, 175, { size: 10, color: D.C.white, bg: params.cache ? D.C.on : D.C.off });
    tag(ctx, params.cache ? `개념 · 기록 ${s.cache.records.length}개` : '개념 · 2D 격자', 175, 320);
  },
};

function step(s, params) {
  if (params.cache) {
    const q = s.cache.query(s.p.x, s.p.y);
    s.reused = q.reused; s.used = q.used; s.value = q.value[0];
    s.rays = s.cache.rays;
  } else {
    s.reused = false; s.used = [];
    s.value = trace(s.p.x, s.p.y)[0];
    s.rays += RAYS;
  }
  return s;
}
