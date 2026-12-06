import * as D from '../src/engine/draw.js';
import { createRagdoll, stepRagdoll } from '../src/core/feel.js';
import { drawRagdoll } from '../src/engine/mannequin.js';

const PW = 214;
const ground = (x) => (x < 50 ? 70 : x < 170 ? 70 + Math.ceil((x - 50) / 20) * 14 : 70 + 6 * 14);
const HIT = 24;
const OFFS = [[0, -40], [0, -30], [0, -16], [-9, -26], [9, -26], [-4, 0], [4, 0]];
const standing = (x) => OFFS.map(([dx, dy]) => ({ x: x + dx, y: ground(x) + dy }));
export default {
  id: 'ragdoll',
  keys: [],
  frames: 200,
  panelW: PW,
  variants: [
    { label: 'OFF', sub: '고정 쓰러짐 애니메이션', params: { mode: 'canned' } },
    { label: 'ON', sub: '래그돌', params: { mode: 'ragdoll' } },
    { label: 'ON', sub: '액티브 래그돌', params: { mode: 'active' }, color: '#3e63dd' },
  ],
  init: () => {
    const pts = standing(40);
    pts.forEach((p) => { p.px = p.x; p.py = p.y; });
    return { rd: { ...createRagdoll(40, 0), pts }, t: 0, hit: false };
  },
  update(s, inp, { frame, params }) {
    s.t = frame;
    if (frame < HIT) return;
    if (params.mode === 'canned') return;
    const push = frame === HIT ? [[0, 3.2, -1.2], [1, 2.6, -0.6]] : null;
    stepRagdoll(s.rd, { heightAt: ground, push, upright: params.mode === 'active' && frame < HIT + 120 ? 0.07 : 0 });
    if (params.mode === 'active' && frame < HIT + 120) for (const p of s.rd.pts) p.x += 0.12;
  },
  draw(ctx, s, { params }) {
    const g = ctx.createLinearGradient(0, 0, 0, 180); g.addColorStop(0, D.C.skyTop); g.addColorStop(1, D.C.skyBottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, PW, 180);
    ctx.fillStyle = D.C.dirt; ctx.beginPath(); ctx.moveTo(0, 180);
    for (let x = 0; x <= PW; x++) ctx.lineTo(x, ground(x));
    ctx.lineTo(PW, 180); ctx.fill();
    ctx.strokeStyle = D.C.grass; ctx.lineWidth = 3; ctx.beginPath();
    for (let x = 0; x <= PW; x++) x ? ctx.lineTo(x, ground(x) + 1) : ctx.moveTo(0, ground(0) + 1);
    ctx.stroke(); ctx.lineWidth = 1;
    let pts = s.rd.pts;
    if (params.mode === 'canned' && s.t >= HIT) {
      // 발을 축으로 뒤로 90도 넘어가는 고정 애니메이션: 계단이 있어도 늘 같은 동작
      const k = Math.min(1, (s.t - HIT) / 20);
      const a = (-Math.PI / 2) * (k * k);
      const fx = 40, fy = ground(40);
      pts = standing(40).map((p) => { const dx = p.x - fx, dy = p.y - fy; return { x: fx + dx * Math.cos(a) - dy * Math.sin(a), y: fy + dx * Math.sin(a) + dy * Math.cos(a) }; });
      if (k === 1) D.text(ctx, '몸이 허공에 떠 있음', 76, 56, { size: 9, color: D.C.white, bg: D.C.off, align: 'center' });
    }
    if (s.t >= HIT - 4 && s.t < HIT + 6) { ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(30, 42, 8, 0, Math.PI * 2); ctx.fill(); }
    drawRagdoll(ctx, pts);
  },
};
