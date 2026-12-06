import * as D from '../src/engine/draw.js';
import { fenceScene, diamond, union, blitCov, card, tag } from '../src/engine/cam-b-aa.js';
import { rasterize, createTaa, taaStep, taaJitter, edgeError, ghostCount, POINT, SUPER } from '../src/core/cam-b.js';

// 80x45 작은 화면을 4배 확대. ON은 프레임마다 픽셀 안 다른 자리(Halton 지터) 1점을 찍고 이력과 10%씩 섞는다.
// 처음엔 가만히 있어 계단이 녹고, → 를 누르면 마름모가 움직여 떠난 자리에 잔상이 남는다 (이력 거부 없음).
const LW = 80, LH = 45, SC = 4, ALPHA = 0.1, SPEED = 0.3;
const sceneAt = (bx) => union(fenceScene(0, { wires: 2 }), diamond(bx, 22, 9));

function measure(s, inside) {
  const truth = rasterize(LW, LH, inside, SUPER);
  s.err = edgeError(s.img, truth);
  s.ghost = ghostCount(s.img, truth);
}

export default {
  id: 'cam-taa',
  keys: ['right'],
  frames: 160,
  variants: [
    { label: 'OFF', sub: '매 프레임 픽셀 중심 1점', params: { taa: false } },
    { label: 'ON', sub: 'TAA: 지터 1점 + 이력 90% 섞기', params: { taa: true } },
  ],
  input: (f) => ({ right: f >= 56 && f < 106 }),
  init: ({ params }) => {
    const s = { bx: 50, taa: createTaa(LW, LH, ALPHA), n: 0 };
    s.img = params.taa ? taaStep(s.taa, sceneAt(s.bx)) : rasterize(LW, LH, sceneAt(s.bx), POINT);
    measure(s, sceneAt(s.bx));
    return s;
  },
  update(s, inp, { params }) {
    if (inp.right) s.bx += SPEED;
    const inside = sceneAt(s.bx);
    s.img = params.taa ? taaStep(s.taa, inside) : rasterize(LW, LH, inside, POINT);
    s.n++;
    measure(s, inside);
  },
  trace: (s) => ({ err: Math.round(s.err * 100), ghost: s.ghost }),
  draw(ctx, s, { params }) {
    blitCov(ctx, s.img, LW, LH, 0, 0, SC);
    const on = params.taa;
    card(ctx, `계단 오차 ${Math.round(s.err * 100)}%`, 8, 154, s.err < 0.2 ? D.C.on : D.C.off);
    card(ctx, `잔상 ${s.ghost}픽셀`, 8, 170, s.ghost ? D.C.off : D.C.on);
    if (on) {
      const [jx, jy] = taaJitter(s.taa.i - 1);
      D.text(ctx, `지터 (${jx.toFixed(2)}, ${jy.toFixed(2)})`, 200, 31, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.72)' });
    }
    tag(ctx, '시뮬레이션 · 오차: 64점 정답과 비교', 320);
  },
};
