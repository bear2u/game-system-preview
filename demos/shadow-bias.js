import * as D from '../src/engine/draw.js';
import { GROUND, scene, shadeGrid, tag, box, sun } from '../src/engine/shadow-scene.js';
import { createShadowMap, shadowLit, rectSegs } from '../src/core/shadow.js';

const W = 240;
const pole = { x: 56, y: 56, w: 8, h: GROUND - 56 };
const crate = { x: 170, y: GROUND - 22, w: 22, h: 22 };
const segs = [...rectSegs(pole), ...rectSegs(crate), [{ x: -300, y: GROUND }, { x: 600, y: GROUND }]];

function compute(s, frame) {
  s.angle = 0.52 + Math.sin(frame / 50) * 0.06;
  const sn = Math.sin(s.angle), cs = Math.cos(s.angle);
  const u0 = -(GROUND + 6) * sn, u1 = W * cs;
  s.map = createShadowMap({ angle: s.angle, u0, u1, res: Math.round((u1 - u0) / 8), segs });
  return s;
}

// 기둥 밑동에서 첫 그림자 점까지의 틈(px)
function gapAt(map, bias) {
  for (let x = pole.x + pole.w; x < pole.x + 80; x++) if (!shadowLit(map, x, GROUND, bias)) return x - (pole.x + pole.w);
  return null;
}

export default {
  id: 'shadow-bias',
  keys: [],
  frames: 220,
  panelW: W,
  variants: [
    { label: '바이어스 0', color: D.C.off, params: { bias: 0, note: '바닥에 줄무늬 얼룩 (아크네)' } },
    { label: '바이어스 3', color: D.C.on, params: { bias: 3, note: '깨끗하고 밑동에 붙음' } },
    { label: '바이어스 40', color: D.C.off, params: { bias: 40, note: '그림자가 밑동에서 떨어짐' } },
  ],
  init: () => compute({}, 0),
  update(s, inp, { frame }) { compute(s, frame); },
  draw(ctx, s, { params, assets }) {
    scene(ctx);
    sun(ctx, 20, 44, 6);
    const { bias } = params;
    // 공중은 칸 가운데, 바닥 띠는 바닥 표면(y=GROUND) 한 점으로 깊이 비교
    shadeGrid(ctx, (x, y) => {
      if (y >= GROUND - 2) return shadowLit(s.map, x, GROUND, bias) ? 0 : 1;
      return shadowLit(s.map, x, y, bias) ? 0 : 0.5;
    }, { x1: W, y0: 30, cell: 2, max: 0.7, levels: 2 });
    box(ctx, pole, '#6b7385');
    D.sprite(ctx, assets.crate, crate.x + crate.w / 2, GROUND + 1, crate.h);
    D.text(ctx, params.note, W / 2, 30, { size: 9, color: D.C.white, bg: params.bias === 3 ? D.C.on : D.C.off, align: 'center' });
    const gap = gapAt(s.map, bias);
    if (bias >= 20 && gap !== null) {
      const x0 = pole.x + pole.w, x1 = x0 + gap;
      ctx.strokeStyle = D.C.off; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x0, GROUND + 9); ctx.lineTo(x1, GROUND + 9); ctx.stroke(); ctx.lineWidth = 1;
      D.text(ctx, `틈 ${gap}px`, (x0 + x1) / 2 + 6, GROUND + 20, { size: 9, color: D.C.white, bg: D.C.off, align: 'center' });
    }
    if (bias === 0) D.text(ctx, '↑ 빛을 받아야 할 바닥이 스스로를 가림', 150, GROUND + 20, { size: 8, color: D.C.white, bg: D.C.off, align: 'center' });
    tag(ctx, '시뮬레이션', 172, W - 6);
  },
};
