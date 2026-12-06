import { rasterLeaves, leafAlpha, diffPixels, coverageMask, SAMPLES } from '../src/core/geo.js';
import * as D from '../src/engine/draw.js';
import { card, tag, blitRGB } from '../src/engine/geo-ui.js';

const W = 40, H = 30, S = 4, OX = 6, OY = 24;
const SWAP = 110;
const LEAVES = [
  { name: '먼 잎', z: 2, color: [0.22, 0.48, 0.2], cx: 15, cy: 13, rx: 12, ry: 6.5, rot: -0.5, soft: 4 },
  { name: '가까운 잎', z: 1, color: [0.6, 0.85, 0.32], cx: 25, cy: 17, rx: 12, ry: 6.5, rot: 0.3, soft: 4 },
].map((L) => ({ ...L, alphaAt: (x, y) => leafAlpha(x, y, L) }));
const sky = (x, y) => [0.74 + y * 0.006, 0.87 + y * 0.003, 0.98];
const ZOOM = { x: 21, y: 21, w: 5, h: 3, cell: 22, ox: 186, oy: 30 }; // 확대할 픽셀 영역(가까운 잎 아래 테두리)
// 2x2 회전 격자 표본 자리(픽셀 안 0..1)
const SPOS = [[0.375, 0.125], [0.875, 0.375], [0.125, 0.625], [0.625, 0.875]];
const css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;

export default {
  id: 'geo-alpha-coverage',
  keys: ['순서 바꿈'],
  frames: 220,
  variants: [
    { label: '개념', color: D.C.off, sub: '알파 테스트: 픽셀째 있음/없음', params: { mode: 'test' } },
    { label: '개념', color: D.C.on, sub: '알파 투 커버리지: 표본 4개 중 일부', params: { mode: 'a2c' } },
  ],
  input: (f) => ({ '순서 바꿈': f >= SWAP && f < SWAP + 10 }),
  init: () => ({ swapped: false, prev: false, cache: {} }),
  update(s, inp) {
    const k = inp['순서 바꿈'];
    if (k && !s.prev) s.swapped = !s.swapped;
    s.prev = k;
  },
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#eef1f5'; ctx.fillRect(0, 0, 320, 180);
    const order = s.swapped ? [LEAVES[1], LEAVES[0]] : [LEAVES[0], LEAVES[1]];
    const key = `${params.mode}${s.swapped}`;
    if (!s.cache[key]) {
      const opts = { w: W, h: H, bg: sky, mode: params.mode, cutoff: 0.5 };
      const img = rasterLeaves(order, opts);
      const ref = rasterLeaves([LEAVES[0], LEAVES[1]], opts);
      const levels = new Set();
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const a = LEAVES[1].alphaAt(x, y);
        if (a > 0) levels.add(params.mode === 'a2c' ? coverageMask(a, x, y).filter(Boolean).length : a >= 0.5 ? 1 : 0);
      }
      s.cache[key] = { img, broken: diffPixels(img, ref, 0.04), levels: levels.size };
    }
    const { img, broken, levels } = s.cache[key];
    blitRGB(ctx, img.color, W, H, OX, OY, S);
    ctx.strokeStyle = D.C.ink; ctx.strokeRect(OX - 0.5, OY - 0.5, W * S + 1, H * S + 1);
    // 확대 영역 표시
    ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2;
    ctx.strokeRect(OX + ZOOM.x * S, OY + ZOOM.y * S, ZOOM.w * S, ZOOM.h * S);
    const z = ZOOM;
    ctx.beginPath(); ctx.moveTo(OX + (z.x + z.w) * S, OY + z.y * S); ctx.lineTo(z.ox, z.oy); ctx.stroke(); ctx.lineWidth = 1;
    // 확대: 픽셀 칸(최종 색) + 표본 점
    for (let yy = 0; yy < z.h; yy++) for (let xx = 0; xx < z.w; xx++) {
      const x = z.x + xx, y = z.y + yy, i = y * W + x;
      const px = z.ox + xx * z.cell, py = z.oy + yy * z.cell;
      ctx.fillStyle = css(Array.from(img.color.slice(i * 3, i * 3 + 3)));
      ctx.fillRect(px, py, z.cell, z.cell);
      ctx.strokeStyle = 'rgba(27,31,39,0.5)'; ctx.strokeRect(px + 0.5, py + 0.5, z.cell - 1, z.cell - 1);
      if (params.mode === 'a2c') for (let j = 0; j < SAMPLES; j++) {
        const sc = img.samples.slice((i * SAMPLES + j) * 3, (i * SAMPLES + j) * 3 + 3);
        ctx.fillStyle = css(Array.from(sc)); ctx.strokeStyle = D.C.ink;
        ctx.beginPath(); ctx.arc(px + SPOS[j][0] * z.cell, py + SPOS[j][1] * z.cell, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
    D.text(ctx, params.mode === 'a2c' ? '점 = 표본, 칸 = 표본 평균' : '칸 = 픽셀 하나(통째로)', z.ox, z.oy + z.h * z.cell + 10, { size: 8, color: '#4a5568' });
    D.text(ctx, `그린 순서: ${order.map((L) => L.name).join(' → ')}`, z.ox - 6, 120, { size: 8, color: D.C.white, bg: s.swapped ? D.C.off : 'rgba(27,31,39,0.75)' });
    card(ctx, params.mode === 'a2c' ? `테두리 색 단계 ${levels}개 (덮은 표본 0~4개)` : `테두리 색 단계 ${levels}개 (있음/없음)`, 6, 155, params.mode === 'a2c');
    card(ctx, `순서 탓에 틀린 픽셀 ${broken}개`, 6, 170, broken === 0);
    tag(ctx, '개념 · 4x MSAA', 320, 172);
  },
};
