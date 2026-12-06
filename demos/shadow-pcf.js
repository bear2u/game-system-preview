import * as D from '../src/engine/draw.js';
import { GROUND, scene, shadeGrid, tag, box, sun } from '../src/engine/shadow-scene.js';
import { createShadowMap, shadowLit, pcfLit, pcssLit, penumbraWidth, rectSegs } from '../src/core/shadow.js';

const W = 240;
const ANGLE = 0.72;
const pole = { x: 30, y: 40, w: 8, h: GROUND - 40 };
const crate = { x: 160, y: GROUND - 22, w: 22, h: 22 };
// 받는 면(바닥)은 지도에 넣지 않는다: 이웃 칸 비교에서 바닥이 스스로를 가리는 얼룩을 피하려고
const segs = [...rectSegs(pole), ...rectSegs(crate)];
const sn = Math.sin(ANGLE), cs = Math.cos(ANGLE);
const map = createShadowMap({ angle: ANGLE, u0: -(GROUND + 6) * sn, u1: W * cs, res: Math.round((W * cs + (GROUND + 6) * sn) / 4), segs });
const BIAS = 2;
const PCSS = { bias: BIAS, lightSize: 0.22, search: 10, maxRadius: 10 };

// 모드별 (빛 받은 비율, 쓴 비교 칸 반경)
function sample(mode, x, y) {
  if (mode === 'hard') return { lit: shadowLit(map, x, y, BIAS) ? 1 : 0, r: 0 };
  if (mode === 'pcf') return { lit: pcfLit(map, x, y, BIAS, 2), r: 2 };
  const lit = pcssLit(map, x, y, PCSS);
  // 표시용 반경: 같은 방식으로 다시 계산
  const i = map.texelAt(x, y), d = map.toLight(x, y).d;
  let sum = 0, n = 0;
  for (let k = -PCSS.search; k <= PCSS.search; k++) { const j = i + k; if (j >= 0 && j < map.res && map.depth[j] < d - BIAS) { sum += map.depth[j]; n++; } }
  const r = n ? Math.min(PCSS.maxRadius, Math.round(penumbraWidth(d, sum / n, PCSS.lightSize) / map.w)) : 0;
  return { lit, r };
}

export default {
  id: 'shadow-pcf',
  keys: [],
  frames: 220,
  panelW: W,
  variants: [
    { label: '하드', color: D.C.off, params: { mode: 'hard', note: '비교 1번: 경계가 칼같이 끊김' } },
    { label: 'PCF', color: D.C.info, params: { mode: 'pcf', note: '이웃 5칸 평균: 어디나 같은 폭으로 흐림' } },
    { label: 'PCSS', color: D.C.on, params: { mode: 'pcss', note: '물체에서 멀수록 더 넓게 흐림' } },
  ],
  init: () => ({ f: 0, probeX: 60 }),
  update(s, inp, { frame }) {
    s.f = frame;
    // 탐침은 기둥 그림자 경계를 밑동 쪽에서 끝 쪽으로 따라간다
    const t = Math.min(1, frame / 200);
    s.probeX = Math.round(46 + t * 96);
  },
  draw(ctx, s, { params }) {
    scene(ctx);
    sun(ctx, 20, 44, 6);
    const { mode } = params;
    shadeGrid(ctx, (x, y) => {
      if (y >= GROUND - 2) return 1 - sample(mode, x, GROUND).lit;
      return (1 - sample(mode, x, y).lit) * 0.5;
    }, { x1: W, y0: 50, cell: 2, max: 0.7, levels: 6 });
    box(ctx, pole, '#6b7385');
    box(ctx, crate, '#8a6a4a');
    D.text(ctx, params.note, W / 2, 30, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.78)', align: 'center' });
    // 탐침의 깊이 비교 칸들
    const px = s.probeX, { lit, r } = sample(mode, px, GROUND);
    const n = 2 * r + 1, sz = 5, bx = Math.round(W / 2 - (n * (sz + 1)) / 2);
    for (let k = -r; k <= r; k++) {
      ctx.fillStyle = shadowLit(map, px, GROUND, BIAS, k) ? '#ffd34d' : '#3a4258';
      ctx.fillRect(bx + (k + r) * (sz + 1), 44, sz, sz);
    }
    const nLit = Math.round(lit * n);
    D.text(ctx, `비교 ${n}번 중 ${nLit}번 빛 → 밝기 ${Math.round(lit * 100)}%`, W / 2, 58, { size: 8, color: D.C.ink, bg: 'rgba(255,255,255,0.85)', align: 'center' });
    ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px, GROUND + 2); ctx.lineTo(px, GROUND + 10); ctx.stroke(); ctx.lineWidth = 1;
    ctx.fillStyle = D.C.accent; ctx.beginPath(); ctx.arc(px, GROUND, 3, 0, 7); ctx.fill();
    tag(ctx, '시뮬레이션', 172, W - 6);
  },
};
