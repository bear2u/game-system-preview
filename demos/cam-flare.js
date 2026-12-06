import * as D from '../src/engine/draw.js';
import * as P from '../src/engine/cam-a-post.js';
import { findBrightSource, flareGhosts } from '../src/core/cam-a.js';

// 해(HDR 40)가 하늘을 가로지르다 탑 뒤로 숨는다. ON은 매 프레임 화면 휘도에서 문턱(10)을 넘는 픽셀을 찾아
// 그 무게중심을 광원 위치로, 개수를 '보이는 양'으로 쓰고, 고스트를 광원–화면 중심 직선 위 반대편에 더한다.
const W = 320, H = 180, GROUND = 140, SUN_R = 8;
const CENTER = { x: W / 2, y: H / 2 };
const GHOSTS = [
  { k: -0.25, r: 6, c: [0.5, 1.0, 0.6] },
  { k: -0.55, r: 14, c: [1.0, 0.6, 0.25] },
  { k: -0.9, r: 9, c: [0.7, 0.45, 1.0] },
  { k: -1.35, r: 24, c: [0.35, 0.6, 1.0] },
  { k: 0.45, r: 5, c: [1.0, 0.9, 0.4] },
];
const sunAt = (f) => { const x = 96 + (f / 220) * 184; return { x, y: 36 + (x - 96) * 0.3 }; }; // 탑 몸통(x 170~210) 뒤를 지난다
let FULL = 0;
for (let y = -SUN_R; y <= SUN_R; y++) for (let x = -SUN_R; x <= SUN_R; x++) if (x * x + y * y < SUN_R * SUN_R) FULL++;

function drawSky(c) { P.sky(c, W, H, '#4f8fe0', '#cfe6fb', GROUND); }
function drawFront(c, assets) {
  c.clearRect(0, 0, W, H);
  P.hills(c, W, 118, D.C.hillFar, 7, 0.03);
  P.ground(c, W, GROUND);
  if (assets.tower) D.sprite(c, assets.tower, 190, GROUND + 2, 116);
  if (assets.tree) { D.sprite(c, assets.tree, 40, GROUND + 2, 60); D.sprite(c, assets.tree, 292, GROUND + 2, 52); }
  if (assets.hero) D.sprite(c, assets.hero, 110, GROUND + 1, 40);
}

export default {
  id: 'cam-flare',
  keys: [],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '플레어 없음', params: { flare: false } },
    { label: 'ON', sub: '밝은 광원을 찾아 반대편에 고스트', params: { flare: true } },
  ],
  init: () => ({ sun: sunAt(0) }),
  update(s, inp, { frame }) { s.sun = sunAt(frame); },
  trace: (s) => ({ sun: [Math.round(s.sun.x), Math.round(s.sun.y)] }),
  draw(ctx, s, { assets, params, index }) {
    if (!s.sky) {
      const sk = P.surface(`fl-sky-${index}`); drawSky(sk.ctx);
      s.sky = P.readLinear(sk).map((v) => v * 1.6);
      const fr = P.surface(`fl-front-${index}`); drawFront(fr.ctx, assets);
      s.front = P.readLinear(fr, true);
    }
    const buf = Float32Array.from(s.sky);
    const { x: sx, y: sy } = s.sun;
    for (let y = Math.floor(sy - 24); y <= sy + 24; y++) for (let x = Math.floor(sx - 24); x <= sx + 24; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const d = Math.hypot(x - Math.round(sx), y - Math.round(sy)), i = (y * W + x) * 3;
      const v = d < SUN_R ? 40 : 1.2 * Math.exp(-(d - SUN_R) / 5);
      buf[i] += v; buf[i + 1] += v * 0.95; buf[i + 2] += v * 0.8;
    }
    P.over(buf, s.front);
    // 화면에서 광원 찾기(실제 픽셀 측정): 탑에 가려진 만큼 개수가 준다
    const src = findBrightSource(P.luminanceOf(buf), W, H, 10);
    const vis = Math.min(1, src.count / FULL);
    if (params.flare && src.count) {
      for (const g of flareGhosts(src, CENTER, GHOSTS.map((q) => q.k)).map((p, i) => ({ ...p, ...GHOSTS[i] }))) {
        for (let y = Math.floor(g.y - g.r); y <= g.y + g.r; y++) for (let x = Math.floor(g.x - g.r); x <= g.x + g.r; x++) {
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          const d = Math.hypot(x - g.x, y - g.y) / g.r;
          if (d >= 1) continue;
          const a = 0.4 * vis * (d > 0.85 ? 1 : 0.6); // 테두리가 조금 진한 원
          const i = (y * W + x) * 3;
          buf[i] += g.c[0] * a; buf[i + 1] += g.c[1] * a; buf[i + 2] += g.c[2] * a;
        }
      }
    }
    P.present(ctx, `fl-${index}`, P.half(buf, W, H), W / 2, H / 2, { tone: 'aces', scale: 2 }); // 측정은 원래 해상도, 표시는 절반(GIF 용량)

    if (params.flare && src.count) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.setLineDash([3, 4]);
      const far = flareGhosts(src, CENTER, [-1.5])[0];
      ctx.beginPath(); ctx.moveTo(src.x, src.y); ctx.lineTo(far.x, far.y); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.strokeStyle = 'rgba(27,31,39,0.6)';
    ctx.beginPath(); ctx.moveTo(CENTER.x - 5, CENTER.y); ctx.lineTo(CENTER.x + 5, CENTER.y); ctx.moveTo(CENTER.x, CENTER.y - 5); ctx.lineTo(CENTER.x, CENTER.y + 5); ctx.stroke();
    P.card(ctx, `해 보이는 픽셀 ${src.count}/${FULL} (${Math.round(vis * 100)}%)`, 8, 154, vis > 0.5 ? 'rgba(27,31,39,0.82)' : D.C.off);
    P.card(ctx, params.flare ? `고스트 5개 세기 ×${vis.toFixed(2)}` : '고스트 없음', 8, 170, params.flare && vis > 0 ? D.C.on : 'rgba(27,31,39,0.82)');
  },
};
