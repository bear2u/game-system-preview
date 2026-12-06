import * as D from '../src/engine/draw.js';
import { panel, pixels, tag, card, sun } from '../src/engine/mat-a-draw.js';
import { transmit, lambert, dot, norm } from '../src/core/mat-a.js';

// 나뭇잎 한 장을 앞에서 본다(2D 시뮬레이션). 해가 잎 앞쪽에서 잎 뒤쪽으로 넘어간다.
// OFF: 앞에서 받은 빛만(뒤로 가면 잎이 검게). ON: 뒤에서 온 빛이 잎을 스며 나온다(얇은 잎살은 밝고, 두꺼운 잎맥은 어둡게).
const W = 72, H = 44, S = 2, X0 = 88, Y0 = 46;
const LEAF = [0.25, 0.5, 0.12], SUNC = [1.6, 1.5, 1.2];
const N = [0, 0, 1];
// 잎 모양과 두께(잎살 1, 잎맥 3~4) — 칸 좌표
function thickness(x, y) {
  const u = (x - 4) / (W - 8), v = (y - H / 2) / (H / 2 - 2); // u: 잎자루 0 → 끝 1
  if (u < 0 || u > 1) return 0;
  const half = Math.sin(Math.PI * Math.pow(u, 0.8)) * 0.95;
  if (Math.abs(v) > half) return 0;
  if (Math.abs(v) < 0.07) return 4; // 가운데 잎맥
  const side = (u * 6 + Math.abs(v) * 2.2) % 1; // 곁맥(비스듬히)
  return side < 0.12 ? 3 : 1;
}
const T = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) T.push(thickness(x, y));
const HOLD = 22, DEGS = [20, 60, 100, 140, 160, 140, 100, 60];
// 해: 수평으로 잎 둘레를 돈다(0도 = 눈 쪽, 180도 = 잎 바로 뒤)
const sunAt = (f) => { const a = DEGS[Math.floor(f / HOLD) % DEGS.length] * Math.PI / 180; return norm([Math.sin(a), 0.35, Math.cos(a)]); };
function leafColor(i, l, on) {
  const t = T[i];
  if (!t) return null;
  const front = lambert(dot(N, l));
  const tr = on ? transmit(N, l, t) : [0, 0, 0];
  return LEAF.map((a, c) => a * (front * SUNC[c] + 0.08) + (on ? tr[c] * SUNC[c] * 0.55 : 0));
}
// 잎살과 잎맥의 평균 밝기(0~100)
function measure(l, on) {
  let thin = 0, nt = 0, vein = 0, nv = 0;
  for (let i = 0; i < T.length; i++) {
    if (!T[i]) continue;
    const c = leafColor(i, l, on), b = (c[0] + c[1] + c[2]) / 3 * 100;
    if (T[i] === 1) { thin += b; nt++; } else { vein += b; nv++; }
  }
  return { thin: Math.round(thin / nt), vein: Math.round(vein / nv) };
}

export default {
  id: 'mat-translucency',
  keys: [],
  frames: HOLD * DEGS.length,
  variants: [
    { label: 'OFF', sub: '앞에서 받은 빛만', params: { on: false } },
    { label: 'ON', sub: '투과: 뒤의 빛이 잎을 스며 나옴', params: { on: true } },
  ],
  init: ({ params }) => { const l = sunAt(0); return { l, m: measure(l, params.on) }; },
  update(s, inp, { frame, params }) { s.l = sunAt(frame); s.m = measure(s.l, params.on); },
  trace: (s) => ({ lz: +s.l[2].toFixed(2), ...s.m }),
  draw(ctx, s, { params }) {
    panel(ctx, 320, '#2b3a4a');
    const behind = s.l[2] < 0;
    const sx = 160 + s.l[0] * 120, sy = 40;
    if (behind) sun(ctx, sx, sy, '#c9a63a', 6); // 잎 뒤의 해(어둡게)
    // 잎자루
    ctx.fillStyle = '#3d5a2a'; ctx.fillRect(X0 - 18, Y0 + H - 2, 28, 4);
    pixels(ctx, X0, Y0, W, H, S, (x, y) => leafColor(y * W + x, s.l, params.on), 16);
    if (!behind) sun(ctx, sx, sy, '#ffd84d', 7);
    D.text(ctx, behind ? '해: 잎 뒤' : '해: 잎 앞', sx, sy + 14, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.8)', align: 'center' });
    card(ctx, `잎살 밝기 ${s.m.thin} · 잎맥 ${s.m.vein}`, 160, 150, params.on ? D.C.on : D.C.off);
    tag(ctx, '(시뮬레이션) 2D 잎 · 두께: 잎살 1, 잎맥 3~4', 320, 172);
  },
};
