import * as D from '../src/engine/draw.js';
import { responseCurve } from '../src/core/feel.js';

const MAX_TURN = 0.1; // 스틱 끝까지 = 0.1 라디안/프레임
const EXP = 1.8;
const TAP = 0.3, TAP_LEN = 6;
const fine = responseCurve(TAP, EXP) * MAX_TURN * TAP_LEN; // 곡선에서 '살짝 치기' 한 번의 회전량
const START = -0.8;
const T1 = START + 2.0 + fine;        // 크게 돌린 뒤 살짝 더
const T2 = T1 + fine;                 // 목표가 조금 더 움직임
// 두 패널에 똑같이 들어가는 스틱 입력 (사람이 실제로 민 값)
const stickAt = (f) => (f >= 20 && f < 40 ? 1 : f >= 60 && f < 60 + TAP_LEN ? TAP : f >= 130 && f < 130 + TAP_LEN ? TAP : 0);
const targetAt = (f) => (f < 110 ? T1 : T2);
export default {
  id: 'sensitivity-curve',
  keys: [],
  frames: 190,
  variants: [
    { label: 'OFF', sub: '선형: 살짝 친 만큼도 크게 돎', params: { exp: 1 } },
    { label: 'ON', sub: '곡선: 살짝은 조금, 끝까지는 똑같이 빠르게', params: { exp: EXP } },
  ],
  init: () => ({ a: START, stick: 0, popups: [] }),
  update(s, inp, { frame, params }) {
    s.stick = stickAt(frame);
    s.a += responseCurve(s.stick, params.exp) * MAX_TURN;
    if (frame === 70 || frame === 140) {
      const err = Math.abs(s.a - targetAt(frame)) * (180 / Math.PI);
      D.popup(s, err < 2 ? '조준 성공' : `${err.toFixed(1)}° 지나침`, 92, 30, err < 2 ? D.C.on : D.C.off, 60);
    }
  },
  draw(ctx, s, { frame, params, assets }) {
    D.background(ctx, { hills: false, pit: false });
    const cx = 92, cy = 110;
    const goal = targetAt(frame);
    ctx.fillStyle = 'rgba(48,164,108,0.3)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 80, goal - 0.035, goal + 0.035); ctx.fill();
    D.sprite(ctx, assets.blob, cx + Math.cos(goal) * 66, cy + Math.sin(goal) * 66 + 9, 20);
    ctx.strokeStyle = 'rgba(27,31,39,0.15)'; ctx.beginPath(); ctx.arc(cx, cy, 66, 0, 7); ctx.stroke();
    ctx.strokeStyle = D.C.off; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(s.a) * 80, cy + Math.sin(s.a) * 80); ctx.stroke(); ctx.lineWidth = 1;
    ctx.fillStyle = '#2c3340'; ctx.beginPath(); ctx.arc(cx, cy, 9, 0, 7); ctx.fill();
    const hx = 200, hy = 44, hw = 100, hh = 70;
    ctx.fillStyle = 'rgba(255,255,255,0.88)'; D.roundRect(ctx, hx - 6, hy - 6, hw + 12, hh + 26, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(27,31,39,0.3)'; ctx.strokeRect(hx, hy, hw, hh);
    ctx.strokeStyle = D.C.info; ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i <= 40; i++) { const t = i / 40; i ? ctx.lineTo(hx + t * hw, hy + hh - responseCurve(t, params.exp) * hh) : ctx.moveTo(hx, hy + hh); }
    ctx.stroke(); ctx.lineWidth = 1;
    const m = Math.abs(s.stick);
    if (m > 0) { ctx.fillStyle = D.C.off; ctx.beginPath(); ctx.arc(hx + m * hw, hy + hh - responseCurve(m, params.exp) * hh, 4, 0, 7); ctx.fill(); }
    D.text(ctx, '스틱 기울기 → 회전 속도', hx, hy + hh + 12, { size: 8 });
    D.text(ctx, `스틱 ${(s.stick * 100).toFixed(0)}%`, hx, hy - 14, { size: 10, color: D.C.white, bg: m ? D.C.accent : 'rgba(27,31,39,0.6)' });
    D.text(ctx, '두 화면에 똑같은 스틱 입력: 끝까지 1번, 30%로 살짝 2번', 8, 168, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.7)' });
    D.drawPopups(ctx, s);
  },
};
