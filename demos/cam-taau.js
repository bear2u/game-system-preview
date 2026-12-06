import * as D from '../src/engine/draw.js';
import { fenceScene, blitCov, card, tag } from '../src/engine/cam-b-aa.js';
import { rasterize, upscale2x, createTaau, taauStep, TAAU_JITTER, POINT } from '../src/core/cam-b.js';

// 목표 화면 80x44를 4배 확대해 보여 준다. 두 패널 모두 프레임마다 40x22(25%)만 그린다.
// OFF는 같은 자리를 계속 찍고 2배로 늘린다. ON(TAAU)은 프레임마다 지터를 큰 화면 픽셀 4자리 중 하나로 옮겨 그 자리에 써 넣는다.
// 실제로는 60fps에서 4프레임(0.07초)이지만, 보이도록 1프레임을 HOLD 프레임 동안 보여 준다.
const W = 80, H = 44, SC = 4, HOLD = 26;
const SCENE = fenceScene(3, { wires: 3 });
const NATIVE = rasterize(W, H, SCENE, POINT);
const diffCount = (img) => img.reduce((n, v, i) => n + (Math.abs(v - NATIVE[i]) >= 0.5 ? 1 : 0), 0);

export default {
  id: 'cam-taau',
  keys: [],
  frames: 150,
  variants: [
    { label: 'OFF', sub: '40x22로 그려 2배로 늘림', params: { taau: false } },
    { label: 'ON', sub: 'TAAU: 지터 4자리를 모아 80x44 복원', params: { taau: true } },
  ],
  init: ({ params }) => {
    const s = { u: createTaau(W, H), frames: 1 };
    if (params.taau) s.img = taauStep(s.u, SCENE);
    else s.img = upscale2x(rasterize(W / 2, H / 2, SCENE, POINT, 2), W / 2, H / 2);
    s.diff = diffCount(s.img);
    return s;
  },
  update(s, inp, { frame, params }) {
    if ((frame + 1) % HOLD !== 0 || s.frames >= 4) return;
    s.frames++;
    if (params.taau) s.img = taauStep(s.u, SCENE);
    s.diff = diffCount(s.img);
  },
  trace: (s) => ({ n: s.frames, diff: s.diff }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#d6ecfa'; ctx.fillRect(0, 0, 320, 180);
    blitCov(ctx, s.img, W, H, 0, 2, SC);
    // 큰 화면 픽셀 2x2 = 작은 화면 픽셀 1개. 점 = 지금까지 찍은 자리
    const bx = 258, by = 22, cs = 22;
    ctx.fillStyle = 'rgba(27,31,39,0.8)'; ctx.fillRect(bx - 6, by - 6, cs * 2 + 12, cs * 2 + 26);
    ctx.strokeStyle = '#c9cfdb';
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) ctx.strokeRect(bx + i * cs + 0.5, by + j * cs + 0.5, cs, cs);
    const dots = params.taau ? TAAU_JITTER.slice(0, s.u.i).map(([x, y], k) => [x, y, k === s.u.i - 1]) : [[0.5, 0.5, true]];
    for (const [x, y, last] of dots) {
      ctx.fillStyle = last ? D.C.accent : D.C.on;
      ctx.beginPath(); ctx.arc(bx + x * cs * 2, by + y * cs * 2, 4, 0, Math.PI * 2); ctx.fill();
    }
    D.text(ctx, `프레임 ${s.frames}`, bx + cs, by + cs * 2 + 11, { size: 9, color: D.C.white, align: 'center' });
    card(ctx, `네이티브와 다른 픽셀 ${s.diff}개`, 8, 154, s.diff ? D.C.off : D.C.on);
    card(ctx, `그리는 픽셀 ${(W / 2) * (H / 2)}개/프레임 (25%)`, 8, 170, D.C.info);
    tag(ctx, `시뮬레이션 · 1프레임을 ${HOLD}프레임 동안 보여 줌`, 320);
  },
};
