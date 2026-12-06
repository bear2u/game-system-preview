import * as D from '../src/engine/draw.js';
import { panel, ball, tag, card, lightMarker, sideOrbit } from '../src/engine/mat-a-draw.js';
import { sssDiffuse, lambert, dot } from '../src/core/mat-a.js';

// 피부색 공. 빛이 옆으로 돌아 명암 경계가 공 위를 지나간다.
// OFF: 보통 확산광(경계가 칼로 자른 듯). ON: 빛이 살 속으로 퍼져 경계 너머까지 붉게 번진다(감싼 확산광, 채널별 폭).
const CX = 100, CY = 96, RES = 40, S = 2;
const SKIN = [0.85, 0.6, 0.48], LI = 1.3;
const HOLD = 20, DEGS = [30, 60, 90, 110, 90, 60, 30, -10];
const lightAt = (f) => sideOrbit(DEGS[Math.floor(f / HOLD) % DEGS.length] * Math.PI / 180, 0.15);
const diffuse = (nl, on) => (on ? sssDiffuse(nl) : [lambert(nl), lambert(nl), lambert(nl)]);
// 공 가운데 가로줄에서 빛이 닿지 않는 쪽(nl<0)인데 빨강이 보이는(밝기 2% 넘는) 칸 수
function bleed(l, on) {
  let k = 0;
  for (let x = 0; x < RES; x++) {
    const dx = (x + 0.5 - RES / 2) / (RES / 2), n = [dx, 0, Math.sqrt(1 - dx * dx)];
    const nl = dot(n, l);
    if (nl < 0 && SKIN[0] * diffuse(nl, on)[0] * LI > 0.02) k++;
  }
  return k;
}

export default {
  id: 'mat-sss',
  keys: [],
  frames: HOLD * DEGS.length,
  variants: [
    { label: 'OFF', sub: '보통 확산광: 경계가 딱딱함', params: { on: false } },
    { label: 'ON', sub: 'SSS: 살 속으로 퍼진 빛이 붉게 번짐', params: { on: true } },
  ],
  init: ({ params }) => { const l = lightAt(0); return { l, bleed: bleed(l, params.on) }; },
  update(s, inp, { frame, params }) { s.l = lightAt(frame); s.bleed = bleed(s.l, params.on); },
  trace: (s) => ({ bleed: s.bleed }),
  draw(ctx, s, { params }) {
    panel(ctx);
    ball(ctx, CX, CY, RES, S, (n) => {
      const d = diffuse(dot(n, s.l), params.on);
      return SKIN.map((a, i) => a * (d[i] * LI + 0.03));
    }, 20);
    lightMarker(ctx, CX, CY, RES + 10, s.l);
    const tx = 238;
    card(ctx, `그늘 쪽으로 번진 폭 ${s.bleed}칸`, tx, 74, params.on ? D.C.on : D.C.off);
    const past = diffuse(-0.15, params.on);
    card(ctx, `경계 너머 빛 R ${Math.round(past[0] * 100)}% · B ${Math.round(past[2] * 100)}%`, tx, 96, D.C.info);
    D.text(ctx, params.on ? '빨강은 멀리, 파랑은 거의 안 퍼짐' : '경계를 넘으면 바로 0', tx, 118, { size: 8, color: '#c9cfdb', align: 'center' });
    tag(ctx, '개념 · 칸: 가운데 가로줄, 공 지름 40칸', 320, 172);
  },
};
