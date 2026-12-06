import { exploreRoute, routeLength, deadEnds } from '../src/core/ui-b.js';
import * as D from '../src/engine/draw.js';
import { stat, simTag, arrow } from '../src/engine/ui-b-draw.js';

// 위에서 내려다본 산울타리 길. 갈림길 A, C, G 중 맞는 길은 오른쪽 → 오른쪽 → 위.
const MAP = {
  S: { x: 24, y: 152, to: ['A'] },
  A: { x: 90, y: 152, to: ['S', 'B', 'C'] },
  B: { x: 90, y: 96, to: ['A', 'D', 'E'] },
  D: { x: 32, y: 96, to: ['B'] },
  E: { x: 90, y: 42, to: ['B'] },
  C: { x: 170, y: 152, to: ['A', 'F', 'G'] },
  F: { x: 170, y: 92, to: ['C'] },
  G: { x: 250, y: 152, to: ['C', 'I', 'T'] },
  I: { x: 302, y: 152, to: ['G'] },
  T: { x: 250, y: 56, to: ['G'] },
};
const SIGNS = { A: 'C', C: 'G', G: 'T' };
const SPEED = 3.2;
const EDGES = Object.entries(MAP).flatMap(([a, n]) => n.to.filter((b) => a < b).map((b) => [a, b]));

// 경로 위 거리 d 지점의 좌표와 지금까지 지난 노드 수
function along(walk, d) {
  for (let i = 1; i < walk.length; i++) {
    const a = MAP[walk[i - 1]], b = MAP[walk[i]];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (d <= len) return { x: a.x + ((b.x - a.x) * d) / len, y: a.y + ((b.y - a.y) * d) / len, i };
    d -= len;
  }
  const last = MAP[walk.at(-1)];
  return { x: last.x, y: last.y, i: walk.length };
}

export default {
  id: 'ui-wayfinding',
  keys: [],
  frames: 290,
  variants: [
    { label: 'OFF', sub: '갈림길이 다 똑같이 생김', params: { signs: false } },
    { label: 'ON', sub: '갈림길마다 표지판', params: { signs: true } },
  ],
  init: ({ params }) => {
    const walk = exploreRoute(MAP, 'S', 'T', params.signs ? SIGNS : {});
    return { walk, total: routeLength(MAP, walk), d: 0, pos: { ...MAP.S, i: 1 }, dead: 0, arrived: null, trail: [] };
  },
  update(s, inp, { frame }) {
    if (s.arrived !== null) return;
    s.d = Math.min(s.total, s.d + SPEED);
    s.pos = along(s.walk, s.d);
    s.dead = deadEnds(MAP, s.walk.slice(0, s.pos.i), 'T');
    if (frame % 3 === 0) s.trail.push({ x: s.pos.x, y: s.pos.y });
    if (s.d >= s.total) s.arrived = frame;
  },
  trace: (s) => ({ d: Math.round(s.d), dead: s.dead, arrived: s.arrived }),
  draw(ctx, s, { assets, params }) {
    ctx.fillStyle = '#3f7d3a'; ctx.fillRect(0, 0, 320, 180);
    // 길 (두꺼운 밝은 선)
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#d9c89a'; ctx.lineWidth = 20;
    ctx.beginPath();
    for (const [a, b] of EDGES) { ctx.moveTo(MAP[a].x, MAP[a].y); ctx.lineTo(MAP[b].x, MAP[b].y); }
    ctx.stroke();
    ctx.lineWidth = 1; ctx.lineCap = 'butt';
    D.trail(ctx, s.trail, 'rgba(229,72,77,0.7)');
    D.sprite(ctx, assets.gem, MAP.T.x, MAP.T.y + 8, 18);
    if (params.signs) for (const [at, to] of Object.entries(SIGNS)) sign(ctx, MAP[at], MAP[to]);
    D.sprite(ctx, assets.hero, s.pos.x, s.pos.y + 8, 22);
    simTag(ctx, 320, '가상의 플레이어 · 시뮬레이션');
    stat(ctx, `걸은 거리 ${Math.round(s.d)}px · 막다른 길 ${s.dead}번`, 312, 30, s.dead === 0, 'right', 9);
    if (s.arrived !== null) stat(ctx, `도착 ${(s.arrived / 60).toFixed(1)}초`, 8, 30, true, 'left', 9);
    else D.text(ctx, '찾는 중…', 8, 30, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)' });
  },
};

// 갈림길 옆 표지판: 맞는 길 쪽을 가리킨다
function sign(ctx, at, to) {
  const ang = Math.atan2(to.y - at.y, to.x - at.x);
  const x = at.x + 14, y = at.y - 18;
  ctx.fillStyle = '#6b4329'; ctx.fillRect(x - 1, y, 3, 14);
  ctx.fillStyle = '#ffffff'; D.roundRect(ctx, x - 11, y - 11, 22, 16, 3); ctx.fill();
  ctx.strokeStyle = D.C.ink; ctx.stroke();
  arrow(ctx, x, y - 3, ang, 7, D.C.on);
}
