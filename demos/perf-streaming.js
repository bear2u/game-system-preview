import * as D from '../src/engine/draw.js';
import { streamStep } from '../src/core/perf-b.js';
import { MUTED } from '../src/engine/perf-b-ui.js';

// 위에서 본 맵 전체(16×7칸). 칸을 불러오면 그 칸의 물체를 실제로 만들어 메모리(Map)에 넣고, 내보내면 지운다.
const COLS = 16, ROWS = 7, CELL = 18, X0 = 16, Y0 = 28;
const CFG = { cols: COLS, rows: ROWS, loadR: 2.2, unloadR: 3.2, budget: 1 };
const SPEED = 2;

// 칸 하나의 내용물(나무·바위)을 만든다
function buildCell(i) {
  const r = D.rng(1000 + i);
  const n = 2 + Math.floor(r() * 3);
  return Array.from({ length: n }, () => ({ x: 3 + r() * (CELL - 6), y: 3 + r() * (CELL - 6), rock: r() < 0.3 }));
}

const cellOf = (s) => ({ x: Math.floor((s.px - X0) / CELL), y: Math.floor((s.py - Y0) / CELL) });

function stream(s, frame, params) {
  if (!params.stream) return;
  const { load, unload } = streamStep(new Set(s.mem.keys()), cellOf(s), CFG);
  for (const i of unload) { s.mem.delete(i); s.unloads++; }
  for (const i of load) { s.mem.set(i, buildCell(i)); s.born.set(i, frame); s.loads++; }
}

export default {
  id: 'perf-streaming',
  keys: ['left', 'right', 'down'],
  frames: 236,
  variants: [
    { label: 'OFF', sub: '시작할 때 맵 112칸을 전부 불러옴', params: { stream: false } },
    { label: 'ON', sub: '주변 2칸만 불러오고 3칸 밖은 내보냄', params: { stream: true } },
  ],
  input: (f) => ({ right: f >= 6 && f < 110, down: f >= 110 && f < 146, left: f >= 146 && f < 232 }),
  init({ params }) {
    const s = { px: X0 + CELL * 1.5, py: Y0 + CELL * 1.5, mem: new Map(), born: new Map(), loads: 0, unloads: 0, f: 0 };
    if (!params.stream) for (let i = 0; i < COLS * ROWS; i++) s.mem.set(i, buildCell(i));
    else for (let k = 0; k < 40; k++) stream(s, -99, params); // 시작 지점 주변은 첫 화면 전에 채운다
    s.loads = 0;
    return s;
  },
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (inp.right) s.px += SPEED;
    if (inp.left) s.px -= SPEED;
    if (inp.down) s.py += SPEED;
    stream(s, frame, params);
  },
  trace: (s) => ({ cell: cellOf(s), mem: s.mem.size, objs: [...s.mem.values()].reduce((a, c) => a + c.length, 0), loads: s.loads, unloads: s.unloads }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#e6e9ef'; ctx.fillRect(0, 0, 320, 180);
    let objs = 0;
    for (let i = 0; i < COLS * ROWS; i++) {
      const x = X0 + (i % COLS) * CELL, y = Y0 + Math.floor(i / COLS) * CELL;
      const cell = s.mem.get(i);
      if (!cell) { ctx.fillStyle = '#3b4252'; ctx.fillRect(x, y, CELL - 1, CELL - 1); continue; }
      ctx.fillStyle = '#cfe8c4'; ctx.fillRect(x, y, CELL - 1, CELL - 1);
      for (const o of cell) { ctx.fillStyle = o.rock ? '#8b93a7' : '#3f9a4a'; ctx.fillRect(x + o.x - 2, y + o.y - 2, 4, 4); }
      objs += cell.length;
      const age = s.f - (s.born.get(i) ?? -99);
      if (age >= 0 && age < 14) { ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, CELL - 3, CELL - 3); ctx.lineWidth = 1; }
    }
    // 플레이어
    ctx.fillStyle = D.C.off; ctx.strokeStyle = D.C.white; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(s.px, s.py, 5, 0, 7); ctx.fill(); ctx.stroke(); ctx.lineWidth = 1;
    // 아래 측정값
    const total = COLS * ROWS;
    const y = Y0 + ROWS * CELL + 4;
    D.text(ctx, `메모리에 올라온 칸 ${s.mem.size}/${total} · 물체 ${objs}개`, X0, y + 8, { size: 9, weight: 800, color: params.stream ? D.C.on : D.C.off });
    D.bar(ctx, 214, y + 4, 88, 7, s.mem.size / total, params.stream ? D.C.on : D.C.off);
    if (params.stream) D.text(ctx, `불러옴 ${s.loads} · 내보냄 ${s.unloads}`, 314, 22, { size: 8, color: MUTED, align: 'right' });
  },
};
