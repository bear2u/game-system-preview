import * as D from '../src/engine/draw.js';

const GROUND = 146;
const BX = 160;
const fly = (f) => ({ x: 160 + Math.cos(f * 0.035) * 120, y: 70 + Math.sin(f * 0.07) * 34 });
export default {
  id: 'procedural-anim',
  keys: [],
  frames: 240,
  variants: [
    { label: 'OFF', sub: '정해진 그림 한 장', params: { proc: false } },
    { label: 'ON', sub: '시선·몸 기울기·숨쉬기를 매 프레임 계산', params: { proc: true } },
  ],
  init: () => ({ f: 0, lean: 0 }),
  update(s, inp, { frame }) { s.f = frame; const t = fly(frame); s.lean += (Math.max(-0.25, Math.min(0.25, (t.x - BX) / 300)) - s.lean) * 0.1; },
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    const t = fly(s.f);
    // 나비
    ctx.fillStyle = '#ffb224';
    const wing = Math.abs(Math.sin(s.f * 0.5)) * 6 + 2;
    ctx.beginPath(); ctx.ellipse(t.x - 3, t.y, wing, 5, 0, 0, Math.PI * 2); ctx.ellipse(t.x + 3, t.y, wing, 5, 0, 0, Math.PI * 2); ctx.fill();
    const H = 64;
    const breath = params.proc ? Math.sin(s.f * 0.08) * 0.04 : 0;
    const flip = params.proc ? t.x > BX : false;
    const rot = params.proc ? s.lean : 0;
    D.sprite(ctx, assets.blob, BX, GROUND + 1, H, { sx: 1 + breath, sy: 1 - breath, rot, flip });
    // 눈: 몸 위 같은 자리에 다시 그리고 동공을 대상 쪽으로
    const w = (79 * H) / 56;
    const ex0 = (0.27 - 0.5) * w * (flip ? -1 : 1), ey0 = -H * 0.5 * (1 - breath);
    const ex = BX + ex0 * Math.cos(rot) - ey0 * Math.sin(rot), ey = GROUND + 1 + ex0 * Math.sin(rot) + ey0 * Math.cos(rot);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(ex, ey, 7.5, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#173d2a'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.lineWidth = 1;
    const ang = Math.atan2(t.y - ey, t.x - ex);
    const look = params.proc ? 3.5 : 0;
    const px = ex + Math.cos(ang) * look + (params.proc ? 0 : -3), py = ey + Math.sin(ang) * look;
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(px, py, 3.6, 0, Math.PI * 2); ctx.fill();
    if (params.proc) { ctx.strokeStyle = 'rgba(62,99,221,0.35)'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(t.x, t.y); ctx.stroke(); ctx.setLineDash([]); }
  },
};
