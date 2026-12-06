import * as D from '../src/engine/draw.js';
import { occupancy, createWarpSim } from '../src/core/perf-b.js';
import { card, MUTED } from '../src/engine/perf-b-ui.js';

// GPU 계산 묶음(SM) 하나: 레지스터 256칸, 워프 최대 8개, 계산기(ALU) 1개.
// 워프마다 계산 4사이클 → 메모리 기다림 16사이클을 되풀이한다. 1프레임 = 1사이클.
const SM = { regFile: 256, maxWarps: 8 };
const COMPUTE = 4, WAIT = 16, CYCLES = 200;
const WARP_COLOR = ['#3e63dd', '#30a46c', '#e5484d', '#ffb224', '#8e4ec6', '#12a594', '#d6409f', '#6b7385'];
const TX = 34, TY = 92, RH = 7;

export default {
  id: 'perf-occupancy',
  keys: [],
  frames: CYCLES,
  variants: [
    { label: '개념', color: D.C.off, sub: '워프당 레지스터 128개 → 동시 2개', params: { regs: 128 } },
    { label: '개념', color: D.C.on, sub: '변수를 줄여 32개 → 동시 8개', params: { regs: 32 } },
  ],
  init({ params }) {
    const warps = occupancy(params.regs, SM);
    return { warps, sim: createWarpSim({ warps, compute: COMPUTE, wait: WAIT }), hist: [], busy: 0, n: 0 };
  },
  update(s) {
    const r = s.sim.step();
    s.hist.push(r);
    s.n++;
    if (r.alu >= 0) s.busy++;
  },
  trace: (s) => ({ warps: s.warps, util: s.n ? Math.round((100 * s.busy) / s.n) : 0, done: s.sim.done }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#eef1f5'; ctx.fillRect(0, 0, 320, 180);
    // 레지스터 파일 256칸 (32×8)
    card(ctx, 6, 26, 172, 58);
    D.text(ctx, `레지스터 ${SM.regFile}칸`, 12, 34, { size: 8, color: MUTED });
    for (let i = 0; i < SM.regFile; i++) {
      const w = Math.floor(i / params.regs);
      ctx.fillStyle = w < s.warps ? WARP_COLOR[w] : '#d6dbe4';
      ctx.fillRect(12 + (i % 32) * 5, 40 + Math.floor(i / 32) * 5, 4, 4);
    }
    // 숫자 카드
    const util = s.n ? Math.round((100 * s.busy) / s.n) : 0;
    const col = params.regs > 64 ? D.C.off : D.C.on;
    card(ctx, 184, 26, 130, 58);
    D.text(ctx, `동시에 올린 워프 ${s.warps}/${SM.maxWarps}`, 190, 35, { size: 8, weight: 800 });
    D.text(ctx, 'ALU 사용률', 190, 50, { size: 8, color: MUTED });
    D.text(ctx, `${util}%`, 244, 51, { size: 14, weight: 900, color: col });
    D.text(ctx, `끝낸 계산 묶음 ${s.sim.done}개`, 190, 72, { size: 8, weight: 800, color: col });
    // 워프별 시간줄
    card(ctx, 6, 88, 308, 88);
    for (let w = 0; w < SM.maxWarps; w++) {
      const y = TY + 2 + w * (RH + 1);
      D.text(ctx, w < s.warps ? `W${w + 1}` : '자리 없음', TX - 4, y + 3, { size: 6, align: 'right', color: w < s.warps ? WARP_COLOR[w] : '#b7bcc6' });
      if (w >= s.warps) { ctx.fillStyle = '#e4e7ec'; ctx.fillRect(TX, y, CYCLES, RH); }
    }
    s.hist.forEach((r, c) => {
      r.states.forEach((st, w) => {
        ctx.fillStyle = st === 'run' ? WARP_COLOR[w] : st === 'wait' ? '#cfd5df' : '#f3dc93';
        ctx.fillRect(TX + c, TY + 2 + w * (RH + 1), 1, RH);
      });
      ctx.fillStyle = r.alu >= 0 ? D.C.on : D.C.off;
      ctx.fillRect(TX + c, TY + 70, 1, 6);
    });
    D.text(ctx, 'ALU', TX - 4, TY + 73, { size: 6, align: 'right', color: D.C.ink });
    // 범례
    const lx = TX + CYCLES + 8;
    [['계산', WARP_COLOR[0]], ['메모리 대기', '#cfd5df'], ['순서 대기', '#f3dc93'], ['ALU 쉼', D.C.off]].forEach(([t, c], i) => {
      ctx.fillStyle = c; ctx.fillRect(lx, TY + 6 + i * 14, 6, 6);
      D.text(ctx, t, lx + 9, TY + 9 + i * 14, { size: 7, color: D.C.ink });
    });
  },
};
