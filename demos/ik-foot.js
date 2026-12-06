import * as D from '../src/engine/draw.js';
import { solveIK2 } from '../src/core/feel.js';
import { limb, head } from '../src/engine/mannequin.js';

const ground = (x) => (x < 90 ? 150 : x < 250 ? 150 - Math.floor((x - 90) / 22) * 9 - 9 : 150 - 8 * 9);
const THIGH = 17, SHIN = 17;
export default {
  id: 'ik-foot',
  keys: [],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '다리는 평지 기준으로만 움직임', params: { ik: false } },
    { label: 'ON', sub: '발 위치를 계단에 맞추고 무릎을 IK로 계산', params: { ik: true } },
  ],
  init: () => ({ x: 30, phase: 0, bad: 0 }),
  update(s) { s.x += 0.95; s.phase += 0.07; if (s.x > 300) s.x = 300; },
  draw(ctx, s, { params }) {
    D.background(ctx, { pit: false });
    ctx.fillStyle = D.C.dirt; ctx.beginPath(); ctx.moveTo(0, 180);
    for (let x = 0; x <= 320; x++) ctx.lineTo(x, ground(x));
    ctx.lineTo(320, 180); ctx.fill();
    ctx.strokeStyle = D.C.grass; ctx.lineWidth = 3; ctx.beginPath();
    for (let x = 0; x <= 320; x++) x ? ctx.lineTo(x, ground(x) + 1) : ctx.moveTo(0, ground(0) + 1);
    ctx.stroke(); ctx.lineWidth = 1;
    const feet = [0, Math.PI].map((o) => {
      const c = Math.sin(s.phase + o);
      return { x: s.x + c * 9, lift: Math.max(0, Math.cos(s.phase + o)) * 5 };
    });
    let hipY;
    if (params.ik) hipY = Math.min(...feet.map((f) => ground(f.x))) - (THIGH + SHIN) * 0.92;
    else hipY = ground(s.x) - (THIGH + SHIN) * 0.95;
    const hip = { x: s.x, y: hipY };
    let errors = 0;
    feet.forEach((f, i) => {
      let foot, knee;
      if (params.ik) {
        const r = solveIK2(hip.x, hip.y, THIGH, SHIN, f.x, ground(f.x) - f.lift, -1);
        foot = { x: r.ex, y: r.ey }; knee = { x: r.kx, y: r.ky };
      } else {
        foot = { x: f.x, y: hip.y + (THIGH + SHIN) * 0.95 - f.lift };
        knee = { x: (hip.x + foot.x) / 2 + 3, y: (hip.y + foot.y) / 2 };
      }
      const gap = foot.y - ground(foot.x);
      const wrong = Math.abs(gap) > 2.5 && f.lift < 1;
      if (wrong) errors++;
      const col = i ? '#3e63dd' : '#2c3340';
      limb(ctx, hip, knee, 5, col); limb(ctx, knee, foot, 5, col);
      ctx.fillStyle = wrong ? D.C.off : D.C.on;
      ctx.beginPath(); ctx.arc(foot.x, foot.y, 3, 0, Math.PI * 2); ctx.fill();
      if (wrong) D.text(ctx, gap > 0 ? '발이 땅을 뚫음' : '발이 떠 있음', foot.x, foot.y + 12, { size: 8, color: D.C.white, bg: D.C.off, align: 'center' });
    });
    const chest = { x: hip.x + 2, y: hip.y - 24 };
    limb(ctx, chest, hip, 8);
    limb(ctx, chest, { x: chest.x - 6, y: chest.y + 18 }, 4);
    head(ctx, { x: chest.x + 1, y: chest.y - 10 });
    D.text(ctx, '코드 드로잉 인형', 8, 30, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.6)' });
  },
};
