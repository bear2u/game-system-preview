import { wanderStep } from '../src/core/fun-b.js';
import * as D from '../src/engine/draw.js';

const G = 140;
const PEN = { x0: 214, x1: 300 };
const TUFTS = [24, 70, 120, 168, 196, 306];

function house(ctx, x, w, h, roof, wall) {
  ctx.fillStyle = wall; ctx.fillRect(x, G - h, w, h);
  ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(x - 6, G - h); ctx.lineTo(x + w / 2, G - h - 22); ctx.lineTo(x + w + 6, G - h); ctx.fill();
  ctx.fillStyle = '#6b4329'; ctx.fillRect(x + w / 2 - 6, G - 18, 12, 18);
  ctx.fillStyle = '#9fd3f5'; ctx.fillRect(x + 6, G - h + 8, 10, 9);
}

export default {
  id: 'fun-ambient',
  keys: [],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '배경이 멈춘 그림', params: { alive: false } },
    { label: 'ON', sub: '연기·새·닭·빨래·풀이 움직임', params: { alive: true } },
  ],
  init: () => ({
    f: 0, rand: D.rng(21),
    hens: [{ x: 230, vx: 0.6 }, { x: 280, vx: -0.6 }],
    birds: [{ x: -20, y: 34, v: 1.1 }, { x: -70, y: 46, v: 0.9 }],
    puffs: [],
  }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (!params.alive) return;
    for (const h of s.hens) wanderStep(h, s.rand, PEN);
    for (const b of s.birds) { b.x += b.v; if (b.x > 340) b.x = -30; }
    if (frame % 22 === 0) s.puffs.push({ x: 86, y: 66, t: 0 });
    for (const p of s.puffs) { p.t++; p.y -= 0.35; p.x += 0.2; }
    s.puffs = s.puffs.filter((p) => p.t < 80);
  },
  draw(ctx, s, { assets, params }) {
    const on = params.alive;
    const t = on ? s.f : 0;
    ctx.fillStyle = '#cfeeff'; ctx.fillRect(0, 0, 320, G);
    ctx.fillStyle = '#94d1a4'; ctx.fillRect(0, G, 320, 40);
    ctx.fillStyle = '#7fbf8e'; ctx.fillRect(0, G, 320, 3);
    // 집과 굴뚝
    house(ctx, 56, 52, 46, '#c0533a', '#f0dcb4');
    ctx.fillStyle = '#8a5a3b'; ctx.fillRect(82, 62, 9, 16);
    house(ctx, 132, 40, 36, '#3e63dd', '#efe3cc');
    // 연기
    ctx.fillStyle = '#9aa1ae';
    for (const p of s.puffs) { ctx.globalAlpha = Math.max(0, 0.7 - p.t / 110); ctx.beginPath(); ctx.arc(p.x, p.y, 4 + p.t * 0.07, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
    // 빨랫줄
    ctx.strokeStyle = D.C.ink; ctx.beginPath(); ctx.moveTo(10, 98); ctx.lineTo(50, 102); ctx.stroke();
    ctx.fillStyle = '#7b5a3a'; ctx.fillRect(9, 96, 2, G - 96); ctx.fillRect(49, 100, 2, G - 100);
    [['#e5484d', 16], ['#ffb224', 30]].forEach(([c, x], i) => {
      const sw = on ? Math.sin(t * 0.12 + i) * 3 : 0;
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, 100 + i); ctx.lineTo(x + 10, 101 + i); ctx.lineTo(x + 10 + sw, 116 + i); ctx.lineTo(x + sw, 115 + i); ctx.fill();
    });
    D.sprite(ctx, assets.npc, 60, G + 1, 34, { flip: true });
    // 닭장
    ctx.fillStyle = '#b89c6a';
    for (let x = PEN.x0 - 8; x <= PEN.x1 + 10; x += 12) ctx.fillRect(x, G - 14, 3, 16);
    ctx.fillRect(PEN.x0 - 8, G - 10, PEN.x1 - PEN.x0 + 20, 2);
    for (const h of s.hens) {
      const peck = on && Math.sin(t * 0.3 + h.x) > 0.7 ? 3 : 0;
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(h.x, G - 5, 7, 5, 0, 0, 7); ctx.fill();
      const dir = h.vx < 0 ? -1 : 1;
      ctx.beginPath(); ctx.arc(h.x + dir * 6, G - 11 + peck, 3.5, 0, 7); ctx.fill();
      ctx.fillStyle = D.C.off; ctx.fillRect(h.x + dir * 6 - 1, G - 16 + peck, 3, 3);
    }
    // 새
    ctx.strokeStyle = D.C.ink; ctx.lineWidth = 1.5;
    for (const b of s.birds) {
      const flap = on ? Math.sin(t * 0.4 + b.y) * 4 : 0;
      const bx = on ? b.x : 200 + b.y; // OFF: 하늘에 멈춘 새
      ctx.beginPath(); ctx.moveTo(bx - 6, b.y - flap); ctx.lineTo(bx, b.y); ctx.lineTo(bx + 6, b.y - flap); ctx.stroke();
    }
    ctx.lineWidth = 1;
    // 풀
    ctx.strokeStyle = '#3f8f3a'; ctx.lineWidth = 2;
    for (const x of TUFTS) for (let k = -1; k <= 1; k++) {
      const sw = on ? Math.sin(t * 0.08 + x * 0.1) * 3 : 0;
      ctx.beginPath(); ctx.moveTo(x + k * 3, G + 2); ctx.lineTo(x + k * 4 + sw, G - 8 + Math.abs(k) * 2); ctx.stroke();
    }
    ctx.lineWidth = 1;
    D.sprite(ctx, assets.hero, 182, G + 1, 36);
    const movers = on ? s.hens.length + s.birds.length + 2 /* 빨래 */ + TUFTS.length + (s.puffs.length ? 1 : 0) : 0;
    D.text(ctx, `움직이는 것 ${movers}개`, 312, 32, { size: 9, color: D.C.white, bg: movers ? D.C.on : D.C.off, align: 'right' });
    D.text(ctx, '세상과 상관없는 장식만 다름', 160, 166, { size: 9, color: D.C.ink, bg: 'rgba(255,255,255,0.75)', align: 'center' });
  },
};
