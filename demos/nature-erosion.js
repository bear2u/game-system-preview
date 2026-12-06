import * as D from '../src/engine/draw.js';
import { card, lowres, mix } from '../src/engine/nature-ui.js';
import { fbm, erodeDroplet } from '../src/core/nature.js';

// 위에서 내려다본 산 높이맵 64×30칸(1칸 5px). 가운데 능선 + 값 노이즈. ON은 매 프레임 물방울 10개를 실제로 굴린다.
const W = 64, H = 30, CELL = 5, TOP = 22, DROPS = 10;
const EROSION = { inertia: 0.05, capacity: 2, minSlope: 0.01, erode: 0.3, deposit: 0.3, evaporate: 0.02, gravity: 4, maxSteps: 40 };
const START = (() => {
  const n = fbm(D.rng(23), 5), m = new Float64Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) m[y * W + x] = 0.5 * n(x / W, y / H) + 0.5 * (1 - Math.abs(x / (W - 1) - 0.5) * 2);
  return m;
})();
const BANDS = [[86, 140, 70], [110, 160, 80], [150, 170, 90], [170, 150, 100], [150, 120, 90], [130, 110, 100], [160, 155, 150], [235, 235, 240]];

export default {
  id: 'nature-erosion',
  keys: [],
  frames: 280,
  variants: [
    { label: 'OFF', sub: '노이즈 지형 그대로 (침식 없음)', params: { drops: 0 } },
    { label: 'ON', sub: `물방울 침식: 매 프레임 ${DROPS}개`, params: { drops: DROPS } },
  ],
  init: () => ({ map: Float64Array.from(START), flux: new Float32Array(W * H), rand: D.rng(5), n: 0, deep: 0, fill: 0 }),
  update(s, inp, { params }) {
    for (let i = 0; i < W * H; i++) s.flux[i] *= 0.97;
    for (let i = 0; i < params.drops; i++) {
      const r = erodeDroplet(s.map, W, H, s.rand() * (W - 1), s.rand() * (H - 1), EROSION);
      for (const p of r.path) s.flux[Math.round(p.y) * W + Math.round(p.x)] += 0.3;
      s.n++;
    }
    let deep = 0, fill = 0;
    for (let i = 0; i < W * H; i++) { deep = Math.max(deep, START[i] - s.map[i]); fill = Math.max(fill, s.map[i] - START[i]); }
    s.deep = deep; s.fill = fill;
  },
  draw(ctx, s, { params, index }) {
    ctx.fillStyle = '#1b1f27'; ctx.fillRect(0, 0, 320, 180);
    const m = s.map, at = (x, y) => m[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
    lowres(ctx, `ero-${index}`, W, H, (x, y) => {
      const h = at(x, y);
      if (s.flux[y * W + x] > 6) return [70, 130, 210]; // 최근 물방울이 자주 지나간 칸 = 물길
      const band = BANDS[Math.max(0, Math.min(BANDS.length - 1, Math.floor(h * BANDS.length)))];
      const shade = Math.max(-1, Math.min(1, Math.round((at(x - 1, y - 1) - at(x + 1, y + 1)) * 25))); // 왼쪽 위 빛, 3단계
      const k = 1 + shade * 0.18;
      // 처음보다 8 넘게 깎인 칸은 짙은 갈색(골짜기), 3 넘게 쌓인 칸은 모래색으로 (3단계)
      const dh = s.map[y * W + x] - START[y * W + x];
      const base = band.map((c) => c * k);
      if (dh < -0.08) return mix(base, [80, 50, 35], Math.min(3, Math.ceil((-dh - 0.08) * 30)) / 3);
      if (dh > 0.03) return mix(base, [235, 215, 140], Math.min(3, Math.ceil(dh * 25)) / 3);
      return base;
    }, { y: TOP, scale: CELL });
    const msg = params.drops
      ? `물방울 ${s.n}개 · 가장 깊게 팬 곳 -${Math.round(s.deep * 100)} · 가장 많이 쌓인 곳 +${Math.round(s.fill * 100)}`
      : '물방울 0개 · 깎인 곳 0 · 쌓인 곳 0';
    card(ctx, msg, 6, 166, params.drops ? D.C.on : D.C.off, 9);
    if (params.drops) D.text(ctx, '파랑 물길 · 짙은 갈색 깎임 · 모래색 쌓임', 314, 32, { size: 8, align: 'right', color: D.C.white, bg: 'rgba(27,31,39,0.75)' });
  },
};
