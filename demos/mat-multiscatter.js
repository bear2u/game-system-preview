import * as D from '../src/engine/draw.js';
import { panel, ball, tag, card, lightMarker, frontOrbit, toByte } from '../src/engine/mat-a-draw.js';
import { ggxSpec, energyLut, multiScatter, dot } from '../src/core/mat-a.js';

// 위: 흰 하늘(밝기 0.55) 안의 흰 금속 공 — 빛을 하나도 먹지 않으니 하늘과 똑같아 보여야 정상(퍼니스 테스트).
// 아래: 같은 거칠기의 금 공을 도는 빛으로. OFF는 한 번 튕김만, ON은 요철 사이에서 여러 번 튕긴 몫을 되돌려 준다.
const ROUGH = [0.25, 0.5, 0.75, 1];
const LUTS = ROUGH.map((r) => energyLut(r, 24));
const XS = [40, 120, 200, 280], Y1 = 54, Y2 = 128, SKY = 0.55;
const GOLD = [1.0, 0.78, 0.34];
// 빛은 여섯 자리를 30프레임씩 머물며 돈다(GIF 용량을 위해 계단 이동)
const HOLD = 30, SPOTS = 6, PERIOD = HOLD * SPOTS;
const lightAt = (f) => frontOrbit(Math.PI / 2 + (Math.floor(f / HOLD) / SPOTS) * Math.PI * 2, 0.7);
// 흰 하늘 아래 되돌려 보내는 비율: 한 번 튕김 E(μ), 보상하면 E + (1 - E) (다중 산란 로브의 반구 적분 = 1 - E)
const furnace = (lut, mu, ms) => (ms ? lut.at(mu) + (1 - lut.at(mu)) : lut.at(mu));

export default {
  id: 'mat-multiscatter',
  keys: [],
  frames: PERIOD,
  variants: [
    { label: 'OFF', sub: '한 번 튕김만: 거칠수록 어두워짐', params: { ms: false } },
    { label: 'ON', sub: '다중 산란 보상: 잃은 빛을 되돌림', params: { ms: true } },
  ],
  init: () => ({ l: lightAt(0) }),
  update(s, inp, { frame }) { s.l = lightAt(frame); },
  trace: () => ({ E: LUTS.map((t) => Math.round(t.at(1) * 100)) }),
  draw(ctx, s, { params }) {
    const sky = toByte(SKY, 16);
    panel(ctx, 320, `rgb(${sky},${sky},${sky})`);
    ctx.fillStyle = '#2f333d'; ctx.fillRect(0, 92, 320, 88);
    D.text(ctx, '흰 하늘 속 흰 금속', 6, 26, { size: 8, color: D.C.ink });
    for (let i = 0; i < 4; i++) {
      const lut = LUTS[i], r = ROUGH[i];
      ball(ctx, XS[i], Y1, 24, 2, (n) => { const k = SKY * furnace(lut, n[2], params.ms); return [k, k, k]; }, 16);
      const e = Math.round(furnace(lut, 1, params.ms) * 100);
      card(ctx, `거칠기 ${r} · ${e}%`, XS[i], Y1 + 32, e >= 99 ? D.C.on : D.C.off, 8);
      ball(ctx, XS[i], Y2, 24, 2, (n, v) => {
        const nl = Math.max(0, dot(n, s.l)), nv = n[2];
        return GOLD.map((f0) => {
          let k = ggxSpec(n, v, s.l, r, f0);
          if (params.ms) k += f0 * multiScatter(lut, nv, nl); // 여러 번 튕긴 빛도 금색을 한 번 더 입는다
          return k * nl * 2.2 + f0 * 0.05;
        });
      }, 16);
      lightMarker(ctx, XS[i], Y2, 30, s.l);
    }
    tag(ctx, '개념 · %: 정면에서 되돌려 보낸 빛', 320, 172);
  },
};
