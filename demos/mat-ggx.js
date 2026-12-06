import * as D from '../src/engine/draw.js';
import { panel, ball, tag, card, lightMarker, frontOrbit } from '../src/engine/mat-a-draw.js';
import { ggxSpec, ggxD, blinnMatchedD, dot } from '../src/core/mat-a.js';

// 금 공 세 개(거칠기 0.2 / 0.35 / 0.5). OFF는 블린-퐁 분포, ON은 GGX(작은 거울 조각 분포). 꼭대기 밝기는 같게 맞췄다.
const GOLD = [1.0, 0.78, 0.34];
const BALLS = [{ x: 58, r: 0.2, deg: 10 }, { x: 160, r: 0.35, deg: 20 }, { x: 262, r: 0.5, deg: 30 }];
const BY = 66, PERIOD = 240;
const lightAt = (f) => frontOrbit(Math.PI / 2 + (f / PERIOD) * Math.PI * 2, 0.8);
const Dof = (ggx) => (ggx ? ggxD : blinnMatchedD);
// 하이라이트 중심에서 deg도 벗어난 곳의 밝기(꼭대기 대비 %)
const tail = (ggx, r, deg) => Dof(ggx)(Math.cos(deg * Math.PI / 180), r) / Dof(ggx)(1, r) * 100;
const pct = (v) => (v < 0.1 ? v.toFixed(2) : v < 10 ? v.toFixed(1) : Math.round(v));

export default {
  id: 'mat-ggx',
  keys: [],
  frames: PERIOD,
  variants: [
    { label: 'OFF', sub: '블린-퐁: 하이라이트가 뚝 끊김', params: { ggx: false } },
    { label: 'ON', sub: 'GGX: 거울 조각 분포, 긴 꼬리', params: { ggx: true } },
  ],
  init: () => ({ l: lightAt(0) }),
  update(s, inp, { frame }) { s.l = lightAt(frame); },
  trace: (s) => ({ l: s.l.map((v) => +v.toFixed(2)) }),
  draw(ctx, s, { params }) {
    panel(ctx);
    const Dfn = Dof(params.ggx);
    for (const b of BALLS) {
      ball(ctx, b.x, BY, 30, 2, (n, v) => {
        const nl = Math.max(0, dot(n, s.l));
        const k = ggxSpec(n, v, s.l, b.r, 1, Dfn) * nl * 1.6;
        return GOLD.map((c) => c * (k + 0.06));
      }, 16);
      lightMarker(ctx, b.x, BY, 38, s.l);
      D.text(ctx, `거칠기 ${b.r}`, b.x, BY + 40, { size: 9, color: D.C.white, align: 'center' });
      card(ctx, `${b.deg}도 옆 ${pct(tail(params.ggx, b.r, b.deg))}%`, b.x, BY + 56, params.ggx ? D.C.on : D.C.off);
    }
    // 아래: 하이라이트 단면(중심에서 벗어난 각도 → 밝기). 거칠기 0.35
    const gx = 20, gy = 168, gw = 160, gh = 34;
    ctx.strokeStyle = '#8b93a7'; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + gw, gy); ctx.stroke();
    ctx.strokeStyle = params.ggx ? '#5ee09a' : '#ff8a8d'; ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const deg = i * 0.5;
      const y = Math.min(1, 8 * Dfn(Math.cos(deg * Math.PI / 180), 0.35) / Dfn(1, 0.35)); // 꼬리를 8배 키워 봄
      const x = gx + (i / 60) * gw;
      if (i) ctx.lineTo(x, gy - y * gh); else ctx.moveTo(x, gy - y * gh);
    }
    ctx.stroke(); ctx.lineWidth = 1;
    D.text(ctx, '거칠기 0.35 단면: 0도 → 30도 (세로 ×8)', gx + gw / 2, gy + 6, { size: 8, color: '#c9cfdb', align: 'center' });
    tag(ctx, '개념 · 꼭대기 밝기는 같게 맞춤', 320, 172);
  },
};
