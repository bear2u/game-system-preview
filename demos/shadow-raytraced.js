import * as D from '../src/engine/draw.js';
import { GROUND, scene, shadeGrid, tag, box, sun } from '../src/engine/shadow-scene.js';
import { createShadowMap, shadowLit, rayLit, castRay, rectSegs } from '../src/core/shadow.js';

// 가는 난간 살: 두께 3px 기둥 9개 (2D 단면에서는 손잡이를 빼야 기둥 그림자가 따로 보인다)
const posts = Array.from({ length: 9 }, (_, i) => ({ x: 70 + i * 18, y: GROUND - 40, w: 3, h: 40 }));
const segs = posts.flatMap(rectSegs);
const TEXEL = 14;

function compute(s, frame) {
  s.angle = 0.17 + Math.sin(frame / 45) * 0.05;
  const sn = Math.sin(s.angle), cs = Math.cos(s.angle);
  const u0 = -(GROUND + 6) * sn, u1 = 320 * cs;
  s.map = createShadowMap({ angle: s.angle, u0, u1, res: Math.round((u1 - u0) / TEXEL), segs });
  return s;
}

export default {
  id: 'shadow-raytraced',
  keys: [],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '섀도 맵 (칸 14px)', params: { rt: false } },
    { label: 'ON', sub: '레이 트레이싱 (점마다 광선 1개)', params: { rt: true } },
  ],
  init: () => compute({}, 0),
  update(s, inp, { frame, params }) {
    compute(s, frame);
    const lit = params.rt ? (x) => rayLit(x, GROUND, s.angle, segs) : (x) => shadowLit(s.map, x, GROUND, 2);
    let runs = 0, prev = true;
    for (let x = 60; x < 260; x++) { const l = lit(x); if (!l && prev) runs++; prev = l; }
    s.runs = runs;
  },
  draw(ctx, s, { params }) {
    scene(ctx);
    sun(ctx, 40, 34, 7);
    const lit = params.rt ? (x, y) => rayLit(x, y, s.angle, segs) : (x, y) => shadowLit(s.map, x, y, 2);
    shadeGrid(ctx, (x, y) => (y >= GROUND - 2 ? (lit(x, GROUND) ? 0 : 1) : lit(x, y) ? 0 : 0.5), { y0: 56, cell: 2, max: 0.65, levels: 2 });
    for (const p of posts) box(ctx, p, '#6b7385');
    if (params.rt) {
      // 바닥 몇 점에서 빛 쪽으로 쏜 광선
      const d = { x: -Math.sin(s.angle), y: -Math.cos(s.angle) };
      for (const x0 of [120, 127, 134, 141, 148]) {
        const t = castRay({ x: x0, y: GROUND - 1 }, d, segs);
        const blocked = t !== Infinity;
        const len = blocked ? t : 120;
        ctx.strokeStyle = blocked ? D.C.off : D.C.on; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x0, GROUND - 1); ctx.lineTo(x0 + d.x * len, GROUND - 1 + d.y * len); ctx.stroke();
        ctx.fillStyle = blocked ? D.C.off : D.C.on;
        ctx.beginPath(); ctx.arc(x0, GROUND - 1, 2.5, 0, 7); ctx.fill();
      }
      ctx.lineWidth = 1;
      D.text(ctx, '광선이 막히면 그림자 (빨강)', 160, 30, { size: 9, color: D.C.white, bg: D.C.on, align: 'center' });
    } else {
      // 섀도 맵 칸 경계를 바닥에 표시
      D.text(ctx, '기둥이 칸 사이로 빠져 그림자가 사라지고 깜빡임', 160, 30, { size: 9, color: D.C.white, bg: D.C.off, align: 'center' });
    }
    D.text(ctx, `난간 기둥 9개 → 바닥 그림자 조각 ${s.runs ?? '-'}개`, 160, 158, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'center' });
    tag(ctx, '시뮬레이션');
  },
};
