// 밉 매핑: 원근 바닥의 체크무늬(8텍셀 텍스처, 칸 4텍셀)를 앞으로 걸어가며 본다.
// OFF는 언제나 원본 텍스처에서 칸 가운데 한 점을 읽어, 한 칸이 텍셀 수십 개를 덮는 먼 쪽이 모아레로 지글거린다.
// ON은 칸이 덮는 텍셀 수의 log2로 밉 레벨(2x2 평균으로 줄인 그림)을 골라 읽는다(삼선형).
import * as D from '../src/engine/draw.js';
import * as P from '../src/engine/cam-c-px.js';
import { buildMips, makeTexture, floorPixel, floorFootprint, mipLevel } from '../src/core/cam-c.js';

const W = 64, H = 32, S = 4, OX = 8, OY = 24, FAR = 10;
const VIEW = { w: W, horizon: 2, f: 48, h: 1.2, T: 8, camX: 0.3, camZ: 0 };
const SPEED = 0.025;
const LO = [0.16, 0.45, 0.5], HI = [0.98, 0.93, 0.8], SKY = [0.55, 0.78, 0.95];
const MIPS = buildMips(makeTexture(8, (u, v) => (Math.floor(u / 4) + Math.floor(v / 4)) % 2));
const LEVEL_ROWS = [3, 7, 12, 20, 30];

function render(s, mode) {
  const view = { ...VIEW, camZ: s.camZ };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x;
    if (y < VIEW.horizon) { s.rgb.set(SKY, p * 3); s.val[p] = -1; continue; }
    const v = floorPixel(MIPS, x, y, view, mode);
    s.val[p] = v;
    for (let c = 0; c < 3; c++) s.rgb[p * 3 + c] = LO[c] + (HI[c] - LO[c]) * v;
  }
  // 먼 쪽 줄의 정답(칸 안 128점 평균)과 차이
  let e = 0, k = 0;
  for (let y = VIEW.horizon; y < FAR; y++) for (let x = 0; x < W; x += 2) {
    e += Math.abs(s.val[y * W + x] - floorPixel(MIPS, x, y, view, 'reference')); k++;
  }
  s.err = e / k;
}

export default {
  id: 'cam-mipmap',
  keys: ['up'],
  frames: 170,
  variants: [
    { label: 'OFF', sub: '밉 없음: 원본에서 한 점', params: { mode: 'none' } },
    { label: 'ON', sub: '밉 매핑: 덮는 텍셀 수로 레벨 선택', params: { mode: 'mip' } },
  ],
  input: (f) => ({ up: f >= 10 }),
  init: ({ params }) => {
    const s = { camZ: 0, rgb: new Float32Array(W * H * 3), val: new Float32Array(W * H), prev: new Float32Array(W * H), err: 0, change: 0, sumC: 0, sumE: 0, n: 0 };
    render(s, params.mode);
    s.prev.set(s.val);
    return s;
  },
  update(s, inp, { params }) {
    if (inp.up) s.camZ += SPEED;
    render(s, params.mode);
    let d = 0, k = 0;
    for (let y = VIEW.horizon; y < FAR; y++) for (let x = 0; x < W; x++) { const p = y * W + x; d += Math.abs(s.val[p] - s.prev[p]); k++; }
    s.prev.set(s.val);
    s.change = d / k;
    if (inp.up) { s.sumC += s.change; s.sumE += s.err; s.n++; }
  },
  trace: (s) => ({ z: +s.camZ.toFixed(2), change: +(s.change * 255).toFixed(1), err: +(s.err * 100).toFixed(1) }),
  draw(ctx, s, { params, index }) {
    P.panelBg(ctx, 320);
    P.drawBuf(ctx, `mip${index}`, W, H, s.rgb, OX, OY, S, 16);
    P.frameRect(ctx, OX, OY, W * S, H * S);
    // 먼 쪽 영역 표시
    ctx.setLineDash([3, 3]); ctx.strokeStyle = D.C.accent; ctx.lineWidth = 1.5;
    ctx.strokeRect(OX + 1, OY + VIEW.horizon * S, W * S - 2, (FAR - VIEW.horizon) * S);
    ctx.setLineDash([]); ctx.lineWidth = 1;
    // 줄마다 고른 밉 레벨 (오른쪽 여백)
    const lx = OX + W * S + 6;
    D.text(ctx, '레벨', lx, OY + 2, { size: 8, color: '#8b93a7' });
    for (const y of LEVEL_ROWS) {
      const fp = floorFootprint(W / 2, y, { ...VIEW, camZ: s.camZ });
      const L = params.mode === 'mip' ? mipLevel(Math.max(fp.ds, fp.dt)) : 0;
      const shown = Math.min(3, L);
      D.text(ctx, `L${shown.toFixed(1)}`, lx, OY + y * S + 2, { size: 9, color: D.C.white, bg: params.mode === 'mip' ? D.C.info : '#5a6478' });
    }
    const n = s.n || 1;
    const ch = (s.sumC / n) * 255, er = (s.sumE / n) * 100;
    P.card(ctx, `먼 쪽 깜빡임 ${ch.toFixed(1)}/255`, OX, 166, ch < 8);
    P.card(ctx, `정답(평균)과 차이 ${er.toFixed(0)}%`, OX + 128, 166, er < 12);
  },
};
