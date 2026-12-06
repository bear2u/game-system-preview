import * as D from '../src/engine/draw.js';
import { panelBg, drawLampRoom, floorBand, tag, line, dot, wx, wy } from '../src/engine/light-b-ui.js';
import { lampRoom, tracePath } from '../src/core/light-b.js';

// 칸막이 뒤 바닥 점 P(전등이 직접 안 보임)의 밝기를 경로로 추정한다. 세 패널 모두 다음 이벤트 추정을 쓰고
// 경로를 언제 끝내는지만 다르다(벽 반사율 0.7, 2D 시뮬레이션).
const scene = lampRoom();
const PW = 214;
const V = { x: 17, y: 24, s: 1.8 };
const P = { x: 80, y: 56 }, N = { x: 0, y: -1 };
const EVERY = 14;
const FLOOR = Array.from({ length: 50 }, (_, i) => (i + 0.5) * (scene.W / 50));
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const OPTS = {
  fixed: { nee: true, maxDepth: 12 },
  cut: { nee: true, roulette: { start: 2, mode: 'cut' } },
  rr: { nee: true, roulette: { start: 2, mode: 'rr', q: 0.8 } },
};
// 기준 밝기: 벽에 11번 튕길 때까지(점 12개) 따라간 경로 20000개의 평균 (세 패널 공통)
let REF = null;
const stats = (opt, seed, n = 20000) => {
  const r = D.rng(seed);
  const res = Array.from({ length: n }, () => tracePath(scene, P, N, r, opt));
  const v = res.map((q) => q.value), m = mean(v);
  return { mean: m, variance: mean(v.map((x) => (x - m) ** 2)), bounces: mean(res.map((q) => q.bounces)), rays: mean(res.map((q) => q.rays)) };
};

export default {
  id: 'light-roulette',
  keys: [],
  frames: 220,
  panelW: PW,
  variants: [
    { label: 'OFF', sub: '11번 튕길 때까지 고정', params: { mode: 'fixed' } },
    { label: 'OFF', sub: '2번에서 그냥 끊기', params: { mode: 'cut' } },
    { label: 'ON', sub: '러시안 룰렛 80%', params: { mode: 'rr' } },
  ],
  init: ({ params }) => {
    if (!REF) REF = stats(OPTS.fixed, 70).mean;
    const opt = OPTS[params.mode];
    const st = stats(opt, { fixed: 71, cut: 72, rr: 73 }[params.mode]);
    const r = D.rng(80 + params.mode.length);
    // 바닥 띠: 점마다 경로 48개 평균 (칸막이 뒤가 얼마나 밝은지)
    const floor = FLOOR.map((x) => mean(Array.from({ length: 48 }, () => tracePath(scene, { x, y: 56 }, N, r, opt).value)));
    const s = { ...st, floor, path: null, rand: D.rng(90), count: 0 };
    shoot(s, params);
    return s;
  },
  update(s, inp, { frame, params }) {
    if (frame % EVERY === EVERY - 1) shoot(s, params);
  },
  trace: (s) => ({ mean: s.mean.toFixed(3), ref: REF.toFixed(3), var: s.variance.toFixed(3), bounces: s.bounces.toFixed(2), rays: s.rays.toFixed(2), path: s.path.bounces, killed: s.path.killed }),
  draw(ctx, s, { params }) {
    panelBg(ctx, PW);
    drawLampRoom(ctx, scene, V);
    // 지금 경로 하나: 꺾은선과 튕긴 점 번호
    const p = s.path;
    for (let k = 1; k < p.verts.length; k++) {
      const a = p.verts[k - 1], b = p.verts[k];
      line(ctx, wx(V, a.x), wy(V, a.y), wx(V, b.x), wy(V, b.y), 'rgba(200,210,230,0.75)', 1.5);
    }
    p.verts.slice(1).forEach((v, k) => dot(ctx, wx(V, v.x), wy(V, v.y), 2.2, k + 1 > 2 ? D.C.accent : '#c9cfdb'));
    const end = p.verts.at(-1);
    if ((params.mode === 'cut' && p.bounces === 2) || p.killed) { // 끊긴 자리 표시
      const ex = wx(V, end.x), ey = wy(V, end.y);
      line(ctx, ex - 4, ey - 4, ex + 4, ey + 4, D.C.off, 2); line(ctx, ex - 4, ey + 4, ex + 4, ey - 4, D.C.off, 2);
    }
    const px = wx(V, P.x), py = wy(V, P.y);
    dot(ctx, px, py, 4, D.C.white, D.C.ink);
    D.text(ctx, 'P', px + 7, py - 8, { size: 9, color: D.C.white });
    D.text(ctx, `이번 경로 ${p.bounces}번 튕김`, V.x + 4, V.y + 10, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.8)' });
    const fy = wy(V, 56);
    floorBand(ctx, s.floor, V.x, fy + 2, scene.W * V.s, 7, 3);
    // 숫자
    const ratio = s.mean / REF;
    const ok = ratio > 0.9;
    D.text(ctx, `평균 ${s.bounces.toFixed(1)}번 튕김 · 광선 ${s.rays.toFixed(1)}개`, 8, 146, { size: 9, color: D.C.white, bg: params.mode === 'fixed' ? D.C.off : D.C.ink });
    D.text(ctx, `P 밝기 ${s.mean.toFixed(3)} (기준의 ${Math.round(ratio * 100)}%)`, 8, 160, { size: 9, color: D.C.white, bg: ok ? D.C.on : D.C.off });
    D.text(ctx, `분산 ${s.variance.toFixed(3)}`, 8, 174, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.85)' });
    tag(ctx, '2D 시뮬레이션', PW, 174);
  },
};

function shoot(s, params) {
  s.path = tracePath(scene, P, N, s.rand, OPTS[params.mode]);
  s.count++;
}
