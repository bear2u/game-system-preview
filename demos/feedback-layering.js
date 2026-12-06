import * as D from '../src/engine/draw.js';

const GROUND = 140;
const HITS = [24, 84, 144];
function speaker(ctx, x, y, on, k) {
  ctx.fillStyle = on ? D.C.accent : '#5b616e';
  ctx.fillRect(x, y - 4, 6, 8); ctx.beginPath(); ctx.moveTo(x + 6, y - 4); ctx.lineTo(x + 12, y - 9); ctx.lineTo(x + 12, y + 9); ctx.lineTo(x + 6, y + 4); ctx.fill();
  if (on) { ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2; for (let i = 1; i <= 3; i++) { ctx.globalAlpha = Math.max(0, k - i * 0.15); ctx.beginPath(); ctx.arc(x + 12, y, 4 + i * 5, -0.8, 0.8); ctx.stroke(); } ctx.globalAlpha = 1; ctx.lineWidth = 1; }
}
export function pad(ctx, x, y, shake, on) {
  ctx.save(); ctx.translate(x + shake, y);
  ctx.fillStyle = on ? D.C.accent : '#5b616e';
  D.roundRect(ctx, -16, -8, 32, 16, 8); ctx.fill();
  ctx.fillStyle = D.C.ink; ctx.fillRect(-10, -1, 6, 2); ctx.fillRect(-8, -3, 2, 6);
  ctx.beginPath(); ctx.arc(8, -2, 1.8, 0, 7); ctx.arc(11, 1, 1.8, 0, 7); ctx.fill();
  ctx.restore();
}
export default {
  id: 'feedback-layering',
  keys: ['attack'],
  frames: 190,
  variants: [
    { label: 'OFF', sub: '화면 효과 한 겹만', params: { layers: false } },
    { label: 'ON', sub: '화면 + 소리 + 진동을 같은 순간에 겹침', params: { layers: true } },
  ],
  input: (f) => ({ attack: HITS.some((h) => f >= h - 8 && f < h - 5) }),
  init: () => ({ since: 999, f: 0 }),
  update(s, inp, { frame }) { s.f = frame; s.since = HITS.includes(frame) ? 0 : s.since + 1; },
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    const k = Math.max(0, 1 - s.since / 14);
    D.sprite(ctx, assets.blob, 190, GROUND + 1, 36, { flash: k });
    D.sprite(ctx, assets.hero, 130, GROUND + 1, 44, { rot: k > 0 ? 0.25 : 0 });
    if (k > 0.5) { ctx.fillStyle = `rgba(255,246,194,${k})`; ctx.beginPath(); ctx.arc(170, GROUND - 22, 14 * k, 0, 7); ctx.fill(); }
    // 피드백 채널 표시
    const rows = [['화면', true], ['소리', params.layers], ['진동', params.layers]];
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; D.roundRect(ctx, 8, 26, 112, 70, 6); ctx.fill();
    rows.forEach(([name, on], i) => {
      const y = 40 + i * 20, active = on && k > 0;
      D.text(ctx, name, 16, y, { size: 10, color: on ? D.C.ink : '#9aa1ae' });
      if (i === 0) { ctx.fillStyle = active ? D.C.accent : '#5b616e'; ctx.beginPath(); ctx.arc(64, y, 6, 0, 7); ctx.fill(); }
      if (i === 1) speaker(ctx, 58, y, active, k);
      if (i === 2) pad(ctx, 72, y, active ? Math.sin(s.f * 2.5) * 3 * k : 0, active);
      if (!on) D.text(ctx, '없음', 104, y, { size: 8, color: '#9aa1ae', align: 'right' });
    });
    D.text(ctx, 'GIF는 소리·진동을 담을 수 없어 아이콘으로 표시', 312, 168, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'right' });
  },
};
