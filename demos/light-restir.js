import * as D from '../src/engine/draw.js';
import { panelBg, floorBand, tag, line, dot, wx, wy, LAMP, WALL } from '../src/engine/light-b-ui.js';
import { manyLights, floorPixels, directReference, restirFrame, lightContrib } from '../src/core/light-b.js';

// 천장 아래 등 40개, 선반 2개. 바닥 픽셀 64개가 프레임마다 그림자 광선 1개씩만 쏜다(2D 개념 그림, 실제 계산).
// OFF: 등 하나를 무작위로 고름. ON: 후보 16개 중 밝게 비출 것을 골라(RIS) 이전 프레임·이웃 픽셀의 선택과 합침.
const scene = manyLights();
const V = { x: 8, y: 26, s: 2.2 };
const PIX = floorPixels(scene, 64);
const REF = PIX.map((x) => directReference(scene, x));
const REF_MEAN = REF.reduce((a, b) => a + b, 0) / REF.length;
const SHOW = [6, 22, 38, 54]; // 선택한 등을 선으로 보여 줄 픽셀
const EVERY = 6;
const rmse = (est) => Math.sqrt(est.reduce((s, v, i) => s + (v - REF[i]) ** 2, 0) / est.length) / REF_MEAN;

export default {
  id: 'light-restir',
  keys: [],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '등 40개 중 아무거나 1개', params: { restir: false } },
    { label: 'ON', sub: 'ReSTIR: 고르고 물려받기', params: { restir: true } },
  ],
  init: ({ params }) => {
    const s = { rand: D.rng(params.restir ? 101 : 100), prev: null, est: [], pick: [], err: 0, errs: [], n: 0 };
    step(s, params);
    return s;
  },
  update(s, inp, { frame, params }) {
    if (frame % EVERY === EVERY - 1) step(s, params);
  },
  trace: (s) => ({ n: s.n, err: (s.err * 100).toFixed(0), avg: (avgErr(s) * 100).toFixed(0) }),
  draw(ctx, s, { params }) {
    panelBg(ctx);
    ctx.fillStyle = '#262c3b';
    ctx.fillRect(V.x, V.y, scene.W * V.s, scene.floorY * V.s);
    const fy = wy(V, scene.floorY);
    // 고른 등까지 선 (보이면 노랑, 선반에 가리면 빨강)
    for (const k of SHOW) {
      const i = s.pick[k];
      if (i < 0) continue;
      const l = scene.lights[i];
      const vis = lightContrib(scene, PIX[k], i) > 0;
      line(ctx, wx(V, PIX[k]), fy, wx(V, l.x), wy(V, l.y), vis ? LAMP : D.C.off, 1.5, vis ? null : [3, 2]);
      dot(ctx, wx(V, PIX[k]), fy, 3, D.C.white, D.C.ink);
    }
    for (const o of scene.occ) line(ctx, wx(V, o.x0), wy(V, o.y0), wx(V, o.x1), wy(V, o.y1), WALL, 4);
    for (const l of scene.lights) dot(ctx, wx(V, l.x), wy(V, l.y), 1.2 + Math.sqrt(l.power) * 1.1, LAMP);
    line(ctx, V.x, fy, V.x + scene.W * V.s, fy, WALL, 2);
    floorBand(ctx, s.est, V.x, fy + 2, scene.W * V.s, 9, 1);
    D.text(ctx, '바닥 띠: 이번 프레임 추정 (픽셀당 그림자 광선 1개)', V.x, 171, { size: 9, color: '#c9cfdb' });
    // 오른쪽: 바닥 밝기 그래프 (회색 = 등 40개를 다 본 정답)
    const gx = 236, gy = 34, gw = 78, gh = 64, top = 2;
    ctx.fillStyle = '#141824'; ctx.fillRect(gx, gy, gw, gh);
    const col = params.restir ? D.C.on : D.C.off;
    const graph = (vals, color, w) => {
      ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath();
      vals.forEach((v, k) => { const x = gx + (k / (vals.length - 1)) * gw, y = gy + gh - Math.min(1, v / top) * gh; if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.stroke(); ctx.lineWidth = 1;
    };
    graph(REF, '#8b93a7', 2);
    graph(s.est, col, 1);
    D.text(ctx, '바닥 밝기', gx + gw / 2, gy - 6, { size: 9, color: D.C.white, align: 'center' });
    D.text(ctx, '회색=정답', gx + gw / 2, gy + gh + 7, { size: 8, color: '#c9cfdb', align: 'center' });
    D.text(ctx, '정답과 차이', gx + gw / 2, 118, { size: 9, color: '#c9cfdb', align: 'center' });
    D.text(ctx, `${Math.round(avgErr(s) * 100)}%`, gx + gw / 2, 132, { size: 11, color: D.C.white, bg: col, align: 'center' });
    D.text(ctx, '광선/픽셀', gx + gw / 2, 146, { size: 9, color: '#c9cfdb', align: 'center' });
    D.text(ctx, '1개', gx + gw / 2, 159, { size: 10, color: D.C.white, bg: D.C.ink, align: 'center' });
    tag(ctx, '2D 개념 그림', 320, 171);
  },
};

// 최근 8프레임 평균 오차(상대 RMSE). 한 프레임 값은 출렁여서 평균으로 보여 준다.
function avgErr(s) { return s.errs.reduce((a, b) => a + b, 0) / s.errs.length; }

function step(s, params) {
  if (params.restir) {
    const fr = restirFrame(scene, PIX, s.prev, { M: 16, spatial: 3, temporal: true }, s.rand);
    s.prev = fr.res; s.est = fr.est; s.pick = fr.res.map((r) => r.y);
  } else {
    s.pick = PIX.map(() => Math.min(scene.lights.length - 1, Math.floor(s.rand() * scene.lights.length)));
    s.est = PIX.map((x, k) => scene.lights.length * lightContrib(scene, x, s.pick[k]));
  }
  s.err = rmse(s.est);
  s.errs.push(s.err);
  if (s.errs.length > 8) s.errs.shift();
  s.n++;
}
