import * as D from '../src/engine/draw.js';
import { panel, ball, tag, card, lightMarker, frontOrbit, steppedAngle, ballNormal } from '../src/engine/mat-a-draw.js';
import { anisoSpec, norm, dot } from '../src/core/mat-a.js';

// 솔질한 금속 공. 결(솔질 자국)은 위도선처럼 가로로 감겨 있다(t = 수평 접선).
// OFF: 어느 방향이든 거칠기 0.4. ON: 결 방향 0.2, 결을 가로지르는 방향 0.7.
const CX = 100, CY = 96, RES = 40, S = 2;
const STEEL = [0.85, 0.87, 0.9], LI = 1.5;
const HOLD = 20, SPOTS = 10;
const lightAt = (f) => frontOrbit(steppedAngle(f, HOLD, SPOTS, Math.PI / 2), 0.75);
const V = [0, 0, 1];
const tangent = (n) => norm([n[2], 0, -n[0]]);
const ROUGH = { off: [0.4, 0.4], on: [0.2, 0.7] };
// 결 무늬: 가로줄마다 반사율이 조금씩 다르다(두 패널 같음)
const grain = (py) => 0.9 + ((py * 7919) % 5) * 0.025;
function spec(n, l, on, py) {
  const [rt, rb] = on ? ROUGH.on : ROUGH.off;
  const nl = Math.max(0, dot(n, l));
  return STEEL.map((f0) => anisoSpec(n, tangent(n), V, l, rt, rb, f0 * grain(py)) * nl * LI + f0 * 0.06);
}
// 하이라이트 크기: 가장 밝은 값의 절반이 넘는 픽셀들의 가로·세로 폭(칸)
function size(l, on) {
  const pts = []; let max = 0;
  for (let y = 0; y < RES; y++) for (let x = 0; x < RES; x++) {
    const n = ballNormal(x, y, RES);
    if (!n) continue;
    const b = spec(n, l, on, 0)[1];
    pts.push([x, y, b]); if (b > max) max = b;
  }
  const hot = pts.filter((p) => p[2] > max / 2);
  const xs = hot.map((p) => p[0]), ys = hot.map((p) => p[1]);
  return { w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1 };
}

export default {
  id: 'mat-anisotropy',
  keys: [],
  frames: HOLD * SPOTS,
  variants: [
    { label: 'OFF', sub: '등방성: 둥근 하이라이트', params: { on: false } },
    { label: 'ON', sub: '이방성: 결 따라 다른 거칠기', params: { on: true } },
  ],
  init: ({ params }) => { const l = lightAt(0); return { l, sz: size(l, params.on) }; },
  update(s, inp, { frame, params }) { s.l = lightAt(frame); s.sz = size(s.l, params.on); },
  trace: (s) => s.sz,
  draw(ctx, s, { params }) {
    panel(ctx);
    ball(ctx, CX, CY, RES, S, (n, v, x, y) => spec(n, s.l, params.on, y), 20);
    lightMarker(ctx, CX, CY, RES + 10, s.l);
    // 결 방향 표시
    ctx.strokeStyle = '#c9cfdb'; ctx.lineWidth = 1;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(CX, CY + i * 14, Math.sqrt(1600 - (i * 14) ** 2) - 0.5, 4, 0, 0.15, Math.PI - 0.15); ctx.stroke(); }
    const tx = 238;
    D.text(ctx, '흰 선: 솔질 결(가로)', tx, 60, { size: 9, color: '#c9cfdb', align: 'center' });
    card(ctx, `하이라이트 가로 ${s.sz.w}칸 · 세로 ${s.sz.h}칸`, tx, 84, params.on ? D.C.on : D.C.off);
    card(ctx, params.on ? '결을 가로질러 세로로 길쭉' : '가로세로 같음', tx, 106, 'rgba(27,31,39,0.8)');
    tag(ctx, '개념 · 칸: 가장 밝은 값의 절반 넘는 범위(공 지름 40칸)', 320, 172);
  },
};
