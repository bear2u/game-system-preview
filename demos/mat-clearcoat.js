import * as D from '../src/engine/draw.js';
import { panel, ball, tag, card, arrow, lightMarker, frontOrbit, steppedAngle } from '../src/engine/mat-a-draw.js';
import { clearCoat, ggxSpec, ggxD, fresnel, norm, dot } from '../src/core/mat-a.js';

// 빨간 자동차 도장 공. 바탕층: 확산 빨강 + 거친 반사(거칠기 0.6). ON은 그 위에 투명 코팅(거칠기 0.22)을 한 겹 더.
const CX = 92, CY = 96, RES = 40, S = 2, R = RES;
const BASE = { rough: 0.6, f0: 0.04 }, COAT = { rough: 0.22, f0: 0.04 };
const RED = [0.42, 0.02, 0.02], LI = 1.6;
const HOLD = 20, SPOTS = 10;
const lightAt = (f) => frontOrbit(steppedAngle(f, HOLD, SPOTS, Math.PI * 0.75), 0.72);
// 주변(하늘/땅/창문) — 코팅은 이것을 맑게 비춘다
function env(r) {
  if (r[1] > 0.25 && r[1] < 0.8 && r[0] > -0.75 && r[0] < -0.1 && Math.abs(r[0] + 0.42) > 0.04) return [7, 7, 7.5]; // 창틀 있는 밝은 창문
  return r[1] > 0 ? [0.35, 0.45, 0.6] : [0.05, 0.045, 0.04];
}
const V = [0, 0, 1];
// 하이라이트 중심(법선 = 하프 벡터) 자리
const peakNormal = (l) => norm([l[0], l[1], l[2] + 1]);
// 하이라이트가 꼭대기 밝기의 절반으로 줄어드는 각도(도) — 하이라이트 반지름
function halfWidth(r) {
  const top = ggxD(1, r);
  for (let d = 0; d < 90; d += 0.1) if (ggxD(Math.cos(d * Math.PI / 180), r) < top / 2) return d;
  return 90;
}
const BASE_W = halfWidth(BASE.rough), COAT_W = halfWidth(COAT.rough);

export default {
  id: 'mat-clearcoat',
  keys: [],
  frames: HOLD * SPOTS,
  variants: [
    { label: 'OFF', sub: '바탕층만: 넓고 흐린 하이라이트', params: { coat: false } },
    { label: 'ON', sub: '클리어 코트: 맑은 반사층 한 겹 더', params: { coat: true } },
  ],
  init: () => ({ l: lightAt(0) }),
  update(s, inp, { frame }) { s.l = lightAt(frame); },
  trace: () => ({ baseDeg: +BASE_W.toFixed(1), coatDeg: +COAT_W.toFixed(1) }),
  draw(ctx, s, { params }) {
    panel(ctx);
    ball(ctx, CX, CY, RES, S, (n, v) => {
      const nl = Math.max(0, dot(n, s.l)), nv = n[2];
      if (!params.coat) return RED.map((a) => a * (nl * LI + 0.12) + ggxSpec(n, v, s.l, BASE.rough, BASE.f0) * nl * LI);
      const c = clearCoat(n, v, s.l, BASE, COAT);
      const fc = fresnel(nv, COAT.f0); // 코팅이 반사하는 몫, 나머지(1 - fc)만 바탕에 닿는다
      const e = env([2 * nv * n[0], 2 * nv * n[1], 2 * nv * n[2] - 1]);
      return RED.map((a, i) => a * (nl * LI + 0.12) * (1 - fc) + (c.base + c.coat) * nl * LI + fc * e[i]);
    }, 20);
    lightMarker(ctx, CX, CY, R + 10, s.l);
    // 하이라이트 자리 표시와 숫자
    const pn = peakNormal(s.l), hx = CX + pn[0] * R, hy = CY - pn[1] * R;
    const tx = 236;
    card(ctx, `넓은 하이라이트(바탕) 반지름 ${BASE_W.toFixed(0)}도`, tx, 70, D.C.info);
    if (params.coat) {
      card(ctx, `맑은 하이라이트(코팅) 반지름 ${COAT_W.toFixed(1)}도`, tx, 92, D.C.on);
      arrow(ctx, tx - 64, 96, hx + 4, hy, '#5ee09a', 1.5);
      card(ctx, '창문이 또렷이 비침', tx, 114, 'rgba(27,31,39,0.8)', 8);
    } else {
      card(ctx, '맑은 하이라이트 없음', tx, 92, D.C.off);
      card(ctx, '창문 반사 없음', tx, 114, 'rgba(27,31,39,0.8)', 8);
    }
    tag(ctx, '개념 · 반지름: 밝기가 절반이 되는 각도', 320, 172);
  },
};
