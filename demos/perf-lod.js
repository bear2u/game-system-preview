import * as D from '../src/engine/draw.js';
import { selectLod, selectLodSticky } from '../src/core/perf-b.js';
import { card, mapGround, cameraIcon, MUTED } from '../src/engine/perf-b-ui.js';

// 위에서 본 숲. 카메라(화살표 입력으로 이동)와 나무 사이 거리로 디테일 단계를 고른다.
const T = [55, 105];
const MARGIN = 8;
const VERTS = [24, 8, 4];
const LOD_COLOR = ['#1e6b3a', D.C.accent, D.C.info];
const SPEED = 1.7;
const rand = D.rng(7);
const trees = [];
while (trees.length < 22) {
  const t = { x: 20 + rand() * 280, y: 36 + rand() * 120 };
  if (t.x > 196 && t.y < 84) continue; // 오른쪽 위 숫자 카드 자리는 비운다
  if (trees.every((o) => Math.hypot(o.x - t.x, o.y - t.y) > 26)) trees.push(t);
}

// 가장자리를 흐리게 하지 않는 원판 (가로줄로 채운다)
function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  for (let dy = -r; dy <= r; dy += 2) {
    const w = Math.round(Math.sqrt(r * r - dy * dy));
    ctx.fillRect(x - w, y + dy, w * 2, 2);
  }
}

// 나무 왕관을 꼭짓점 n개 다각형으로 그리고, 실제로 찍은 꼭짓점 수를 돌려준다
function crown(ctx, x, y, lod) {
  const n = VERTS[lod];
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const r = lod === 0 ? 10 + (i % 2 ? -2.5 : 0) : 9.5;
    i ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = '#5fbf5a'; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = LOD_COLOR[lod]; ctx.stroke(); ctx.lineWidth = 1;
  return n;
}

function pick(s, params) {
  s.lods = trees.map((t, i) => {
    if (!params.lod) return 0;
    const d = Math.hypot(t.x - s.cx, t.y - s.cy);
    return s.lods ? selectLodSticky(s.lods[i], d, T, MARGIN) : selectLod(d, T);
  });
}

export default {
  id: 'perf-lod',
  keys: ['left', 'right', 'up', 'down'],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '모든 나무를 24점 원본으로', params: { lod: false } },
    { label: 'ON', sub: `거리 ${T[0]}/${T[1]}px에서 24→8→4점`, params: { lod: true } },
  ],
  input: (f) => ({ right: f >= 6 && f < 96, down: f >= 96 && f < 120, left: f >= 120 && f < 196 }),
  init({ params }) {
    const s = { cx: 50, cy: 70, dir: 0, drawn: 0 };
    pick(s, params);
    return s;
  },
  update(s, inp, { params }) {
    const dx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), dy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
    if (dx || dy) { s.cx += dx * SPEED; s.cy += dy * SPEED; s.dir = Math.atan2(dy, dx); }
    pick(s, params);
  },
  trace: (s) => ({ cam: [Math.round(s.cx), Math.round(s.cy)], n: [0, 1, 2].map((l) => s.lods.filter((v) => v === l).length) }),
  draw(ctx, s, { params }) {
    mapGround(ctx);
    if (params.lod) {
      // 거리 구역을 단색 원판으로 (선보다 GIF가 가볍다)
      const x = Math.round(s.cx), y = Math.round(s.cy);
      disc(ctx, x, y, T[1], '#dde6ef');
      disc(ctx, x, y, T[0], '#f6efd9');
    }
    // 실제로 그린 꼭짓점 수를 그리면서 센다
    let verts = 0;
    const per = [0, 0, 0];
    trees.forEach((t, i) => {
      const l = s.lods[i];
      verts += crown(ctx, t.x, t.y, l);
      per[l]++;
    });
    cameraIcon(ctx, s.cx, s.cy, s.dir);
    D.text(ctx, '카메라', s.cx, s.cy + 14, { size: 8, align: 'center', color: D.C.white, bg: 'rgba(27,31,39,0.7)' });
    // 숫자 카드
    card(ctx, 206, 26, 108, 54);
    D.text(ctx, '그린 꼭짓점', 212, 35, { size: 8, color: MUTED });
    D.text(ctx, `${verts}개`, 212, 50, { size: 14, weight: 900, color: params.lod ? D.C.on : D.C.off });
    D.text(ctx, `/ 원본 ${trees.length * VERTS[0]}`, 262, 51, { size: 8, color: MUTED });
    per.forEach((n, l) => D.text(ctx, `${VERTS[l]}점×${n}`, 210 + [0, 38, 70][l], 70, { size: 8, color: LOD_COLOR[l], weight: 900 }));
  },
};
