import * as D from '../src/engine/draw.js';
import { panel, ball, tag, card, arrow, lightMarker } from '../src/engine/mat-a-draw.js';
import { brdf, norm, dot } from '../src/core/mat-a.js';

// 같은 빛, 같은 공 모양, 반사 규칙(BRDF)만 다른 세 재질. 아래는 표면 단면에서 나가는 빛의 세기(극좌표).
const MATS = [
  { name: '무광 (확산만)', x: 55, m: { albedo: 0.8, rough: 1, f0: 0 }, tint: [1, 0.55, 0.35] },
  { name: '광택 (확산+반사)', x: 160, m: { albedo: 0.35, rough: 0.3, f0: 0.04 }, tint: [0.35, 0.6, 1] },
  { name: '거울에 가까움', x: 265, m: { albedo: 0, rough: 0.12, f0: 0.9 }, tint: [0.9, 0.9, 0.95] },
];
const BY = 52, SY = 148, LOBE = 40;
const HOLD = 30, ANGLES = [-65, -40, -15, -40]; // 빛이 법선에서 기운 각도(왼쪽 위)
const angleAt = (f) => ANGLES[Math.floor(f / HOLD) % ANGLES.length];
const rad = (d) => d * Math.PI / 180;
const dir2 = (deg) => [Math.sin(rad(deg)), 0, Math.cos(rad(deg))];

// 단면: 들어오는 빛(-deg)에 대해 나가는 방향 o(-90~90도)의 brdf × cos(들어오는 각)
function lobe(m, deg) {
  const n = [0, 0, 1], l = dir2(deg), pts = [];
  for (let o = -88; o <= 88; o += 4) pts.push({ o, v: brdf(m, n, dir2(o), l) * l[2] });
  return pts;
}
// 거울 방향 / 거울 방향에서 법선 쪽으로 30도 벗어난 방향 세기 비
const mirrorRatio = (m, deg) => { const n = [0, 0, 1], l = dir2(deg); return brdf(m, n, dir2(-deg), l) / brdf(m, n, dir2(-deg + 30 * Math.sign(deg)), l); };

export default {
  id: 'mat-brdf',
  keys: [],
  frames: HOLD * ANGLES.length * 2,
  variants: [{ label: '개념', color: D.C.info, sub: '같은 빛 · 재질마다 다른 반사 규칙(BRDF)', params: {} }],
  init: () => ({ deg: angleAt(0) }),
  update(s, inp, { frame }) { s.deg = angleAt(frame); },
  trace: (s) => ({ deg: s.deg, ratio: MATS.map((c) => +mirrorRatio(c.m, s.deg).toFixed(1)) }),
  draw(ctx, s) {
    panel(ctx);
    const l3 = norm([Math.sin(rad(s.deg)), 0.35, Math.cos(rad(s.deg))]);
    for (const c of MATS) {
      ball(ctx, c.x, BY, 28, 2, (n, v) => {
        const k = brdf(c.m, n, v, l3) * Math.max(0, dot(n, l3)) * 2.6 + 0.03;
        return c.tint.map((t) => (c.m.f0 > 0.5 ? 1 : t) * k);
      });
      lightMarker(ctx, c.x, BY, 36, l3);
      D.text(ctx, c.name, c.x, BY + 36, { size: 9, color: D.C.white, align: 'center' });
      // 단면 극좌표
      ctx.strokeStyle = '#8b93a7'; ctx.beginPath(); ctx.moveTo(c.x - 48, SY); ctx.lineTo(c.x + 48, SY); ctx.stroke();
      const pts = lobe(c.m, s.deg), max = Math.max(...pts.map((p) => p.v));
      ctx.fillStyle = 'rgba(255,210,90,0.35)'; ctx.strokeStyle = '#ffd84d'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(c.x, SY);
      for (const p of pts) { const r = LOBE * p.v / max; ctx.lineTo(c.x + Math.sin(rad(p.o)) * r, SY - Math.cos(rad(p.o)) * r); }
      ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.lineWidth = 1;
      const a = rad(s.deg);
      arrow(ctx, c.x + Math.sin(a) * 44, SY - Math.cos(a) * 44, c.x + Math.sin(a) * 4, SY - Math.cos(a) * 4, '#ffffff', 1.5);
      const r = mirrorRatio(c.m, s.deg);
      card(ctx, `거울 방향 ×${r >= 1000 ? '1000+' : r >= 100 ? Math.round(r) : r.toFixed(1)}`, c.x, SY + 10, c.m.f0 > 0.5 ? D.C.on : c.m.f0 > 0 ? D.C.info : D.C.off, 8);
    }
    tag(ctx, '개념 · 노란 모양: 나가는 빛 · ×: 거울 방향 ÷ 30도 옆', 320, 172);
  },
};
