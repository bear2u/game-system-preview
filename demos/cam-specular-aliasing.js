// 스펙큘러 앨리어싱: 반짝이는 금속 바닥의 굴곡이 먼 쪽에서는 한 칸보다 촘촘하다(파장 0.7칸).
// 카메라가 프레임마다 0.13칸씩 옆으로 움직일 때, OFF는 칸 가운데 법선 하나로 좁은 하이라이트(n=300)를 계산해
// 하이라이트가 켜졌다 꺼졌다 한다. ON은 칸 안 법선 분산만큼 하이라이트를 넓힌다(Toksvig).
import * as D from '../src/engine/draw.js';
import * as P from '../src/engine/cam-c-px.js';
import { specPixel } from '../src/core/cam-c.js';

const W = 64, H = 20, TOP = 4, S = 4, OX = 32, OY = 30;
const A = 0.4, N = 300, SPEED = 0.13, GAIN = 3; // GAIN: 두 패널 같은 노출
const TRACK = { x: 31, y: 6 }; // 그래프로 따라가는 칸 (먼 쪽)
// 줄마다 굴곡 파장: 먼 쪽(위) 0.7칸 → 가까운 쪽(아래) 4칸
const lambdaOf = (y) => 0.7 * Math.pow(4 / 0.7, (y - TOP) / (H - 1 - TOP));
const BASE = [0.22, 0.27, 0.36], HI = [1, 0.96, 0.86];

function render(s, mode) {
  const rgb = s.rgb, spec = s.spec;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x;
    if (y < TOP) { rgb.set([0.1, 0.12, 0.17], p * 3); continue; }
    const thetaH = 1.6 * (x - 32) / 32; // 하이라이트는 가운데 띠에만 생긴다
    const v = Math.min(1, GAIN * specPixel(x + s.cam, A, lambdaOf(y), thetaH, N, mode));
    spec[p] = v;
    for (let c = 0; c < 3; c++) rgb[p * 3 + c] = BASE[c] + (HI[c] - BASE[c]) * v;
  }
}

export default {
  id: 'cam-specular-aliasing',
  keys: ['right'],
  frames: 140,
  variants: [
    { label: 'OFF', sub: '칸 가운데 법선 하나로 계산', params: { mode: 'point' } },
    { label: 'ON', sub: '칸 안 법선 분산만큼 하이라이트를 넓힘', params: { mode: 'toksvig' } },
  ],
  input: (f) => ({ right: f >= 10 }),
  init: ({ params }) => {
    const s = { cam: 0, rgb: new Float32Array(W * H * 3), spec: new Float32Array(W * H), prev: new Float32Array(W * H), hist: [], change: 0, pops: 0, sum: 0, n: 0 };
    render(s, params.mode);
    s.prev.set(s.spec);
    return s;
  },
  update(s, inp, { params }) {
    if (inp.right) s.cam += SPEED;
    render(s, params.mode);
    // 먼 쪽 절반(위 8줄)에서 프레임 사이 밝기 변화
    let d = 0, k = 0, pops = 0;
    for (let y = TOP; y < TOP + 8; y++) for (let x = 0; x < W; x++) {
      const p = y * W + x;
      const dv = Math.abs(s.spec[p] - s.prev[p]);
      d += dv; k++;
      if (dv > 0.2) pops++;
    }
    s.prev.set(s.spec);
    s.change = d / k;
    s.pops = pops;
    if (inp.right) { s.sum += s.change; s.n++; }
    s.hist.push(s.spec[TRACK.y * W + TRACK.x]);
    if (s.hist.length > 100) s.hist.shift();
  },
  trace: (s) => ({ cam: +s.cam.toFixed(2), change: +(s.change * 255).toFixed(1), pops: s.pops }),
  draw(ctx, s, { params, index }) {
    P.panelBg(ctx, 320);
    P.drawBuf(ctx, `spec${index}`, W, H, s.rgb, OX, OY, S, 12);
    P.frameRect(ctx, OX, OY, W * S, H * S);
    D.text(ctx, '먼 쪽 (굴곡 0.7칸)', OX + W * S - 4, OY + TOP * S + 8, { size: 8, color: D.C.white, bg: 'rgba(0,0,0,0.55)', align: 'right' });
    D.text(ctx, '가까운 쪽 (굴곡 4칸)', OX + W * S - 4, OY + H * S - 8, { size: 8, color: D.C.white, bg: 'rgba(0,0,0,0.55)', align: 'right' });
    // 따라가는 칸 표시
    ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2;
    ctx.strokeRect(OX + TRACK.x * S - 1, OY + TRACK.y * S - 1, S + 2, S + 2);
    ctx.lineWidth = 1;
    // 그 칸의 밝기 그래프 (최근 100프레임)
    const gx = OX, gy = 124, gw = 140, gh = 30;
    ctx.fillStyle = '#11151c'; ctx.fillRect(gx, gy, gw, gh);
    ctx.strokeStyle = D.C.accent; ctx.lineWidth = 1.5;
    ctx.beginPath();
    s.hist.forEach((v, i) => {
      const x = gx + (i / 99) * gw, y = gy + gh - 2 - v * (gh - 4);
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    });
    ctx.stroke(); ctx.lineWidth = 1;
    D.text(ctx, '노란 칸 밝기', gx + 3, gy + 6, { size: 8, color: '#c9cfdb' });
    const avg = s.n ? (s.sum / s.n) * 255 : 0;
    P.card(ctx, `밝기 변화 ${avg.toFixed(1)}/255`, gx + gw + 8, 130, avg < 4);
    P.card(ctx, `번쩍인 칸 ${s.pops}`, gx + gw + 8, 150, s.pops < 3);
    P.tag(ctx, '(시뮬레이션)', 320, 12);
  },
};
