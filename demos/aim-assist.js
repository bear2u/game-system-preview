import * as D from '../src/engine/draw.js';
import { aimAssist } from '../src/core/feel.js';

const ORIGIN = { x: 160, y: 168 };
const targetsAt = (f) => [{ x: 160 + Math.sin(f * 0.012) * 90, y: 52 }];
export default {
  id: 'aim-assist',
  keys: ['fire'],
  frames: 240,
  variants: [
    { label: 'OFF', sub: '흔들리는 손 그대로 조준', params: { assist: 0 } },
    { label: 'ON', sub: '적 근처에서 조준이 끌려감 (자석 효과 60%)', params: { assist: 0.6 } },
  ],
  input: (f) => ({ fire: f % 20 < 2 && f > 10 }),
  init: () => ({ aim: -Math.PI / 2, raw: -Math.PI / 2, bullets: [], hits: 0, shots: 0, flash: [0], popups: [] }),
  update(s, inp, { frame, params }) {
    const ts = targetsAt(frame);
    const t = ts[0];
    // 사람 손: 목표 방향 + 큰 흔들림
    const ideal = Math.atan2(t.y - ORIGIN.y, t.x - ORIGIN.x);
    const wobble = Math.sin(frame * 0.23) * 0.13 + Math.sin(frame * 0.61 + 1) * 0.08;
    const hand = ideal + wobble;
    s.raw = hand;
    s.aim = params.assist ? aimAssist(hand, ORIGIN, ts, { cone: 0.3, strength: params.assist }) : hand;
    if (inp.firePressed) { s.shots++; s.bullets.push({ x: ORIGIN.x, y: ORIGIN.y, vx: Math.cos(s.aim) * 12, vy: Math.sin(s.aim) * 12 }); }
    for (const b of s.bullets) {
      b.x += b.vx; b.y += b.vy;
      ts.forEach((tt, i) => { if (!b.dead && Math.hypot(b.x - tt.x, b.y - tt.y) < 12) { b.dead = true; s.hits++; s.flash[i] = 1; D.popup(s, '명중', tt.x, tt.y - 20, D.C.on, 30); } });
    }
    s.bullets = s.bullets.filter((b) => !b.dead && b.y > -10);
    s.flash = s.flash.map((v) => Math.max(0, v - 0.1));
  },
  draw(ctx, s, { assets, frame, params }) {
    ctx.fillStyle = '#dff1d6'; ctx.fillRect(0, 0, 320, 180);
    ctx.strokeStyle = 'rgba(27,31,39,0.08)';
    for (let x = 0; x < 320; x += 20) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 180); ctx.stroke(); }
    targetsAt(frame).forEach((t, i) => D.sprite(ctx, assets.blob, t.x, t.y + 12, 28, { flash: s.flash[i] }));
    if (params.assist) { ctx.strokeStyle = 'rgba(62,99,221,0.25)'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(ORIGIN.x, ORIGIN.y); ctx.lineTo(ORIGIN.x + Math.cos(s.raw) * 200, ORIGIN.y + Math.sin(s.raw) * 200); ctx.stroke(); ctx.setLineDash([]); }
    ctx.strokeStyle = D.C.off; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ORIGIN.x, ORIGIN.y); ctx.lineTo(ORIGIN.x + Math.cos(s.aim) * 200, ORIGIN.y + Math.sin(s.aim) * 200); ctx.stroke(); ctx.lineWidth = 1;
    ctx.fillStyle = D.C.ink; for (const b of s.bullets) { ctx.beginPath(); ctx.arc(b.x, b.y, 2.5, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#2c3340'; ctx.beginPath(); ctx.arc(ORIGIN.x, ORIGIN.y, 10, 0, 7); ctx.fill();
    D.text(ctx, `명중 ${s.hits} / ${s.shots}`, 312, 30, { size: 11, color: D.C.white, bg: D.C.ink, align: 'right' });
    if (params.assist) D.text(ctx, '점선 = 손이 가리킨 방향, 빨강 = 보정된 조준', 8, 168, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.7)' });
    D.drawPopups(ctx, s);
  },
};
