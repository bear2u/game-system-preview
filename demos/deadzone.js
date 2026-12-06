import * as D from '../src/engine/draw.js';
import { deadzone, responseCurve } from '../src/core/feel.js';

const GROUND = 140;
// 스틱 원본 값: 손을 뗀 동안 0.08 정도 쏠림(드리프트), 이후 절반·끝까지 기울임
const stick = (f) => {
  const drift = 0.08 + Math.sin(f * 0.3) * 0.02;
  if (f < 80) return { x: drift, y: 0.03 };
  if (f < 130) return { x: 0.45, y: 0 };
  if (f < 170) return { x: 1, y: 0 };
  return { x: drift, y: 0.03 };
};
export default {
  id: 'deadzone',
  keys: [],
  frames: 210,
  variants: [
    { label: 'OFF', sub: '스틱 값을 그대로 속도로 씀', params: { dz: 0, exp: 1 } },
    { label: 'ON', sub: '데드존 0.15 + 반응 곡선(1.6제곱)', params: { dz: 0.15, exp: 1.6 } },
  ],
  init: () => ({ x: 30, raw: { x: 0, y: 0 }, out: { x: 0, y: 0 }, popups: [], warned: false }),
  update(s, inp, { frame, params }) {
    s.raw = stick(frame);
    const d = params.dz ? deadzone(s.raw.x, s.raw.y, params.dz) : s.raw;
    s.out = { x: responseCurve(d.x, params.exp), y: 0 };
    s.x += s.out.x * 2.4;
    if (frame === 70 && Math.abs(s.x - 30) > 3) D.popup(s, '손을 안 댔는데 움직임', s.x, 70, D.C.off, 80);
    if (frame === 70 && Math.abs(s.x - 30) <= 3) D.popup(s, '가만히 서 있음', s.x, 70, D.C.on, 80);
  },
  draw(ctx, s, { assets, params, frame }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    D.sprite(ctx, assets.hero, s.x, GROUND + 1, 42);
    // 스틱 시각화
    const cx = 270, cy = 62, R = 32;
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(cx, cy, R + 6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#2c3340'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
    if (params.dz) { ctx.fillStyle = 'rgba(229,72,77,0.25)'; ctx.beginPath(); ctx.arc(cx, cy, R * params.dz, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#9aa1ae'; ctx.beginPath(); ctx.arc(cx + s.raw.x * R, cy + s.raw.y * R, 4, 0, 7); ctx.fill();
    ctx.fillStyle = D.C.info; ctx.beginPath(); ctx.arc(cx + s.out.x * R, cy + s.out.y * R, 3, 0, 7); ctx.fill();
    D.text(ctx, '회색=원본 · 파랑=처리 후', cx, cy + R + 14, { size: 8, align: 'center' });
    D.text(ctx, `원본 ${s.raw.x.toFixed(2)} → 속도 ${s.out.x.toFixed(2)}`, 8, 30 + 0, { size: 9, color: D.C.white, bg: D.C.ink });
    if (frame < 80 || frame >= 170) D.text(ctx, '손 뗌 (스틱 쏠림만 있음)', 8, 48, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)' });
    D.drawPopups(ctx, s);
  },
};
