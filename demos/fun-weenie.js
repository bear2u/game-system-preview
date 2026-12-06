import { sightRange, steerToward } from '../src/core/fun-b.js';
import * as D from '../src/engine/draw.js';
import { tag } from '../src/engine/fun-b-ui.js';

const START = { x: 34, y: 150 };
const GOAL = { x: 262, y: 64 };
const SIGHT = { base: 40, perHeight: 4, speed: 1.3, turn: 0.45 };
const TREES = (() => { const r = D.rng(8); const out = []; while (out.length < 26) { const x = 14 + r() * 292, y = 40 + r() * 128; if (Math.hypot(x - GOAL.x, y - GOAL.y) > 34 && Math.hypot(x - START.x, y - START.y) > 26) out.push({ x, y, r: 6 + r() * 5 }); } return out; })();

export default {
  id: 'fun-weenie',
  keys: [],
  frames: 250,
  variants: [
    { label: 'OFF', sub: '목적지가 낮은 집', params: { h: 4 } },
    { label: 'ON', sub: '목적지에 높은 탑(멀리서 보임)', params: { h: 60 } },
  ],
  init: () => ({ a: { ...START, heading: -0.9 }, trail: [], rand: D.rng(4), arrived: null, sees: false, dist: 0, f: 0, popups: [] }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (s.arrived !== null) return;
    const goal = { ...GOAL, h: params.h };
    const n = steerToward(s.a, goal, s.rand, SIGHT);
    if (n.x < 12 || n.x > 308) n.heading = Math.PI - n.heading;
    if (n.y < 30 || n.y > 170) n.heading = -n.heading;
    n.x = Math.max(12, Math.min(308, n.x)); n.y = Math.max(30, Math.min(170, n.y));
    if (n.sees && !s.sees) D.popup(s, '저기다!', n.x, n.y - 26, D.C.on, 40);
    s.sees = n.sees;
    s.dist += SIGHT.speed;
    s.a = n;
    if (frame % 3 === 0) s.trail.push({ x: n.x, y: n.y });
    if (Math.hypot(n.x - GOAL.x, n.y - GOAL.y) < 12) s.arrived = frame;
  },
  trace: (s) => ({ x: Math.round(s.a.x), y: Math.round(s.a.y), sees: s.sees, arr: s.arrived }),
  draw(ctx, s, { assets, params }) {
    ctx.fillStyle = '#a8dcb6'; ctx.fillRect(0, 0, 320, 180);
    // 목적지가 보이는 범위
    const R = sightRange(params.h, SIGHT);
    ctx.fillStyle = 'rgba(255,178,36,0.14)'; ctx.beginPath(); ctx.arc(GOAL.x, GOAL.y, R, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(183,121,31,0.8)'; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.arc(GOAL.x, GOAL.y, R, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    for (const t of TREES) { ctx.fillStyle = '#4f9a5c'; ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, 7); ctx.fill(); ctx.fillStyle = '#6cc04a'; ctx.beginPath(); ctx.arc(t.x - 2, t.y - 2, t.r * 0.55, 0, 7); ctx.fill(); }
    // 목적지
    if (params.h > 20) D.sprite(ctx, assets.tower, GOAL.x, GOAL.y + 14, 56);
    else {
      ctx.fillStyle = '#f0dcb4'; ctx.fillRect(GOAL.x - 9, GOAL.y - 6, 18, 14);
      ctx.fillStyle = '#c0533a'; ctx.beginPath(); ctx.moveTo(GOAL.x - 12, GOAL.y - 6); ctx.lineTo(GOAL.x, GOAL.y - 16); ctx.lineTo(GOAL.x + 12, GOAL.y - 6); ctx.fill();
    }
    D.text(ctx, '목적지', GOAL.x, GOAL.y + 22, { size: 8, color: D.C.white, bg: D.C.ink, align: 'center' });
    D.text(ctx, `보이는 거리 ${R}px (점선)`, GOAL.x - 8, GOAL.y + 36, { size: 8, color: '#8a5a1b', bg: 'rgba(255,255,255,0.8)', align: 'center' });
    D.trail(ctx, s.trail, s.sees ? D.C.on : 'rgba(229,72,77,0.7)');
    D.sprite(ctx, assets.hero, s.a.x, s.a.y + 8, 20);
    D.text(ctx, '출발', START.x, START.y + 16, { size: 8, color: D.C.white, bg: D.C.ink, align: 'center' });
    const msg = s.arrived !== null ? `도착 ${(s.arrived / 60).toFixed(1)}초 · 이동 ${Math.round(s.dist)}px` : `${s.sees ? '목적지로 가는 중' : '헤매는 중'} · 이동 ${Math.round(s.dist)}px`;
    D.text(ctx, msg, 8, 32, { size: 9, color: D.C.white, bg: s.arrived !== null ? D.C.on : s.sees ? D.C.info : D.C.off });
    tag(ctx, 320, '가상 플레이어 (시뮬레이션)', 172);
    D.drawPopups(ctx, s);
  },
};
