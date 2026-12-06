import * as D from '../src/engine/draw.js';
import { panelBg, drawLampRoom, floorBand, tag, line, dot, wx, wy, LAMP } from '../src/engine/light-b-ui.js';
import { lampRoom, estimateUniform, estimateImportance, irradianceReference, traceRay } from '../src/core/light-b.js';

// 천장의 작은 전등 아래 바닥 점 P의 밝기를 광선 16개로 추정한다(2D 시뮬레이션).
// OFF: 반원 방향을 고르게, ON: 전등 쪽 각도에 90%를 몰아 쏘고 pdf로 나눠 보정.
const scene = lampRoom();
const V = { x: 8, y: 26, s: 2.2 };
const P = { x: 30, y: 56 }, N = { x: 0, y: -1 };
const RAYS = 16, EVERY = 8, HIST = 22;
const REF = irradianceReference(scene, P, N);
const FLOOR = Array.from({ length: 60 }, (_, i) => (i + 0.5) * (scene.W / 60));
const estimator = (imp) => (imp ? estimateImportance : estimateUniform);

const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;

export default {
  id: 'light-importance',
  keys: [],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '방향을 고르게 16개', params: { imp: false } },
    { label: 'ON', sub: '전등 쪽에 몰아서 16개', params: { imp: true } },
  ],
  init: ({ params }) => {
    const est = estimator(params.imp);
    const r = D.rng(params.imp ? 31 : 30);
    // 바닥 띠: 위치마다 광선 16개 추정 한 번 (얼룩 = 노이즈)
    const floor = FLOOR.map((x) => est(scene, { x, y: 56 }, N, RAYS, r));
    // 같은 추정을 2000번 되풀이한 분산 (P 점)
    const trials = Array.from({ length: 2000 }, () => est(scene, P, N, RAYS, r));
    const m = mean(trials);
    const s = { floor, mean: m, variance: mean(trials.map((v) => (v - m) ** 2)), hist: [], rays: [], hits: 0, rand: D.rng(params.imp ? 41 : 40) };
    shoot(s, params);
    return s;
  },
  update(s, inp, { frame, params }) {
    if (frame % EVERY === EVERY - 1) shoot(s, params);
  },
  trace: (s) => ({ est: s.last.toFixed(2), hits: s.hits, variance: s.variance.toFixed(4), mean: s.mean.toFixed(3), ref: REF.toFixed(3) }),
  draw(ctx, s, { params }) {
    panelBg(ctx);
    drawLampRoom(ctx, scene, V);
    // 광선 부채
    const px = wx(V, P.x), py = wy(V, P.y);
    for (const r of s.rays) {
      const hit = traceRay(scene, P.x, P.y, r.dx, r.dy);
      const ex = wx(V, hit.x), ey = wy(V, hit.y);
      if (r.L > 0) line(ctx, px, py, ex, ey, LAMP, 2);
      else line(ctx, px, py, ex, ey, 'rgba(200,210,230,0.45)', 1);
    }
    dot(ctx, px, py, 4, D.C.white, D.C.ink);
    D.text(ctx, 'P', px - 9, py - 8, { size: 9, color: D.C.white });
    // 바닥 띠
    const fy = wy(V, 56);
    floorBand(ctx, s.floor, V.x, fy + 2, scene.W * V.s, 9, 1);
    D.text(ctx, '바닥 띠: 점마다 광선 16개로 잰 밝기', V.x, 171, { size: 9, color: '#c9cfdb' });
    // 오른쪽: 최근 추정값 점 그래프 (가로선 = 정답)
    const gx = 256, gy = 34, gw = 58, gh = 74, top = 3;
    ctx.fillStyle = '#141824'; ctx.fillRect(gx, gy, gw, gh);
    const yOf = (v) => gy + gh - Math.min(1, v / top) * gh;
    line(ctx, gx, yOf(REF), gx + gw, yOf(REF), D.C.white, 1, [3, 2]);
    s.hist.forEach((v, k) => dot(ctx, gx + 4 + k * ((gw - 8) / (HIST - 1)), yOf(v), 2, params.imp ? D.C.on : D.C.off));
    D.text(ctx, 'P 추정값', gx + gw / 2, gy - 6, { size: 9, color: D.C.white, align: 'center' });
    D.text(ctx, '점선=정답', gx + gw / 2, gy + gh + 7, { size: 8, color: '#c9cfdb', align: 'center' });
    D.text(ctx, '분산', gx + gw / 2, 128, { size: 9, color: '#c9cfdb', align: 'center' });
    D.text(ctx, s.variance < 0.1 ? s.variance.toFixed(4) : s.variance.toFixed(2), gx + gw / 2, 142, { size: 11, color: D.C.white, bg: params.imp ? D.C.on : D.C.off, align: 'center' });
    D.text(ctx, `전등에 닿은 광선 ${s.hits}/${RAYS}`, V.x + scene.W * V.s - 6, 38, { size: 10, color: D.C.white, bg: params.imp ? D.C.on : D.C.off, align: 'right' });
    tag(ctx, '2D 시뮬레이션 · 분산은 2000번 반복', 320, 171);
  },
};

// 광선 16개를 새로 쏴서 P의 추정값을 하나 더 얻는다
function shoot(s, params) {
  s.rays = [];
  s.last = estimator(params.imp)(scene, P, N, RAYS, s.rand, s.rays);
  s.hits = s.rays.filter((r) => r.L > 0).length;
  s.hist.push(s.last);
  if (s.hist.length > HIST) s.hist.shift();
}
