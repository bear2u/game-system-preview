import * as D from '../src/engine/draw.js';
import { hlodDrawList, convexHull } from '../src/core/perf-b.js';
import { card, mapGround, cameraIcon, tag, MUTED } from '../src/engine/perf-b-ui.js';

// 위에서 본 마을 4곳(집 6채씩). 마을 중심이 카메라에서 SWITCH px 이상 멀면 HLOD 덩어리 하나로 그린다.
const SWITCH = 62;
const HW = 14, HH = 11;
const CENTERS = [{ x: 62, y: 72 }, { x: 160, y: 120 }, { x: 262, y: 80 }, { x: 160, y: 52 }];
const OFFS = [[-18, -12], [2, -14], [18, -6], [-16, 8], [4, 6], [16, 14]];
const clusters = CENTERS.map((c, ci) => {
  const r = D.rng(30 + ci);
  const members = OFFS.map(([ox, oy]) => ({ x: c.x + ox + Math.round(r() * 4 - 2), y: c.y + oy + Math.round(r() * 4 - 2) }));
  const corners = members.flatMap((m) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => ({ x: m.x + (sx * HW) / 2, y: m.y + (sy * HH) / 2 })));
  return { ...c, members, hull: convexHull(corners) };
});
const HOUSES = clusters.reduce((a, c) => a + c.members.length, 0);

// 집 한 채 = 드로우 콜 1번(가정): 벽, 지붕 두 쪽, 굴뚝
function house(ctx, m) {
  const x = m.x - HW / 2, y = m.y - HH / 2;
  ctx.fillStyle = '#6b4329'; ctx.fillRect(x - 1, y - 1, HW + 2, HH + 2);
  ctx.fillStyle = '#d4674a'; ctx.fillRect(x, y, HW, HH / 2);
  ctx.fillStyle = '#b04e37'; ctx.fillRect(x, y + HH / 2, HW, HH / 2);
  ctx.fillStyle = '#4a5163'; ctx.fillRect(x + HW - 4, y + 1, 3, 3);
}

function proxy(ctx, c) {
  ctx.fillStyle = '#c0704a'; ctx.strokeStyle = '#6b4329'; ctx.lineWidth = 2;
  ctx.beginPath(); c.hull.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath();
  ctx.fill(); ctx.stroke(); ctx.lineWidth = 1;
}

function compute(s, params) {
  s.list = hlodDrawList(clusters, { x: s.x, y: s.y }, params.hlod ? SWITCH : Infinity);
}

export default {
  id: 'perf-hlod',
  keys: ['left', 'right', 'up', 'down'],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '먼 마을도 집 6채를 하나하나', params: { hlod: false } },
    { label: 'ON', sub: `중심이 ${SWITCH}px 넘게 멀면 덩어리 1개`, params: { hlod: true } },
  ],
  input: (f) => ({ right: (f >= 8 && f < 68) || (f >= 98 && f < 162), up: f >= 68 && f < 98, down: f >= 162 && f < 212 }),
  init({ params }) {
    const s = { x: 30, y: 100, dir: 0 };
    compute(s, params);
    return s;
  },
  update(s, inp, { params }) {
    const dx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), dy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
    if (dx || dy) { s.x += dx * 1.5; s.y += dy * 1.5; s.dir = Math.atan2(dy, dx); }
    compute(s, params);
  },
  trace: (s) => ({ cam: [Math.round(s.x), Math.round(s.y)], calls: s.list.length, proxies: s.list.filter((d) => d.kind === 'proxy').length }),
  draw(ctx, s, { params }) {
    mapGround(ctx);
    // 풀림 거리(마을마다 고정된 점선 원)
    if (params.hlod) {
      ctx.strokeStyle = 'rgba(27,31,39,0.28)'; ctx.setLineDash([3, 3]);
      for (const c of clusters) { ctx.beginPath(); ctx.arc(c.x, c.y, SWITCH, 0, 7); ctx.stroke(); }
      ctx.setLineDash([]);
    }
    // 그리기 목록을 실제로 그리며 콜 수를 센다
    let calls = 0;
    for (const d of s.list) {
      const c = clusters[d.cluster];
      if (d.kind === 'proxy') proxy(ctx, c); else house(ctx, c.members[d.member]);
      calls++;
    }
    cameraIcon(ctx, s.x, s.y, s.dir);
    const merged = s.list.filter((d) => d.kind === 'proxy').length;
    card(ctx, 6, 148, 168, 28);
    D.text(ctx, '드로우 콜', 12, 156, { size: 8, color: MUTED });
    D.text(ctx, `${calls}번`, 12, 168, { size: 13, weight: 900, color: params.hlod ? D.C.on : D.C.off });
    D.text(ctx, `집 ${HOUSES}채 · 덩어리로 그린 마을 ${merged}/4`, 54, 168, { size: 8 });
    tag(ctx, '콜 비용은 가정 (시뮬레이션)', 320, 172);
  },
};
