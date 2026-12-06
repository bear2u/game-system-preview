import * as D from '../src/engine/draw.js';
import { panel, ball, pixels, tag, card, lightMarker, frontOrbit, steppedAngle, ballNormal } from '../src/engine/mat-a-draw.js';
import { metalRough, ggxSpec, dot } from '../src/core/mat-a.js';

// 녹이 군데군데 슨 쇠공. 바탕색 지도는 두 패널이 같다(쇠 회색 + 녹 갈색).
// OFF: 메탈니스 1, 러프니스 0.25 를 공 전체에 한 값으로. ON: 흑백 지도 두 장 — 녹 자리는 메탈니스 0, 러프니스 0.85.
const CX = 84, CY = 96, RES = 40, S = 2, LI = 1.6;
const IRON = [0.56, 0.57, 0.58], RUST = [0.42, 0.18, 0.08];
const SPOTS = [[-0.5, 0.35, 0.32], [0.25, -0.3, 0.38], [0.55, 0.55, 0.22], [-0.2, -0.75, 0.25], [0.1, 0.25, 0.14]];
// 공 표면 좌표 (u = 경도, v = 높이) → 녹이면 1
const rustAt = (u, v) => (SPOTS.some(([su, sv, r]) => (u - su) ** 2 + (v - sv) ** 2 < r * r) ? 1 : 0);
const uvOf = (n) => [Math.atan2(n[0], n[2]) / (Math.PI / 2), n[1]];
const mapsAt = (rust, on) => (on ? { metal: rust ? 0 : 1, rough: rust ? 0.85 : 0.25 } : { metal: 1, rough: 0.25 });
const HOLD = 20, NSPOT = 10;
const lightAt = (f) => frontOrbit(steppedAngle(f, HOLD, NSPOT, Math.PI * 0.75), 0.7);
// 주변: 위는 하늘, 아래는 땅. 거칠수록 평균색 쪽으로 뭉갠다.
const AVG = [0.3, 0.32, 0.36];
const env = (r, rough) => { const e = r[1] > 0 ? [0.55, 0.62, 0.75] : [0.1, 0.09, 0.08]; return e.map((c, i) => c + (AVG[i] - c) * rough); };
// 녹 자리 픽셀들의 정면 반사율 평균(초록 채널) — 지도가 실제로 쓰였는지 보여 주는 숫자
function rustF0(on) {
  let s = 0, k = 0;
  for (let y = 0; y < RES; y += 2) for (let x = 0; x < RES; x += 2) {
    const n = ballNormal(x, y, RES); if (!n) continue;
    const [u, v] = uvOf(n); if (!rustAt(u, v)) continue;
    s += metalRough(RUST, mapsAt(1, on).metal).f0[1]; k++;
  }
  return s / k;
}
const F0_OFF = rustF0(false), F0_ON = rustF0(true);

export default {
  id: 'mat-rough-metal',
  keys: [],
  frames: HOLD * NSPOT,
  variants: [
    { label: 'OFF', sub: '한 값: 녹도 반짝이는 금속', params: { on: false } },
    { label: 'ON', sub: '흑백 지도 두 장으로 자리마다', params: { on: true } },
  ],
  init: () => ({ l: lightAt(0) }),
  update(s, inp, { frame }) { s.l = lightAt(frame); },
  trace: () => ({ rustF0Off: +F0_OFF.toFixed(2), rustF0On: +F0_ON.toFixed(2) }),
  draw(ctx, s, { params }) {
    panel(ctx);
    ball(ctx, CX, CY, RES, S, (n, v) => {
      const [u, w] = uvOf(n), rust = rustAt(u, w), mp = mapsAt(rust, params.on);
      const m = metalRough(rust ? RUST : IRON, mp.metal);
      const nl = Math.max(0, dot(n, s.l)), nv = n[2];
      const e = env([2 * nv * n[0], 2 * nv * n[1], 2 * nv * n[2] - 1], mp.rough);
      return m.f0.map((f0, i) => m.diffuse[i] * (nl * LI + 0.15) + ggxSpec(n, v, s.l, mp.rough, f0) * nl * LI + f0 * e[i]);
    }, 20);
    lightMarker(ctx, CX, CY, RES + 10, s.l);
    // 오른쪽: 메탈니스·러프니스 지도(공 표면을 편 그림, 흰색 = 1)
    for (const [i, name, key] of [[0, '메탈니스', 'metal'], [1, '러프니스', 'rough']]) {
      const x = 176 + i * 72, y = 50;
      pixels(ctx, x, y, 30, 30, 2, (px, py) => {
        const g = mapsAt(rustAt(px / 15 - 1, 1 - py / 15), params.on)[key];
        return [g, g, g];
      }, 16);
      ctx.strokeStyle = '#8b93a7'; ctx.strokeRect(x - 0.5, y - 0.5, 61, 61);
      D.text(ctx, params.on ? `${name} 지도` : `${name} 한 값`, x + 30, y - 8, { size: 9, color: D.C.white, align: 'center' });
    }
    card(ctx, `녹 자리 정면 반사율 ${Math.round((params.on ? F0_ON : F0_OFF) * 100)}%`, 244, 128, params.on ? D.C.on : D.C.off);
    D.text(ctx, params.on ? '녹: 금속 아님 · 거침 → 무광 갈색' : '녹도 쇠처럼 매끈하게 반사', 244, 146, { size: 8, color: '#c9cfdb', align: 'center' });
    tag(ctx, '개념 · 지도: 공 표면을 편 그림, 흰색 = 1', 320, 172);
  },
};
