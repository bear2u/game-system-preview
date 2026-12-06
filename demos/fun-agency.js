import { enumerateRoutes, pickRoute } from '../src/core/fun-b.js';
import * as D from '../src/engine/draw.js';
import { tag, flag } from '../src/engine/fun-b-ui.js';

const G = 150;
const WALL = { x: 150, y: 96, w: 22, h: G - 96 };
const LEVER_X = 80;
const DOOR = [{ from: 'start', to: 'gate', via: '레버' }, { from: 'gate', to: 'goal', via: '문' }];
const OPEN = [...DOOR, { from: 'start', to: 'goal', via: '상자' }, { from: 'start', to: 'goal', via: '굴' }];
// 길마다 걷는 점들 (발 위치). wait는 그 점에서 머무는 프레임
const PATHS = {
  레버: [{ x: 18, y: G }, { x: LEVER_X, y: G, wait: 16 }, { x: 300, y: G }],
  상자: [{ x: 18, y: G }, { x: 120, y: G }, { x: 134, y: 124 }, { x: 148, y: 98 }, { x: 166, y: 96 }, { x: 186, y: 112 }, { x: 196, y: G }, { x: 300, y: G }],
  굴: [{ x: 18, y: G }, { x: 104, y: G }, { x: 112, y: 174 }, { x: 196, y: 174 }, { x: 206, y: G }, { x: 300, y: G }],
};
const PLAYERS = [
  { name: 'A', taste: '상자', color: D.C.off, delay: 0 },
  { name: 'B', taste: '굴', color: D.C.info, delay: 26 },
  { name: 'C', taste: '레버', color: '#b7791f', delay: 52 },
];
const SPEED = 2;

function walker(path) { return { pts: path, i: 1, x: path[0].x, y: path[0].y, wait: 0, done: false }; }
function stepWalker(w) {
  if (w.done) return;
  if (w.wait > 0) { w.wait--; return; }
  const t = w.pts[w.i];
  const dx = t.x - w.x, dy = t.y - w.y, d = Math.hypot(dx, dy);
  if (d <= SPEED) {
    w.x = t.x; w.y = t.y; w.wait = t.wait || 0; w.i++;
    if (w.i >= w.pts.length) w.done = true;
  } else { w.x += (dx / d) * SPEED; w.y += (dy / d) * SPEED; }
}

export default {
  id: 'fun-agency',
  keys: [],
  frames: 250,
  variants: [
    { label: 'OFF', sub: '문 하나: 정해진 길뿐', params: { edges: DOOR } },
    { label: 'ON', sub: '상자·굴·문: 길을 고름', params: { edges: OPEN } },
  ],
  init: ({ params }) => {
    const routes = enumerateRoutes(params.edges, 'start', 'goal');
    const ps = PLAYERS.map((p) => {
      const route = pickRoute(routes, p.taste);
      const key = route.includes('상자') ? '상자' : route.includes('굴') ? '굴' : '레버';
      return { ...p, route: route.join('→'), w: walker(PATHS[key]), trail: [] };
    });
    return { routes, ps, door: false, f: 0, popups: [] };
  },
  update(s, inp, { frame }) {
    s.f = frame;
    for (const p of s.ps) {
      if (frame < p.delay) continue;
      stepWalker(p.w);
      if (Math.abs(p.w.x - LEVER_X) < 1 && p.w.wait === 15) { s.door = true; D.popup(s, '레버', LEVER_X, G - 44, p.color, 30); }
      if (frame % 4 === 0 && !p.w.done) p.trail.push({ x: p.w.x, y: p.w.y - 4 });
    }
  },
  trace: (s) => s.ps.map((p) => `${p.name}:${p.route}:${Math.round(p.w.x)}`).join(' '),
  draw(ctx, s, { assets, params }) {
    ctx.fillStyle = '#cfeeff'; ctx.fillRect(0, 0, 320, 180);
    D.solids(ctx, [{ x: 0, y: G, w: 320, h: 30 }]);
    const open = params.edges === OPEN;
    if (open) {
      ctx.fillStyle = '#2b2118'; ctx.fillRect(98, 160, 114, 20); ctx.fillRect(98, G, 16, 14); ctx.fillRect(196, G, 16, 14);
      D.sprite(ctx, assets.crate, 134, G + 1, 26);
    }
    // 벽과 문
    ctx.fillStyle = '#7b8494'; ctx.fillRect(WALL.x, WALL.y, WALL.w, WALL.h);
    ctx.fillStyle = '#5f6776'; for (let y = WALL.y + 8; y < G; y += 12) ctx.fillRect(WALL.x, y, WALL.w, 2);
    ctx.fillStyle = s.door ? '#1b1f27' : '#8a5a3b'; ctx.fillRect(WALL.x + 3, G - 32, WALL.w - 6, 32);
    // 레버
    ctx.fillStyle = '#5f6776'; ctx.fillRect(LEVER_X - 4, G - 6, 8, 6);
    ctx.strokeStyle = D.C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(LEVER_X, G - 4); ctx.lineTo(LEVER_X + (s.door ? 8 : -8), G - 18); ctx.stroke(); ctx.lineWidth = 1;
    flag(ctx, 304, G, 30, D.C.on);
    for (const p of s.ps) D.trail(ctx, p.trail, p.color);
    for (const p of s.ps) {
      if (s.f < p.delay || p.w.done) continue;
      const crawl = p.w.y > G + 4;
      D.sprite(ctx, assets.hero, p.w.x, p.w.y + 1, crawl ? 16 : 26);
      D.text(ctx, p.name, p.w.x, p.w.y - (crawl ? 22 : 32), { size: 9, color: D.C.white, bg: p.color, align: 'center' });
    }
    D.text(ctx, `갈 수 있는 길 ${s.routes.length}가지`, 8, 32, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)' });
    const doneAll = s.ps.every((p) => p.w.done);
    if (doneAll) {
      const n = new Set(s.ps.map((p) => p.route)).size;
      D.text(ctx, n === 1 ? '3명 모두 같은 길 (해법 1가지)' : `3명이 서로 다른 길 (해법 ${n}가지)`, 160, 64, { size: 11, color: D.C.white, bg: n === 1 ? D.C.off : D.C.on, align: 'center', pad: 4 });
    }
    tag(ctx, 320, '가상 플레이어 3명 (시뮬레이션)', 32);
    D.drawPopups(ctx, s);
  },
};
