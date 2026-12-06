// 고스팅: 지난 프레임 히스토리(90%)와 지금 프레임(10%)을 섞을 때, 움직인 주인공 뒤에 남는 잔상.
// OFF는 같은 칸의 히스토리를 그대로 섞고, ON은 모션 벡터로 이전 위치를 찾고 물체 id가 다르면 버린다.
import * as D from '../src/engine/draw.js';
import * as P from '../src/engine/cam-c-px.js';
import { temporalStep, startHistory, uniformMotion, countWrong } from '../src/core/cam-c.js';
import { BW, BH, ID, HERO_W, sceneFrame, heroX } from '../src/engine/cam-c-scene.js';

const S = 4, OX = 32, OY = 20, ALPHA = 0.1, THR = 0.05;

function measure(s) {
  // 정답과 다른 칸 = 잔상. 주인공 뒤로 몇 칸까지 남았는지도 잰다.
  s.ghost = countWrong(s.hist, s.truth, THR);
  let far = 0, minX = BW, maxX = -1, minY = BH, maxY = -1;
  for (let p = 0; p < BW * BH; p++) {
    let d = 0;
    for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(s.hist.rgb[p * 3 + c] - s.truth.rgb[p * 3 + c]));
    if (d <= THR) continue;
    const x = p % BW, y = (p / BW) | 0;
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    far = Math.max(far, x < s.x ? s.x - x : x - (s.x + HERO_W - 1));
  }
  s.box = maxX >= 0 ? { minX, maxX, minY, maxY } : null;
  s.far = far;
  s.maxGhost = Math.max(s.maxGhost, s.ghost);
}

export default {
  id: 'cam-ghosting',
  keys: ['left', 'right'],
  frames: 250,
  variants: [
    { label: 'OFF', sub: '같은 칸 히스토리를 그대로 섞음', params: { fix: false } },
    { label: 'ON', sub: '모션 벡터로 찾고 id 다르면 버림', params: { fix: true } },
  ],
  input: (f) => ({ right: f >= 20 && f < 104, left: f >= 164 && f < 248 }),
  init: () => {
    const x = heroX(0);
    const truth = sceneFrame(x);
    const s = { x, truth, hist: startHistory(truth), ghost: 0, far: 0, box: null, maxGhost: 0 };
    return s;
  },
  update(s, inp, { frame, params }) {
    const x = heroX(frame);
    const dx = x - s.x;
    s.x = x;
    s.truth = sceneFrame(x);
    s.hist = temporalStep(s.hist, s.truth, { alpha: ALPHA, useMv: params.fix, reject: params.fix, mv: uniformMotion(dx, 0, ID.hero) });
    measure(s);
  },
  trace: (s) => ({ x: s.x, ghost: s.ghost, far: s.far }),
  draw(ctx, s, { params, index }) {
    P.panelBg(ctx, 320);
    P.drawBuf(ctx, `ghost${index}`, BW, BH, s.hist.rgb, OX, OY, S, 24);
    P.frameRect(ctx, OX, OY, BW * S, BH * S);
    if (s.box && s.far > 0) {
      const b = s.box;
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = D.C.off; ctx.lineWidth = 2;
      ctx.strokeRect(OX + b.minX * S - 2, OY + b.minY * S - 2, (b.maxX - b.minX + 1) * S + 4, (b.maxY - b.minY + 1) * S + 4);
      ctx.setLineDash([]); ctx.lineWidth = 1;
    }
    const ok = s.ghost === 0;
    P.card(ctx, `잔상 칸 ${s.ghost}`, 40, 150, ok);
    P.card(ctx, `뒤로 ${s.far}칸까지 남음`, 120, 150, s.far === 0);
    P.card(ctx, `히스토리 ${100 - ALPHA * 100}% + 지금 ${ALPHA * 100}%`, 40, 34, null, 'left', 9);
    P.tag(ctx, '(시뮬레이션)', 320);
  },
};
