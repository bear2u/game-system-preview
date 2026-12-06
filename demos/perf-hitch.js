import { vsyncRun, findHitches, VSYNC } from '../src/core/perf-a.js';
import * as D from '../src/engine/draw.js';
import { simTag, frameGraph, costBars, runScene, freshAt, freshLamp, contentTime, card, MUTED, PAPER } from '../src/engine/perf-a-ui.js';

const FRAMES = 150;
// 새로고침 번호 → 그때 시작한 프레임의 작업 시간(ms)
export const HITCH = { base: 12, load: { at: 40, ms: 200, bg: 2, len: 36 }, gc: { at: 104, ms: 70 } };
const costOff = (r) => HITCH.base + (r === HITCH.load.at ? HITCH.load.ms : 0) + (r === HITCH.gc.at ? HITCH.gc.ms : 0);
const costOn = (r) => HITCH.base + (r >= HITCH.load.at && r < HITCH.load.at + HITCH.load.len ? HITCH.load.bg : 0);
const CAUSE = { [HITCH.load.at]: '에셋 로딩', [HITCH.gc.at]: '가비지 수집' };
const POP_X = { [HITCH.load.at]: 236, [HITCH.gc.at]: 100 }; // 주인공과 겹치지 않는 쪽

export default {
  id: 'perf-hitch',
  keys: [],
  frames: FRAMES,
  speed: () => 0.5,
  variants: [
    { label: 'OFF', sub: '이동 중 로딩·메모리 정리를 한 프레임에', params: { fixed: false } },
    { label: 'ON', sub: '로딩은 뒤에서, 메모리는 재사용', params: { fixed: true } },
  ],
  input: () => ({}),
  init: ({ params }) => ({ tl: vsyncRun(FRAMES, params.fixed ? costOn : costOff) }),
  update(s, inp, { frame }) {
    const f = s.tl.find((x) => x.start === frame && x.refreshes >= 3);
    if (f) D.popup(s, `멈칫! 같은 화면 ${f.refreshes}번`, POP_X[frame], 64, D.C.off, 40);
  },
  trace: (s) => ({ hitches: findHitches(s.tl).map((f) => [f.start, f.cost, f.refreshes]) }),
  draw(ctx, s, { frame, params, assets }) {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, 320, 180);
    simTag(ctx, '60Hz 화면 · 비용 모델 (시뮬레이션)', 30);
    runScene(ctx, { x: 6, y: 38, w: 308, h: 56, t: contentTime(s.tl, frame), assets, speed: 0.12 });
    freshLamp(ctx, 12, 46, freshAt(s.tl, frame));
    D.drawPopups(ctx, s);
    card(ctx, 4, 98, 312, 30);
    // 지금까지 시작된 히치 (진행 중인 것은 지난 만큼만 센다)
    const seen = findHitches(s.tl).filter((f) => f.start < frame);
    const worst = seen.reduce((m, f) => Math.max(m, Math.min(f.refreshes, frame - f.start)), 0);
    D.text(ctx, `히치 ${seen.length}번 · 가장 긴 멈춤 ${Math.round(worst * VSYNC)}ms`, 10, 113, { size: 10, color: D.C.white, bg: seen.length ? D.C.off : D.C.on });
    const last = seen[seen.length - 1];
    if (last) D.text(ctx, `원인: ${CAUSE[last.start]} ${last.cost - HITCH.base}ms`, 308, 113, { size: 9, align: 'right', color: D.C.off });
    const { at, len } = HITCH.load;
    if (params.fixed && frame >= at) {
      const k = Math.min(1, (frame - at) / len);
      D.text(ctx, k < 1 ? '로딩 스레드' : '로딩 끝', 186, 113, { size: 8, color: MUTED });
      D.bar(ctx, 234, 109, 74, 8, k, D.C.info);
    }
    frameGraph(ctx, { x: 4, y: 132, w: 312, h: 45, bars: costBars(s.tl), now: frame, total: FRAMES, maxMs: 50, title: '프레임 작업 시간 (메인 스레드)' });
  },
};
