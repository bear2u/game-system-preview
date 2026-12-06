import * as D from '../src/engine/draw.js';
import { panel, ball, tag, card, lightMarker, sideOrbit, ballNormal } from '../src/engine/mat-a-draw.js';
import { sheen, dot } from '../src/core/mat-a.js';

// 보라색 벨벳 공. 빛이 공 둘레를 수평으로 돈다(앞 → 옆 → 뒤). OFF는 확산광만, ON은 천의 잔털이 되돌려 보내는 쉰을 더한다.
const CX = 100, CY = 96, RES = 40, S = 2;
const BASE = [0.2, 0.035, 0.28], SHEEN = [1.3, 1.0, 1.4], SHEEN_R = 0.4, LI = 1.8;
// 빛이 왼쪽 옆(-100도) ↔ 오른쪽 옆(100도)을 오간다. 0도 = 눈 쪽 정면
const HOLD = 18, DEGS = [-100, -70, -40, -10, 20, 50, 80, 100, 70, 40, 10, -20, -50];
const lightAt = (f) => sideOrbit(DEGS[Math.floor(f / HOLD) % DEGS.length] * Math.PI / 180, 0.25);
const V = [0, 0, 1];
function shade(n, l, on) {
  const nl = Math.max(0, dot(n, l));
  const sh = on ? sheen(n, V, l, SHEEN_R) * nl * LI : 0;
  return BASE.map((a, i) => a * (nl * LI + 0.1) + SHEEN[i] * sh);
}
const lum = (c) => 0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2];
// 가장자리 띠(반지름 85~100%)와 가운데(0~40%)의 평균 밝기
function rimRatio(l, on) {
  let rim = 0, nr = 0, mid = 0, nm = 0;
  for (let y = 0; y < RES; y += 2) for (let x = 0; x < RES; x += 2) {
    const n = ballNormal(x, y, RES);
    if (!n) continue;
    const d = Math.hypot(n[0], n[1]), b = lum(shade(n, l, on));
    if (d > 0.85) { rim += b; nr++; } else if (d < 0.4) { mid += b; nm++; }
  }
  return { rim: rim / nr, mid: mid / nm };
}

export default {
  id: 'mat-sheen',
  keys: [],
  frames: HOLD * DEGS.length,
  variants: [
    { label: 'OFF', sub: '확산광만: 매끈한 고무 같음', params: { on: false } },
    { label: 'ON', sub: '쉰: 가장자리가 보송하게 빛남', params: { on: true } },
  ],
  init: ({ params }) => { const l = lightAt(0); return { l, m: rimRatio(l, params.on) }; },
  update(s, inp, { frame, params }) { s.l = lightAt(frame); s.m = rimRatio(s.l, params.on); },
  trace: (s) => ({ lz: +s.l[2].toFixed(2), rim: +(s.m.rim * 100).toFixed(0), mid: +(s.m.mid * 100).toFixed(0) }),
  draw(ctx, s, { params }) {
    panel(ctx);
    ball(ctx, CX, CY, RES, S, (n) => shade(n, s.l, params.on), 20);
    lightMarker(ctx, CX, CY, RES + 10, s.l);
    const tx = 238;
    card(ctx, `가장자리 밝기 ${Math.round(s.m.rim * 100)}`, tx, 74, params.on ? D.C.on : D.C.off);
    card(ctx, `가운데 밝기 ${Math.round(s.m.mid * 100)}`, tx, 96, D.C.info);
    D.text(ctx, `빛: 눈 쪽에서 ${Math.round(Math.acos(Math.max(-1, Math.min(1, s.l[2] / Math.hypot(s.l[0], s.l[2])))) * 180 / Math.PI)}도 옆`, tx, 118, { size: 9, color: '#c9cfdb', align: 'center' });
    tag(ctx, '개념 · 가장자리: 반지름 85% 밖 평균', 320, 172);
  },
};
