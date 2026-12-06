// 블루 노이즈/디더링: 하늘 그라데이션을 같은 4색(2비트)으로 줄인다.
// OFF는 반올림만 해서 띠가 생기고, 백색 잡음 디더는 문턱을 무작위로 흔들어 점이 뭉치고 비며,
// 블루 노이즈 디더(void-and-cluster로 만든 16x16 순위표)는 점이 고르게 퍼진다.
// 오른쪽 막대: 줄마다 "5x5로 흐려 본 값"이 원래 그라데이션과 얼마나 다른지 (멀리서 볼 때의 오차).
import * as D from '../src/engine/draw.js';
import * as P from '../src/engine/cam-c-px.js';
import { blueNoise, dither } from '../src/core/cam-c.js';

const PW = 214, W = 40, H = 30, S = 4, OX = 8, OY = 24, GX = OX + W * S + 6, GW = PW - GX - 6;
const C0 = [0.12, 0.16, 0.36], C1 = [1, 0.7, 0.42];
const BN = blueNoise(16, 3);
const grad = (y) => 0.02 + 0.96 * (y + 0.5) / H;

let cache = {};
function build(mode) {
  if (cache[mode]) return cache[mode];
  const q = new Float32Array(W * H), rgb = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = dither(grad(y), x, y, mode, BN);
    q[y * W + x] = v;
    for (let c = 0; c < 3; c++) rgb[(y * W + x) * 3 + c] = C0[c] + (C1[c] - C0[c]) * v;
  }
  // 줄마다 5x5 흐림 값과 원래 값의 평균 차이
  const rowErr = [];
  let all = 0;
  for (let y = 0; y < H; y++) {
    let e = 0, k = 0;
    for (let x = 2; x < W - 2; x++) {
      let s = 0, n = 0;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
        const yy = y + j;
        if (yy < 0 || yy >= H) continue;
        s += q[yy * W + x + i]; n++;
      }
      e += Math.abs(s / n - grad(y)); k++;
    }
    rowErr.push(e / k); all += e / k;
  }
  cache[mode] = { rgb, rowErr, err: (all / H) * 100 };
  return cache[mode];
}

export default {
  id: 'cam-blue-noise',
  keys: [],
  frames: 150,
  panelW: PW,
  variants: [
    { label: 'OFF', sub: '반올림만 (띠)', params: { mode: 'none' } },
    { label: '백색', color: '#d97706', sub: '백색 잡음 디더', params: { mode: 'white' } },
    { label: 'ON', sub: '블루 노이즈 디더', params: { mode: 'blue' } },
  ],
  init: ({ params }) => ({ scan: 0, data: build(params.mode) }),
  update(s, inp, { frame }) { s.scan = Math.floor(frame / 5) % H; },
  trace: (s) => ({ scan: s.scan, err: +s.data.err.toFixed(1) }),
  draw(ctx, s, { index }) {
    const d = s.data;
    P.panelBg(ctx, PW);
    P.drawBuf(ctx, `bn${index}`, W, H, d.rgb, OX, OY, S, 255);
    P.frameRect(ctx, OX, OY, W * S, H * S);
    // 오차 막대 (0 ~ 0.15)
    ctx.fillStyle = '#11151c'; ctx.fillRect(GX, OY, GW, H * S);
    d.rowErr.forEach((e, y) => {
      ctx.fillStyle = y === s.scan ? D.C.accent : e > 0.03 ? D.C.off : D.C.on;
      ctx.fillRect(GX, OY + y * S + 1, Math.max(1, Math.min(1, e / 0.15) * GW), S - 2);
    });
    D.text(ctx, '흐려 본', GX + GW / 2, OY - 6, { size: 8, color: '#c9cfdb', align: 'center' });
    // 살펴보는 줄
    ctx.strokeStyle = D.C.accent; ctx.lineWidth = 1.5;
    ctx.strokeRect(OX - 1, OY + s.scan * S - 1, W * S + 2, S + 2);
    ctx.lineWidth = 1;
    P.card(ctx, '같은 4색 (2비트)', OX, 152, null);
    P.card(ctx, `흐려 본 오차 ${d.err.toFixed(1)}%`, OX, 170, d.err < 2);
    P.card(ctx, `이 줄 ${(d.rowErr[s.scan] * 100).toFixed(1)}%`, OX + 108, 170, d.rowErr[s.scan] < 0.03);
  },
};
