import * as D from '../src/engine/draw.js';
import { GROUND, scene, shadeGrid, tag, box, sun } from '../src/engine/shadow-scene.js';
import { createShadowMap, shadowLit, rectSegs } from '../src/core/shadow.js';

// 원근 흉내: 카메라(왼쪽)에서 멀수록 물체가 작게 보인다
const objs = [
  { x: 44, y: GROUND - 58, w: 12, h: 58 },
  { x: 150, y: GROUND - 44, w: 10, h: 44 },
  { x: 262, y: GROUND - 24, w: 6, h: 24 },
];
const HERO_W = 12, HERO_H = 34;
const heroAt = (f) => ({ x: 14 + Math.round(Math.min(1, f / 200) * 280), y: GROUND - HERO_H, w: HERO_W, h: HERO_H });
const Y_TOP = 74;
// 같은 해상도(16칸) 지도: 1장으로 전체 vs 3장을 가까운 곳일수록 좁게
const SINGLE = [{ x0: 0, x1: 320, res: 16 }];
const CASCADES = [{ x0: 0, x1: 56, res: 16, color: '#30a46c' }, { x0: 56, x1: 150, res: 16, color: '#ffb224' }, { x0: 150, x1: 320, res: 16, color: '#e5484d' }];

function build(angle, parts, segs) {
  const sn = Math.sin(angle), cs = Math.cos(angle);
  return parts.map((p) => ({ ...p, map: createShadowMap({ angle, u0: p.x0 * cs - (GROUND + 6) * sn, u1: p.x1 * cs - Y_TOP * sn, res: p.res, segs }) }));
}

function compute(s, frame, params) {
  s.angle = 0.75;
  s.hero = heroAt(frame);
  s.parts = build(s.angle, params.cascade ? CASCADES : SINGLE, [...objs, s.hero].flatMap(rectSegs));
  return s;
}

export default {
  id: 'shadow-cascade',
  keys: [],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '16칸 지도 1장을 전체에', params: { cascade: false } },
    { label: 'ON', sub: '16칸 지도 3장: 가까울수록 좁게', params: { cascade: true } },
  ],
  init: ({ params }) => compute({}, 0, params),
  update(s, inp, { frame, params }) { compute(s, frame, params); },
  draw(ctx, s, { params, assets }) {
    scene(ctx);
    sun(ctx, 18, 46, 6);
    const pick = (x) => s.parts.find((p) => x < p.x1) || s.parts.at(-1);
    shadeGrid(ctx, (x, y) => {
      const m = pick(x).map;
      if (y >= GROUND - 2) return shadowLit(m, x, GROUND, 1) ? 0 : 1;
      return shadowLit(m, x, y, 1) ? 0 : 0.5;
    }, { y0: Y_TOP, cell: 2, max: 0.65, levels: 2 });
    // 지도 칸 경계선 (빛 방향으로 그은 선): 촘촘할수록 그림자가 매끈하다
    for (const p of s.parts) {
      const m = p.map;
      ctx.save(); ctx.beginPath(); ctx.rect(p.x0, Y_TOP, p.x1 - p.x0, GROUND + 6 - Y_TOP); ctx.clip();
      ctx.strokeStyle = 'rgba(27,31,39,0.22)';
      for (let i = 0; i <= m.res; i++) {
        const u = m.u0 + i * m.w;
        const a = { x: u * m.P.x, y: u * m.P.y };
        const t0 = (Y_TOP - a.y) / m.L.y, t1 = (GROUND + 6 - a.y) / m.L.y;
        ctx.beginPath(); ctx.moveTo(a.x + m.L.x * t0, Y_TOP); ctx.lineTo(a.x + m.L.x * t1, GROUND + 6); ctx.stroke();
      }
      ctx.restore();
    }
    for (const o of objs) box(ctx, o, '#6b7385');
    D.sprite(ctx, assets.hero, s.hero.x + HERO_W / 2, GROUND + 1, HERO_H + 4);
    // 카메라와 거리 표시
    ctx.fillStyle = D.C.ink; ctx.fillRect(4, GROUND - 22, 12, 9);
    ctx.beginPath(); ctx.moveTo(16, GROUND - 18); ctx.lineTo(22, GROUND - 22); ctx.lineTo(22, GROUND - 13); ctx.fill();
    // 단계별 띠
    for (const p of s.parts) {
      const texel = Math.round(p.map.w);
      ctx.fillStyle = params.cascade ? p.color : '#8b93a7';
      ctx.fillRect(p.x0 + 1, GROUND + 10, p.x1 - p.x0 - 2, 4);
      const label = params.cascade ? `칸 ${texel}px` : `어디나 칸 ${texel}px`;
      D.text(ctx, label, (p.x0 + p.x1) / 2, GROUND + 24, { size: 9, color: D.C.white, bg: params.cascade ? p.color : D.C.ink, align: 'center' });
    }
    D.text(ctx, params.cascade ? '가까운 곳은 촘촘한 지도, 먼 곳은 거친 지도' : '가까운 기둥 그림자도 계단처럼 깨짐', 160, 30, { size: 9, color: D.C.white, bg: params.cascade ? D.C.on : D.C.off, align: 'center' });
    D.text(ctx, '카메라에서 가까움 → 멂', 36, 50, { size: 8, color: D.C.ink, bg: 'rgba(255,255,255,0.8)' });
    tag(ctx, '개념 (2D로 옮김)', 50);
  },
};
