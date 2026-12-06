import * as D from '../src/engine/draw.js';
import { panelBg, gridCanvas, blit, shadeCell, tone, tag, dot, LAMP } from '../src/engine/light-b-ui.js';
import { twoRooms, lampDirect, surfaceRadiance, marchGrid, cellPoint, createSurfels, observeSurfels, surfaceSample, surfelValue } from '../src/core/light-b.js';

// 카메라(흰 점)가 시야 부채꼴(광선 28개)을 왼쪽 → 오른쪽 → 왼쪽으로 돌린다. 시야에 맞은 표면 점의 간접광을 구한다.
// OFF: 맞은 점마다 매 프레임 광선 8개로 새로 계산하고 버린다. ON: 표면에 서펠(반경 3칸)을 심어 두고,
// 보이는 서펠만 프레임마다 광선 2개를 더 쏴 평균에 보탠다. 2D 개념 그림(계산은 실제).
const CELL = 4, FAN = 28, HALF = 0.62, FRESH = 8, PER_SURFEL = 2, GAIN = 3;
const room = twoRooms({ partition: false });
const LAMP_POS = { x: 18, y: 16 };
const E = lampDirect(room, { ...LAMP_POS, power: 6 });
const Lr = surfaceRadiance(room, E);
const CAM = { x: 52.5, y: 37.5 };
// 시야 가운데 방향: 0~72프레임 왼쪽 위 → 오른쪽 위, 72~144 다시 왼쪽
const HALF_T = 72;
const dirAt = (f) => {
  const u = f < HALF_T ? f / HALF_T : Math.max(0, 1 - (f - HALF_T) / HALF_T);
  const e = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
  return -Math.PI + 0.35 + e * (Math.PI - 0.7);
};
const colorOf = (rgb) => `rgb(${tone(rgb[0] * GAIN)},${tone(rgb[1] * GAIN)},${tone(rgb[2] * GAIN)})`;

export default {
  id: 'light-surfel',
  keys: [],
  frames: 150,
  variants: [
    { label: 'OFF', sub: '보이는 점마다 매번 새로 계산', params: { surfel: false } },
    { label: 'ON', sub: '서펠에 저장해 두고 이어서 쌓기', params: { surfel: true } },
  ],
  init: ({ params }) => {
    const s = { cache: createSurfels(3), rand: D.rng(params.surfel ? 121 : 120), rays: 0, total: 0, dots: [], hits: [], seen: new Set(), spawned: 0 };
    look(s, 0, params);
    s.total = 0;
    return s;
  },
  update(s, inp, { frame, params }) {
    look(s, frame, params);
  },
  trace: (s) => ({ rays: s.rays, total: s.total, surfels: s.cache.list.length, spawned: s.spawned, avgN: avgCount(s).toFixed(0) }),
  draw(ctx, s, { params }) {
    panelBg(ctx);
    // 배경: 방 모양만 어둡게 (빛 계산 결과는 점/조각 색으로만 보여 준다)
    blit(ctx, gridCanvas(room, room.w, room.h, 1, (i) => shadeCell(room, i, [0.04, 0.04, 0.04], 40, 8)), 0, 0, CELL);
    // 시야: 양 끝 광선(점선)과 맞은 점 표시
    const cx = CAM.x * CELL, cy = CAM.y * CELL, h0 = s.hits[0], h1 = s.hits.at(-1);
    ctx.setLineDash([4, 3]); ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.moveTo(h0.x * CELL, h0.y * CELL); ctx.lineTo(cx, cy); ctx.lineTo(h1.x * CELL, h1.y * CELL); ctx.stroke();
    ctx.setLineDash([]);
    if (params.surfel) {
      // 서펠 = 표면에 붙인 작은 조각(지름 6칸). 지금 보이는 것은 흰 테두리.
      for (const sf of s.cache.list) patch(ctx, sf, colorOf(surfelValue(sf)), s.seen.has(sf) ? D.C.white : null);
    } else {
      for (const d of s.dots) dot(ctx, d.x * CELL, d.y * CELL, 4.5, colorOf(d.rgb), D.C.ink);
    }
    dot(ctx, LAMP_POS.x * CELL, LAMP_POS.y * CELL, 5, LAMP, D.C.ink);
    dot(ctx, CAM.x * CELL, CAM.y * CELL, 4, D.C.white, D.C.ink);
    D.text(ctx, '카메라', CAM.x * CELL, CAM.y * CELL + 11, { size: 8, color: D.C.white, align: 'center' });
    const col = params.surfel ? D.C.on : D.C.off;
    D.text(ctx, `이번 프레임 광선 ${s.rays}개`, 8, 152, { size: 10, color: D.C.white, bg: col });
    D.text(ctx, params.surfel ? `서펠 ${s.cache.list.length}개 · 평균 샘플 ${avgCount(s).toFixed(0)}개` : '저장 없음 · 점마다 샘플 8개', 8, 168, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.85)' });
    D.text(ctx, `누적 광선 ${s.total.toLocaleString('en-US')}`, 314, 30, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.85)', align: 'right' });
    tag(ctx, '2D 개념 그림 · 점 색 = 간접광 ×3', 320, 168);
  },
};

// 표면 방향(법선에 수직)으로 누운 짧은 막대
function patch(ctx, sf, color, ring) {
  const tx = -sf.n.y, ty = sf.n.x, h = 3 * CELL;
  const x = sf.x * CELL, y = sf.y * CELL;
  ctx.lineCap = 'round';
  if (ring) { ctx.strokeStyle = ring; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(x - tx * h, y - ty * h); ctx.lineTo(x + tx * h, y + ty * h); ctx.stroke(); }
  ctx.strokeStyle = color; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(x - tx * h, y - ty * h); ctx.lineTo(x + tx * h, y + ty * h); ctx.stroke();
  ctx.lineCap = 'butt'; ctx.lineWidth = 1;
}

function avgCount(s) {
  const l = s.cache.list;
  return l.length ? l.reduce((a, q) => a + q.count, 0) / l.length : 0;
}

// 시야 광선 FAN개로 보이는 표면 칸을 찾고, 방식대로 간접광을 구한다
function look(s, frame, params) {
  const c = dirAt(frame);
  s.hits = [];
  const cells = [];
  for (let k = 0; k < FAN; k++) {
    const a = c - HALF + (2 * HALF * k) / (FAN - 1);
    const j = marchGrid(room, CAM.x, CAM.y, Math.cos(a), Math.sin(a));
    if (j < 0) continue;
    const p = cellPoint(room, j);
    s.hits.push(p);
    cells.push(j);
  }
  if (params.surfel) {
    const r = observeSurfels(s.cache, room, Lr, cells, PER_SURFEL, s.rand);
    s.rays = r.rays; s.seen = r.seen; s.spawned = r.spawned;
  } else {
    s.dots = cells.map((j) => {
      const p = cellPoint(room, j);
      const acc = [0, 0, 0];
      for (let k = 0; k < FRESH; k++) {
        const { rgb } = surfaceSample(room, Lr, p.x, p.y, room.normal[j], j, s.rand);
        for (let q = 0; q < 3; q++) acc[q] += rgb[q] / FRESH;
      }
      return { x: p.x, y: p.y, rgb: acc };
    });
    s.rays = cells.length * FRESH;
  }
  s.total += s.rays;
}
