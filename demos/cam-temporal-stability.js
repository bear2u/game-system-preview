// 시간적 안정성/깜빡임: 카메라도 장면도 멈춰 있다. 위쪽 막대 조명이 공중 상자 아래로 부드러운 그림자를 만든다.
// 그림자는 칸마다 조명 위 점 4개만 보고 계산하고, 그 점은 프레임마다 바뀐다.
// OFF는 그 결과를 그대로 보여 반그림자가 지글거리고, ON은 히스토리에 누적(1/16씩)해 차분하다.
import * as D from '../src/engine/draw.js';
import * as P from '../src/engine/cam-c-px.js';
import { makeFrame, setColor, softShadow, temporalStep, startHistory } from '../src/core/cam-c.js';

const W = 64, H = 30, S = 4, OX = 32, OY = 26, FLOOR = 24, Q = 16;
const SH = { light: { x0: 24, x1: 40, y: -6 }, box: { x0: 24, x1: 40, y0: 12, y1: 16 }, k: 4 };
const TRACK = { x: 22, y: 25 };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const WALL = hex('#a9b8d6'), FLOORC = hex('#c9a27a'), CRATE = hex('#b0773f'), CRATE_D = hex('#7a4f26');

const isBox = (x, y) => x >= SH.box.x0 && x < SH.box.x1 && y >= SH.box.y0 && y < SH.box.y1;
function frameAt(f) {
  const fr = makeFrame(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (isBox(x, y)) { setColor(fr, x, y, (x + y) % 4 === 0 || y === SH.box.y0 ? CRATE_D : CRATE); continue; }
    const alb = y >= FLOOR ? FLOORC : WALL;
    const v = 0.3 + 0.7 * softShadow(x, y, f, SH);
    setColor(fr, x, y, alb.map((c) => c * v));
  }
  return fr;
}

function stats(s, rgb) {
  // 반그림자(정답 밝기가 0과 1 사이) 칸의 프레임 간 변화
  let d = 0, k = 0, pops = 0;
  for (const p of s.penumbra) {
    const v = rgb[p * 3 + 1];
    const dv = Math.abs(v - s.prev[p]);
    d += dv; k++;
    if (dv > 0.08) pops++;
    s.prev[p] = v;
  }
  return { change: d / Math.max(1, k), pops };
}

export default {
  id: 'cam-temporal-stability',
  keys: [],
  frames: 180,
  variants: [
    { label: 'OFF', sub: '매 프레임 새 표본 4개를 그대로', params: { accumulate: false } },
    { label: 'ON', sub: '표본을 시간에 누적 (1/16씩)', params: { accumulate: true } },
  ],
  init: ({ params }) => {
    const cur = frameAt(0);
    let hist = startHistory(cur);
    // 반그림자 칸 목록 (표본 64개로 본 가시성이 0과 1 사이)
    const penumbra = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = softShadow(x, y, 0, { ...SH, k: 64 });
      if (!isBox(x, y) && v > 0.02 && v < 0.98) penumbra.push(y * W + x);
    }
    if (params.accumulate) for (let f = 1; f < 32; f++) hist = temporalStep(hist, frameAt(f - 32), { alpha: 1 / 16 });
    const s = { hist, shown: params.accumulate ? hist.rgb : cur.rgb, penumbra, prev: new Float32Array(W * H), track: [], change: 0, pops: 0, sum: 0, n: 0 };
    stats(s, s.shown);
    return s;
  },
  update(s, inp, { frame, params }) {
    const cur = frameAt(frame);
    if (params.accumulate) { s.hist = temporalStep(s.hist, cur, { alpha: 1 / 16 }); s.shown = s.hist.rgb; } else s.shown = cur.rgb;
    const st = stats(s, s.shown);
    s.change = st.change; s.pops = st.pops;
    s.sum += st.change; s.n++;
    s.track.push(s.shown[(TRACK.y * W + TRACK.x) * 3 + 1]);
    if (s.track.length > 100) s.track.shift();
  },
  trace: (s) => ({ change: +(s.change * 255).toFixed(1), pops: s.pops }),
  draw(ctx, s, { index }) {
    P.panelBg(ctx, 320);
    // 막대 조명 (화면 위쪽 밖)
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(OX + SH.light.x0 * S, OY - 6, (SH.light.x1 - SH.light.x0) * S, 3);
    P.drawBuf(ctx, `ts${index}`, W, H, s.shown, OX, OY, S, Q);
    P.frameRect(ctx, OX, OY, W * S, H * S);
    ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2;
    ctx.strokeRect(OX + TRACK.x * S - 1, OY + TRACK.y * S - 1, S + 2, S + 2);
    ctx.lineWidth = 1;
    // 노란 칸 밝기 그래프
    const gx = 8, gy = 150, gw = 120, gh = 26;
    ctx.fillStyle = '#11151c'; ctx.fillRect(gx, gy, gw, gh);
    ctx.strokeStyle = D.C.accent; ctx.lineWidth = 1.5;
    ctx.beginPath();
    s.track.forEach((v, i) => {
      const x = gx + (i / 99) * gw, y = gy + gh - 2 - Math.min(1, v / 0.8) * (gh - 4);
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    });
    ctx.stroke(); ctx.lineWidth = 1;
    D.text(ctx, '노란 칸 밝기', gx + 3, gy + 6, { size: 8, color: '#c9cfdb' });
    const avg = s.n ? (s.sum / s.n) * 255 : 0;
    P.card(ctx, `반그림자 밝기 변화 ${avg.toFixed(1)}/255`, gx + gw + 8, 156, avg < 3);
    P.card(ctx, `번쩍인 칸 ${s.pops}/${s.penumbra.length}`, gx + gw + 8, 172, s.pops < 5);
    P.tag(ctx, '정지 장면 (시뮬레이션)', 320, 12);
  },
};
