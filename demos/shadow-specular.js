import * as D from '../src/engine/draw.js';
import { GROUND, tag, box, arrow } from '../src/engine/shadow-scene.js';
import { occlusion, specularVisibility, rectSegs } from '../src/core/shadow.js';

// 반짝이는 금속 바닥. 왼쪽 벽과 큰 상자 사이에 좁은 틈(구석)이 있다.
const wall = { x: 0, y: 30, w: 24, h: GROUND - 30 };
const block = { x: 66, y: 80, w: 64, h: GROUND - 80 };
const segs = [...rectSegs(wall), ...rectSegs(block), [{ x: -10, y: GROUND }, { x: 330, y: GROUND }]];
const UP = { x: 0, y: -1 };
const floorXs = [];
for (let x = 24; x < 320; x += 2) if (x < block.x || x >= block.x + block.w) floorXs.push(x);
const AO = Object.fromEntries(floorXs.map((x) => [x, occlusion(x, GROUND - 0.5, UP, segs, { samples: 12, radius: 40 })]));
const PROBE_X = 44;

// 눈(카메라) 위치에서 본 바닥 점의 반사 방향: 시선을 바닥 법선에 대해 뒤집은 것
function reflectDir(x, eye) {
  const vx = eye.x - x, vy = eye.y - GROUND, l = Math.hypot(vx, vy);
  return { x: -vx / l, y: vy / l };
}

export default {
  id: 'shadow-specular',
  keys: [],
  frames: 220,
  variants: [
    { label: 'OFF', sub: 'AO만: 틈인데 반사광은 그대로 번쩍', params: { so: false } },
    { label: 'ON', sub: '스펙큘러 오클루전: 반사도 가려짐', params: { so: true } },
  ],
  init: () => ({ eye: { x: 300, y: 40 } }),
  update(s, inp, { frame }) {
    const t = (Math.sin(frame / 35) + 1) / 2;
    s.eye = { x: Math.round(170 + t * 130), y: 34 };
  },
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#dfe4ec'; ctx.fillRect(0, 0, 320, GROUND);
    ctx.fillStyle = '#4a5263'; ctx.fillRect(0, GROUND, 320, 40);
    box(ctx, wall, '#a9b1bf');
    box(ctx, block, '#6b7385');
    // 바닥: AO로 어두워진 바탕 + 하늘을 비추는 반사광 띠
    for (const x of floorXs) {
      const ao = AO[x];
      if (ao > 0) { ctx.fillStyle = `rgba(20,24,36,${(Math.round(ao * 4) / 4 * 0.75).toFixed(2)})`; ctx.fillRect(x, GROUND - 10, 2, 10); ctx.fillRect(x, GROUND, 2, 8); }
      const vis = params.so ? specularVisibility(x, GROUND - 0.5, reflectDir(x, s.eye), segs, { radius: 120, spread: 0.25, samples: 5 }) : 1;
      const a = Math.round(vis * 4) / 4;
      if (a > 0) { ctx.fillStyle = `rgba(255,255,255,${(a * 0.9).toFixed(2)})`; ctx.fillRect(x, GROUND, 2, 5); ctx.fillStyle = `rgba(190,225,255,${(a * 0.8).toFixed(2)})`; ctx.fillRect(x, GROUND + 5, 2, 4); }
    }
    // 틈 바닥의 반짝임
    const crevVis = params.so ? specularVisibility(PROBE_X, GROUND - 0.5, reflectDir(PROBE_X, s.eye), segs, { radius: 120, spread: 0.25, samples: 5 }) : 1;
    if (crevVis > 0.5) {
      const tw = 10 + Math.sin(s.eye.x / 6) * 3;
      ctx.fillStyle = '#fff7c2';
      ctx.beginPath(); ctx.moveTo(PROBE_X + 8, GROUND - tw - 2); ctx.lineTo(PROBE_X + 10, GROUND - 4); ctx.lineTo(PROBE_X + 8 + tw, GROUND - 2); ctx.lineTo(PROBE_X + 10, GROUND); ctx.lineTo(PROBE_X + 8, GROUND + tw - 2); ctx.lineTo(PROBE_X + 6, GROUND); ctx.lineTo(PROBE_X + 8 - tw, GROUND - 2); ctx.lineTo(PROBE_X + 6, GROUND - 4); ctx.fill();
    }
    // 눈과 탐침
    ctx.fillStyle = D.C.ink; ctx.beginPath(); ctx.ellipse(s.eye.x, s.eye.y, 9, 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = D.C.white; ctx.beginPath(); ctx.arc(s.eye.x, s.eye.y, 2.5, 0, 7); ctx.fill();
    D.text(ctx, '보는 눈', s.eye.x, s.eye.y + 12, { size: 8, align: 'center', color: D.C.ink });
    const R = reflectDir(PROBE_X, s.eye);
    const vis = specularVisibility(PROBE_X, GROUND - 0.5, R, segs, { radius: 120, spread: 0.25, samples: 5 });
    ctx.strokeStyle = 'rgba(27,31,39,0.35)'; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(PROBE_X, GROUND); ctx.lineTo(s.eye.x, s.eye.y); ctx.stroke(); ctx.setLineDash([]);
    arrow(ctx, PROBE_X, GROUND - 1, PROBE_X + R.x * 30, GROUND - 1 + R.y * 30, vis < 1 ? D.C.off : D.C.on);
    const shown = params.so ? Math.round(vis * 100) : 100;
    const msg = params.so ? `틈의 반사: 반사 방향이 벽에 막힘 → ${shown}%` : '틈의 반사: 막혔는데도 100% 번쩍';
    D.text(ctx, msg, 160, 158, { size: 10, color: D.C.white, bg: params.so ? D.C.on : D.C.off, align: 'center' });
    D.text(ctx, '틈', PROBE_X, GROUND - 60, { size: 9, color: D.C.white, bg: D.C.ink, align: 'center' });
    tag(ctx, '개념 (2D로 옮김)', 174);
  },
};
