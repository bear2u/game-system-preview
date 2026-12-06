import { bfsPath, createSlicedQueue } from '../src/core/perf-c.js';
import * as D from '../src/engine/draw.js';
import { card, frameGraph, BUDGET, MUTED } from '../src/engine/perf-c-ui.js';

const CELL = 10, COLS = 21, ROWS = 13, OX = 4, OY = 24;
const WALLS = ['.....................', '.....................', '......#.......#......', '......#.......#......', '......#...#...#......', '......#...#...#......', '..........#..........', '......#...#...#......', '......#...#...#......', '......#.......#......', '......#.......#......', '.....................', '.....................'];
const GRID = { w: COLS, h: ROWS, wall: (x, y) => WALLS[y][x] === '#' };
const GOALS = [{ at: 20, x: 19, y: 2 }, { at: 120, x: 1, y: 11 }];
const BASE_MS = 4; // 길 찾기 말고 나머지 게임 비용
const MS_PER_NODE = 0.0045; // 탐색에서 꺼낸 칸 하나의 비용 (비용 모델)
const STEP = 4; // 한 칸 이동에 걸리는 프레임

function spawn() {
  const r = D.rng(7), list = [];
  while (list.length < 100) {
    const x = Math.floor(r() * 6), y = Math.floor(r() * ROWS);
    list.push({ x, y, px: x, py: y, path: null, i: 0, t: 0 });
  }
  return list;
}

export default {
  id: 'perf-time-slicing',
  keys: ['목표 지정'],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '길 찾기 100개를 한 프레임에', params: { perFrame: Infinity } },
    { label: 'ON', sub: '프레임마다 10개씩 나눠서', params: { perFrame: 10 } },
  ],
  speed: (f) => (GOALS.some((g) => f >= g.at - 2 && f < g.at + 14) ? 0.25 : 1),
  input: (f) => ({ '목표 지정': GOALS.some((g) => f >= g.at && f < g.at + 3) }),
  init: ({ params }) => ({
    q: createSlicedQueue(params.perFrame), units: spawn(), goal: null,
    hist: [], ms: BASE_MS, max: BASE_MS, done: 0, hold: 0, waiting: 0,
  }),
  update(s, inp, { frame }) {
    const g = GOALS.find((x) => x.at === frame);
    if (g) {
      s.goal = g;
      s.q.push(s.units.map((_, i) => i));
      s.units.forEach((u) => { u.waiting = true; });
    }
    // 앞 프레임이 길었으면 그만큼 화면이 멈춘다 (프레임 시간은 비용 모델)
    if (s.hold > 0) { s.hold--; s.hist.push(s.ms); if (s.hist.length > 90) s.hist.shift(); return; }
    let nodes = 0;
    const jobs = s.q.step();
    for (const i of jobs) {
      const u = s.units[i];
      const r = bfsPath(GRID, { x: u.x, y: u.y }, s.goal);
      nodes += r.expanded;
      u.path = r.path; u.i = 0; u.t = 0; u.waiting = false;
    }
    s.done = jobs.length;
    s.ms = BASE_MS + nodes * MS_PER_NODE;
    s.max = Math.max(s.max, s.ms);
    s.hold = Math.ceil(s.ms / BUDGET) - 1;
    s.waiting = s.units.filter((u) => u.waiting).length;
    s.hist.push(s.ms); if (s.hist.length > 90) s.hist.shift();
    for (const u of s.units) {
      u.px = u.x; u.py = u.y;
      if (!u.path || u.i >= u.path.length - 1) continue;
      u.t++;
      const n = u.path[u.i + 1], k = u.t / STEP;
      u.px = u.x + (n.x - u.x) * k; u.py = u.y + (n.y - u.y) * k;
      if (u.t >= STEP) { u.i++; u.x = n.x; u.y = n.y; u.t = 0; u.px = u.x; u.py = u.y; }
    }
  },
  trace: (s) => ({ ms: +s.ms.toFixed(1), done: s.done, wait: s.waiting, max: +s.max.toFixed(1) }),
  draw(ctx, s) {
    ctx.fillStyle = '#e9eef5'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#f7f9fc'; ctx.fillRect(OX, OY, COLS * CELL, ROWS * CELL);
    ctx.fillStyle = '#5b6374';
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (GRID.wall(x, y)) ctx.fillRect(OX + x * CELL, OY + y * CELL, CELL, CELL);
    if (s.goal) {
      const gx = OX + s.goal.x * CELL + 5, gy = OY + s.goal.y * CELL + 5;
      ctx.fillStyle = D.C.accent; ctx.beginPath(); ctx.arc(gx, gy, 6, 0, 7); ctx.fill();
      ctx.strokeStyle = D.C.ink; ctx.lineWidth = 1.5; ctx.stroke(); ctx.lineWidth = 1;
    }
    for (const u of s.units) {
      ctx.fillStyle = u.waiting ? '#a4abb8' : D.C.info;
      ctx.fillRect(OX + u.px * CELL + 3, OY + u.py * CELL + 3, 4, 4);
    }
    // 오른쪽: 프레임 시간
    const cx = 220, cw = 96;
    card(ctx, cx, 24, cw, 130);
    D.text(ctx, '프레임 시간', cx + 6, 33, { size: 9, color: MUTED });
    D.text(ctx, `${s.ms.toFixed(1)}ms`, cx + 6, 47, { size: 13, color: s.ms > BUDGET ? D.C.off : D.C.on, weight: 800 });
    frameGraph(ctx, { x: cx + 6, y: 58, w: cw - 12, h: 40, hist: s.hist, top: 120 });
    D.text(ctx, `이번 프레임 처리`, cx + 6, 110, { size: 9, color: MUTED });
    D.text(ctx, `길 찾기 ${s.done}개`, cx + 6, 122, { size: 10 });
    D.text(ctx, `대기 ${s.waiting}개`, cx + 6, 135, { size: 10, color: s.waiting ? D.C.info : MUTED });
    D.text(ctx, `최대 ${s.max.toFixed(0)}ms`, cx + 6, 148, { size: 10, color: s.max > BUDGET ? D.C.off : D.C.on });
    D.text(ctx, '유닛 100개가 노란 목표까지 길 찾기 (프레임 ms는 비용 모델)', 160, 168, { size: 9, color: D.C.ink, align: 'center' });
  },
};
