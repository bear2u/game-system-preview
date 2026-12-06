import * as D from '../src/engine/draw.js';
import { panelBg, gridCanvas, blit, shadeCell, tone, tag, sub, dot, line, LAMP } from '../src/engine/light-b-ui.js';
import { twoRooms, lampDirect, surfaceRadiance, voxelize, voxelGather, voxelRay, gatherAt, cellPoint } from '../src/core/light-b.js';

// 2D 방(80×45칸, 칸 = 4px)을 복셀로 묶어 빛을 저장하고, 칸마다 광선 32개를 복셀 격자로 따라가 간접광을 모은다(시뮬레이션).
// 작은 칸: 복셀 = 1칸(4px). 큰 칸: 복셀 = 4×4칸(16px). 전등은 왼쪽 방, 칸막이(2칸 두께)는 x 40~41.
const CELL = 4, RAYS = 32, GAIN = 3;
const room = twoRooms({ partitionX: 40 });
const LAMP_POS = { x: 15, y: 14 };
const E = lampDirect(room, { ...LAMP_POS, power: 6 });
const Lr = surfaceRadiance(room, E);
// 0~REVEAL프레임: 왼쪽부터 칸 열마다 간접광을 모아 채워 간다. 그 뒤 칸막이 옆 탐침 점의 광선을 보여 준다.
const REVEAL = 110;
const PROBE = { x: 45.5, y: 9.5 };
const sweepX = (f) => Math.min(room.w, Math.floor((f / REVEAL) * room.w));
// 오른쪽 방 칸막이 옆(x 42~51, y 4~21) 평균 간접광: 기준(복셀 없이 칸 격자에서 직접 광선)
const NEAR = [];
for (let y = 4; y < 22; y++) for (let x = 42; x < 52; x++) NEAR.push([x + 0.5, y + 0.5]);
const avg = (f) => NEAR.reduce((s, [x, y]) => s + f(x, y), 0) / NEAR.length;
const REF_NEAR = avg((x, y) => gatherAt(room, Lr, x, y, null, 64)[0]);

export default {
  id: 'light-voxel-gi',
  keys: [],
  frames: 190,
  variants: [
    { label: '작은 칸', color: D.C.on, params: { size: 1 } },
    { label: '큰 칸', color: D.C.off, params: { size: 4 } },
  ],
  init: ({ params }) => {
    const vox = voxelize(room, Lr, params.size);
    // 칸마다 간접광 (한 번 계산해 둠)
    const ind = new Array(room.w * room.h);
    let steps = 0, rays = 0;
    for (let i = 0; i < room.w * room.h; i++) {
      if (room.solid[i] && !room.normal[i]) { ind[i] = [0, 0, 0]; continue; }
      const p = cellPoint(room, i);
      const g = voxelGather(vox, p.x, p.y, room.normal[i], RAYS, 0.5);
      ind[i] = g.rgb; steps += g.steps; rays += room.normal[i] ? RAYS / 2 : RAYS;
    }
    const near = avg((x, y) => voxelGather(vox, x, y, null, 64).rgb[0]);
    const s = { vox, ind, stepsPerRay: steps / rays, near, sweep: 0, rays: [] };
    probe(s);
    return s;
  },
  update(s, inp, { frame }) {
    s.sweep = sweepX(frame);
  },
  trace: (s) => ({ sweep: s.sweep, voxels: s.vox.vw * s.vox.vh, steps: s.stepsPerRay.toFixed(1), near: (s.near * 1000).toFixed(1), ref: (REF_NEAR * 1000).toFixed(1), probe: (s.here * 1000).toFixed(1), lit: s.rays.filter((r) => r.rgb[0] * GAIN > 0.02).length }),
  draw(ctx, s, { params, variant }) {
    panelBg(ctx);
    const cv = gridCanvas(s, room.w, room.h, s.sweep, (i) => (i % room.w < s.sweep ? shadeCell(room, i, s.ind[i].map((v) => v * GAIN), 40, 10) : shadeCell(room, i, [0, 0, 0])));
    blit(ctx, cv, 0, 0, CELL);
    // 큰 칸: 복셀 경계와, 칸막이가 걸친 복셀(일부만 벽)
    if (params.size > 1) {
      const z = params.size * CELL;
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      for (let x = z; x < 320; x += z) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, 180); ctx.stroke(); }
      for (let y = z; y < 180; y += z) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(320, y + 0.5); ctx.stroke(); }
      ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2;
      ctx.strokeRect(40 * CELL + 1, 4 * CELL + 1, z - 2, 6 * z - 2);
      ctx.lineWidth = 1;
    }
    // 칸막이
    ctx.fillStyle = 'rgba(74,80,96,0.85)'; ctx.fillRect(40 * CELL, 3 * CELL, 2 * CELL, 26 * CELL);
    const done = s.sweep >= room.w;
    if (!done) {
      line(ctx, s.sweep * CELL, 0, s.sweep * CELL, 180, D.C.accent, 2);
    } else {
      // 탐침 광선: 복셀을 따라가다 멈춘 곳까지, 모은 빛만큼 밝게
      const px = PROBE.x * CELL, py = PROBE.y * CELL;
      for (const r of s.rays) {
        const lit = r.rgb[0] * GAIN > 0.02;
        line(ctx, px, py, r.end.x * CELL, r.end.y * CELL, lit ? 'rgba(255,190,90,0.95)' : 'rgba(200,210,230,0.45)', lit ? 2 : 1);
      }
      dot(ctx, px, py, 3.5, D.C.white, D.C.ink);
      const lit = s.rays.filter((r) => r.rgb[0] * GAIN > 0.02).length;
      D.text(ctx, `빛을 가져온 광선 ${lit}/16`, px + 8, py + 26, { size: 9, color: D.C.white, bg: lit > 3 ? D.C.off : D.C.on });
    }
    dot(ctx, LAMP_POS.x * CELL, LAMP_POS.y * CELL, 5, LAMP, D.C.ink);
    sub(ctx, variant.label, `복셀 ${s.vox.vw * s.vox.vh}개 · ${params.size * CELL}px`);
    const ok = s.near < REF_NEAR * 1.5;
    if (done) D.text(ctx, `칸막이 뒤 간접광 ${(s.near * 1000).toFixed(1)} (정답 ${(REF_NEAR * 1000).toFixed(1)})`, 8, 152, { size: 10, color: D.C.white, bg: ok ? D.C.on : D.C.off });
    else D.text(ctx, '칸마다 광선 32개로 복셀을 따라가 빛을 모으는 중', 8, 152, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.85)' });
    D.text(ctx, `광선 하나가 지나는 복셀 평균 ${s.stepsPerRay.toFixed(1)}개`, 8, 168, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.85)' });
    tag(ctx, '2D 시뮬레이션 · 간접광만 ×3', 320, 168);
  },
};

// 탐침에서 광선 16개를 복셀로 따라간다
function probe(s) {
  s.rays = [];
  let sum = 0;
  for (let k = 0; k < 16; k++) {
    const a = ((k + 0.5) / 16) * Math.PI * 2;
    const r = voxelRay(s.vox, PROBE.x, PROBE.y, Math.cos(a), Math.sin(a));
    s.rays.push(r);
    sum += r.rgb[0];
  }
  s.here = sum / 16;
}
