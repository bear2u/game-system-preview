import * as D from '../src/engine/draw.js';
import { panelBg, drawLampRoom, floorBand, tag, line, dot, wx, wy, LAMP } from '../src/engine/light-b-ui.js';
import { lampRoom, tracePath } from '../src/core/light-b.js';

// 바닥 점 P에서 경로 4개를 쏴 밝기를 추정한다(벽 반사율 0.7, 벽에 최대 2번 튕김, 2D 시뮬레이션).
// OFF: 튕기던 광선이 작은 전등에 우연히 닿아야 빛을 얻는다. ON: 머무는 점마다 전등 쪽 그림자 광선을 쏜다.
const scene = lampRoom();
const V = { x: 8, y: 26, s: 2.2 };
const P = { x: 40, y: 56 }, N = { x: 0, y: -1 };
const PATHS = 4, DEPTH = 3, EVERY = 10, HIST = 18;
const FLOOR = Array.from({ length: 60 }, (_, i) => (i + 0.5) * (scene.W / 60));
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;

export default {
  id: 'light-nee',
  keys: [],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '전등에 우연히 닿기를 기다림', params: { nee: false } },
    { label: 'ON', sub: '튕길 때마다 전등 쪽 확인', params: { nee: true } },
  ],
  init: ({ params }) => {
    const r = D.rng(params.nee ? 51 : 50);
    const opt = { nee: params.nee, maxDepth: DEPTH };
    const one = (p) => tracePath(scene, p, N, r, opt);
    const est = (p) => mean(Array.from({ length: PATHS }, () => one(p).value));
    const floor = FLOOR.map((x) => est({ x, y: 56 }));
    const paths = Array.from({ length: 8000 }, () => one(P));
    const groups = [];
    for (let k = 0; k < paths.length; k += PATHS) groups.push(mean(paths.slice(k, k + PATHS).map((q) => q.value)));
    const m = mean(groups);
    const s = {
      floor, variance: mean(groups.map((v) => (v - m) ** 2)), mean: m,
      raysPerPath: mean(paths.map((q) => q.rays)), foundRate: mean(paths.map((q) => (q.found > 0 ? 1 : 0))),
      hist: [], shown: [], found: 0, total: 0, rand: D.rng(params.nee ? 61 : 60),
    };
    shoot(s, params);
    return s;
  },
  update(s, inp, { frame, params }) {
    if (frame % EVERY === EVERY - 1) shoot(s, params);
  },
  trace: (s) => ({ est: s.last.toFixed(2), found: `${s.found}/${s.total}`, variance: s.variance.toFixed(3), mean: s.mean.toFixed(3), rays: s.raysPerPath.toFixed(2), rate: s.foundRate.toFixed(3) }),
  draw(ctx, s, { params }) {
    panelBg(ctx);
    drawLampRoom(ctx, scene, V);
    // 경로: 회색 꺾은선, 전등에 닿은 마지막 마디는 노랑. ON은 점마다 그림자 광선(보이면 노란 점선, 가리면 빨강)
    for (const p of s.shown) {
      for (let k = 1; k < p.verts.length; k++) {
        const a = p.verts[k - 1], b = p.verts[k];
        const last = k === p.verts.length - 1 && !params.nee && p.found;
        line(ctx, wx(V, a.x), wy(V, a.y), wx(V, b.x), wy(V, b.y), last ? LAMP : 'rgba(200,210,230,0.55)', last ? 2 : 1);
      }
      for (const sh of p.shadows) {
        line(ctx, wx(V, sh.x), wy(V, sh.y), wx(V, sh.qx), wy(V, sh.qy), sh.blocked ? 'rgba(229,72,77,0.8)' : LAMP, 1, [3, 2]);
      }
      for (const v of p.verts.slice(1)) dot(ctx, wx(V, v.x), wy(V, v.y), 1.8, '#c9cfdb');
    }
    const px = wx(V, P.x), py = wy(V, P.y);
    dot(ctx, px, py, 4, D.C.white, D.C.ink);
    D.text(ctx, 'P', px - 9, py - 8, { size: 9, color: D.C.white });
    const fy = wy(V, 56);
    floorBand(ctx, s.floor, V.x, fy + 2, scene.W * V.s, 9, 1);
    D.text(ctx, '바닥 띠: 점마다 경로 4개로 잰 밝기', V.x, 171, { size: 9, color: '#c9cfdb' });
    const col = params.nee ? D.C.on : D.C.off;
    D.text(ctx, `빛을 찾은 경로 ${s.found}/${s.total}`, V.x + scene.W * V.s - 6, 38, { size: 10, color: D.C.white, bg: col, align: 'right' });
    // 오른쪽: 추정값 점 그래프 + 분산 + 광선 수
    const gx = 238, gy = 34, gw = 76, gh = 60, top = 4;
    ctx.fillStyle = '#141824'; ctx.fillRect(gx, gy, gw, gh);
    const yOf = (v) => gy + gh - Math.min(1, v / top) * gh;
    line(ctx, gx, yOf(s.mean), gx + gw, yOf(s.mean), D.C.white, 1, [3, 2]);
    s.hist.forEach((v, k) => dot(ctx, gx + 4 + k * ((gw - 8) / (HIST - 1)), yOf(v), 2, col));
    D.text(ctx, 'P 추정값', gx + gw / 2, gy - 6, { size: 9, color: D.C.white, align: 'center' });
    D.text(ctx, '분산', gx + gw / 2, 106, { size: 9, color: '#c9cfdb', align: 'center' });
    D.text(ctx, s.variance.toFixed(s.variance < 0.1 ? 3 : 2), gx + gw / 2, 120, { size: 11, color: D.C.white, bg: col, align: 'center' });
    D.text(ctx, '광선/경로', gx + gw / 2, 136, { size: 9, color: '#c9cfdb', align: 'center' });
    D.text(ctx, s.raysPerPath.toFixed(1), gx + gw / 2, 150, { size: 11, color: D.C.white, bg: D.C.ink, align: 'center' });
    tag(ctx, '2D 시뮬레이션', 320, 171);
  },
};

// 경로 4개를 새로 쏴 P 추정값 하나
function shoot(s, params) {
  s.shown = Array.from({ length: PATHS }, () => tracePath(scene, P, N, s.rand, { nee: params.nee, maxDepth: DEPTH }));
  s.last = mean(s.shown.map((q) => q.value));
  s.found += s.shown.filter((q) => q.found > 0).length;
  s.total += PATHS;
  s.hist.push(s.last);
  if (s.hist.length > HIST) s.hist.shift();
}
