import { rasterLeaves, leafAlpha, diffPixels } from '../src/core/geo.js';
import * as D from '../src/engine/draw.js';
import { card, blitRGB } from '../src/engine/geo-ui.js';

const W = 64, H = 40, S = 3, OX = 6, OY = 24;
const SWAP = 130;
const LEAVES = [
  { name: '먼 잎', z: 3, color: [0.2, 0.45, 0.18], cx: 22, cy: 17, rx: 15, ry: 7, rot: -0.5 },
  { name: '중간', z: 2, color: [0.35, 0.62, 0.22], cx: 34, cy: 22, rx: 15, ry: 7, rot: 0.35 },
  { name: '가까운 잎', z: 1, color: [0.55, 0.8, 0.3], cx: 42, cy: 17, rx: 14, ry: 7, rot: -0.15 },
];
const sky = (x, y) => (x + y * 0.6) % 22 < 3 ? [0.55, 0.38, 0.25] : [0.72 + y * 0.005, 0.86 + y * 0.003, 0.98];

function layersAt(frame) {
  return LEAVES.map((L, i) => {
    const leaf = { ...L, rot: L.rot + Math.sin(frame * 0.05 + i * 1.7) * 0.12, soft: 5 };
    return { ...leaf, alphaAt: (x, y) => leafAlpha(x, y, leaf) };
  });
}

export default {
  id: 'geo-alpha-test-blend',
  keys: ['순서 바꿈'],
  frames: 260,
  variants: [
    { label: 'A', color: D.C.info, sub: '알파 테스트: 0.5 기준으로 잘라냄', params: { mode: 'test' } },
    { label: 'B', color: '#8e4ec6', sub: '알파 블렌딩: 배경과 섞음', params: { mode: 'blend' } },
  ],
  input: (f) => ({ '순서 바꿈': f >= SWAP && f < SWAP + 10 }),
  init: () => ({ swapped: false, prev: false }),
  update(s, inp) {
    const k = inp['순서 바꿈'];
    if (k && !s.prev) s.swapped = !s.swapped;
    s.prev = k;
  },
  draw(ctx, s, { frame, params }) {
    ctx.fillStyle = '#eef1f5'; ctx.fillRect(0, 0, 320, 180);
    const layers = layersAt(frame);
    const backToFront = [...layers].sort((a, b) => b.z - a.z);
    const order = s.swapped ? [...backToFront].reverse() : backToFront;
    const opts = { w: W, h: H, bg: sky, mode: params.mode, cutoff: 0.5 };
    const img = rasterLeaves(order, opts);
    const broken = diffPixels(img, rasterLeaves(backToFront, opts), 0.04);
    blitRGB(ctx, img.color, W, H, OX, OY, S);
    ctx.strokeStyle = D.C.ink; ctx.strokeRect(OX - 0.5, OY - 0.5, W * S + 1, H * S + 1);
    // 반투명하게 섞인 가장자리 픽셀 수
    let soft = 0;
    if (params.mode === 'blend') for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (layers.some((L) => { const a = L.alphaAt(x, y); return a > 0.02 && a < 0.98; })) soft++;
    // 오른쪽: 그린 순서
    const RX = 206;
    D.text(ctx, '그린 순서', RX, 32, { size: 9, color: '#4a5568' });
    order.forEach((L, n) => D.text(ctx, `${n + 1}. ${L.name} (z${L.z})`, RX, 48 + n * 15, { size: 9, color: D.C.white, bg: `rgb(${L.color.map((v) => Math.round(v * 200)).join(',')})` }));
    D.text(ctx, s.swapped ? '가까운 것부터 (틀린 순서)' : '먼 것부터 (정렬됨)', RX, 98, { size: 9, color: D.C.white, bg: s.swapped ? D.C.off : D.C.on });
    D.text(ctx, '테두리 알파: 1→0 (5칸)', RX, 116, { size: 8, color: '#4a5568' });
    D.text(ctx, '1칸 = 3x3 화면 픽셀', RX, 128, { size: 8, color: '#4a5568' });
    card(ctx, params.mode === 'test' ? '가장자리 섞인 픽셀 0개 (계단)' : `가장자리 섞인 픽셀 ${soft}개 (부드러움)`, 6, 155, params.mode === 'blend');
    card(ctx, `순서 탓에 틀린 픽셀 ${broken}개`, 6, 170, broken === 0);
  },
};
