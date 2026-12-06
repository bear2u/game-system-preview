import * as D from '../src/engine/draw.js';
import { CELL, roomImage, blit, tag, sunArrow, roomSolution } from '../src/engine/light-a-grid.js';

// 칸막이 뒤 방(해가 직접 닿지 않는 곳)
const BACK = { x0: 51, x1: 77, y0: 5, y1: 39 };
const STEP = 50;
const bouncesAt = (f, multi) => (multi ? Math.min(4, 1 + Math.floor(f / STEP)) : 1);

function backAverage(k) {
  const { room, gi } = roomSolution();
  let s = 0, n = 0;
  for (let y = BACK.y0; y < BACK.y1; y++) for (let x = BACK.x0; x < BACK.x1; x++) {
    const i = room.idx(x, y);
    if (room.solid[i]) continue;
    s += (gi.steps[k][i * 3] + gi.steps[k][i * 3 + 1] + gi.steps[k][i * 3 + 2]) / 3; n++;
  }
  return (s / n) * 100;
}

export default {
  id: 'light-multibounce',
  keys: [],
  frames: 210,
  variants: [
    { label: 'OFF', sub: '한 번만 튕김', params: { multi: false } },
    { label: 'ON', sub: '다중 바운스: 1 → 2 → 3 → 4번', params: { multi: true } },
  ],
  init: ({ params }) => { roomSolution(); return { k: bouncesAt(0, params.multi), avg: backAverage(1) }; },
  update(s, inp, { frame, params }) {
    const k = bouncesAt(frame, params.multi);
    if (k !== s.k) {
      const before = s.avg;
      s.k = k; s.avg = backAverage(k);
      D.popup(s, `+${(s.avg - before).toFixed(2)}`, 250, 92, D.C.on, 46);
    }
  },
  trace: (s) => ({ k: s.k, avg: s.avg.toFixed(3) }),
  draw(ctx, s) {
    const { room, gi } = roomSolution();
    blit(ctx, roomImage(`gi${s.k}`, room, gi.steps[s.k]));
    sunArrow(ctx, room);
    // 칸막이 뒤 방 표시
    ctx.strokeStyle = D.C.accent; ctx.setLineDash([4, 3]); ctx.lineWidth = 2;
    ctx.strokeRect(BACK.x0 * CELL + 1, BACK.y0 * CELL + 1, (BACK.x1 - BACK.x0) * CELL - 2, (BACK.y1 - BACK.y0) * CELL - 2);
    ctx.setLineDash([]); ctx.lineWidth = 1;
    D.text(ctx, '칸막이 뒤 방', 256, 30, { size: 9, color: D.C.ink, bg: D.C.accent, align: 'center' });
    // 튕김 횟수 점
    for (let k = 1; k <= 4; k++) {
      ctx.fillStyle = k <= s.k ? D.C.accent : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(14 + (k - 1) * 12, 153, 4, 0, 7); ctx.fill();
    }
    D.text(ctx, `튕김 ${s.k}번(계산 ×${s.k}) · 칸막이 뒤 평균 밝기 ${s.avg.toFixed(2)}`, 8, 168, { size: 10, color: D.C.white, bg: s.k > 1 ? D.C.on : D.C.ink });
    tag(ctx, '햇빛=100 · 2D 격자 시뮬레이션', 168, 320);
    D.drawPopups(ctx, s);
  },
};
