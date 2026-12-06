import { createDebounce, createThrottle } from '../src/core/resp.js';
import * as D from '../src/engine/draw.js';
import { card, timeline, slash, MUTED } from '../src/engine/resp-ui.js';

const WAIT = 18; // 0.3초
const TOTAL = 190;
const GROUND = 100;
// 첫 묶음: 짧게 6번 연타, 둘째 묶음: 길게 10번 연타
const PRESSES = [20, 25, 30, 35, 40, 45, ...Array.from({ length: 10 }, (_, i) => 100 + i * 5)];

const makeFilter = (mode) => {
  if (mode === 'debounce') return createDebounce(WAIT);
  if (mode === 'throttle') return createThrottle(WAIT);
  return { step: (f, pressed) => pressed };
};

export default {
  id: 'resp-debounce',
  keys: ['attack'],
  frames: TOTAL,
  variants: [
    { label: 'OFF', sub: '누를 때마다 전부 처리', params: { mode: 'none' } },
    { label: 'ON', sub: '디바운스 0.3초: 연타 끝에 한 번', params: { mode: 'debounce' } },
    { label: 'ON', sub: '스로틀 0.3초: 0.3초에 한 번', params: { mode: 'throttle' } },
  ],
  input: (f) => ({ attack: PRESSES.some((p) => f >= p && f < p + 2) }),
  init: ({ params }) => ({ filter: makeFilter(params.mode), ins: [], outs: [], since: 99, lastIn: null, lastOut: null, f: 0 }),
  update(s, inp, { frame }) {
    s.f = frame;
    if (inp.attackPressed) { s.ins.push(frame); s.lastIn = frame; }
    s.since++;
    if (s.filter.step(frame, inp.attackPressed)) {
      s.outs.push(frame);
      s.lastOut = frame;
      s.since = 0;
    }
  },
  trace: (s) => ({ in: s.ins.length, out: s.outs.length }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { hills: false, pit: false });
    ctx.fillStyle = D.C.grass; ctx.fillRect(0, GROUND, 320, 8);
    const k = Math.max(0, 1 - s.since / 10);
    D.sprite(ctx, assets.hero, 120 + k * 6, GROUND + 1, 40, { rot: k * 0.3 });
    slash(ctx, 150, GROUND - 22, k);
    D.sprite(ctx, assets.blob, 190, GROUND + 1, 30, { flash: k });
    if (k > 0) D.text(ctx, `처리 ${s.outs.length}번째`, 190, GROUND - 48, { size: 10, color: D.C.white, bg: params.mode === 'none' ? D.C.off : D.C.on, align: 'center' });
    // 대기·잠김 막대
    if (params.mode === 'debounce' && s.lastIn !== null && s.f - s.lastIn < WAIT && s.lastOut !== s.lastIn + WAIT) {
      const left = WAIT - (s.f - s.lastIn);
      D.bar(ctx, 24, 50, 50, 5, left / WAIT, D.C.accent, `조용히 ${left}f 더`);
    }
    if (params.mode === 'throttle' && s.lastOut !== null && s.f - s.lastOut < WAIT) {
      const left = WAIT - (s.f - s.lastOut);
      D.bar(ctx, 24, 50, 50, 5, left / WAIT, D.C.off, `잠김 ${left}f`);
    }
    D.text(ctx, `입력 ${s.ins.length}번 → 처리 ${s.outs.length}번`, 312, 30, { size: 10, color: D.C.white, bg: params.mode === 'none' ? D.C.off : D.C.on, align: 'right' });
    card(ctx, 6, 114, 308, 60);
    timeline(ctx, { x: 14, y: 134, w: 292, total: TOTAL, label: '입력 (누른 순간)', marks: s.ins, color: MUTED, now: s.f });
    timeline(ctx, { x: 14, y: 162, w: 292, total: TOTAL, label: '처리 (공격 실행)', marks: s.outs, color: params.mode === 'none' ? D.C.off : D.C.on, now: s.f });
  },
};
