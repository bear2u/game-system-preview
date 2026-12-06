// 모션 벡터: 칸마다 "지난 프레임에 어디 있었나"를 적은 이동 지도.
// 두 패널 모두 히스토리 90% + 지금 10%로 섞고 물체 id가 다른 히스토리는 버린다. 차이는 모션 벡터뿐.
// OFF는 지도가 비어 같은 칸에서 히스토리를 가져와 줄무늬 셔츠가 뭉개지고, ON은 이전 위치에서 가져와 그대로 선명하다.
import * as D from '../src/engine/draw.js';
import * as P from '../src/engine/cam-c-px.js';
import { temporalStep, startHistory, uniformMotion, meanError } from '../src/core/cam-c.js';
import { BW, ID, HERO_W, HERO_H, FLOOR, sceneFrame, heroX } from '../src/engine/cam-c-scene.js';

const S = 4, OX = 32, OY = 22, ALPHA = 0.1;
const Y0 = 12, ROWS = 24; // 장면에서 보여 줄 줄 (주인공과 바닥)
const MS = 2, MX = 8, MY = 124; // 모션 벡터 지도 (2배)
const pos = (f) => heroX(f, { every: 1 });

export default {
  id: 'cam-motion-vectors',
  keys: ['left', 'right'],
  frames: 170,
  variants: [
    { label: 'OFF', sub: '모션 벡터 없음: 같은 칸에서 가져옴', params: { mv: false } },
    { label: 'ON', sub: '모션 벡터: 지난 위치에서 가져옴', params: { mv: true } },
  ],
  input: (f) => ({ right: f >= 20 && f < 62, left: f >= 92 && f < 134 }),
  init: () => {
    const x = pos(0);
    const truth = sceneFrame(x);
    return { x, dx: 0, truth, hist: startHistory(truth), err: 0, maxErr: 0, mvMap: new Float32Array(BW * ROWS * 3) };
  },
  update(s, inp, { frame, params }) {
    const x = pos(frame);
    s.dx = x - s.x;
    s.x = x;
    s.truth = sceneFrame(x);
    const mv = uniformMotion(params.mv ? s.dx : 0, 0, ID.hero);
    s.hist = temporalStep(s.hist, s.truth, { alpha: ALPHA, useMv: true, reject: true, mv });
    s.err = Math.round(meanError(s.hist, s.truth, (p) => s.truth.id[p] === ID.hero) * 100);
    s.maxErr = Math.max(s.maxErr, s.err);
    // 모션 벡터 지도: 오른쪽 이동 = 빨강, 왼쪽 = 파랑, 0 = 어두운 회색
    const m = s.mvMap;
    for (let y = 0; y < ROWS; y++) for (let i = 0; i < BW; i++) {
      const p = (y + Y0) * BW + i;
      const [dx] = mv(i, y + Y0, s.truth.id[p]);
      const c = dx > 0 ? [0.9, 0.28, 0.3] : dx < 0 ? [0.25, 0.4, 0.87] : [0.09, 0.11, 0.14];
      m.set(c, (y * BW + i) * 3);
    }
  },
  trace: (s) => ({ x: s.x, dx: s.dx, err: s.err }),
  draw(ctx, s, { params, index }) {
    P.panelBg(ctx, 320);
    P.drawBuf(ctx, `mv${index}`, BW, ROWS, s.hist.rgb.subarray(Y0 * BW * 3, (Y0 + ROWS) * BW * 3), OX, OY, S, 24);
    P.frameRect(ctx, OX, OY, BW * S, ROWS * S);
    // 모션 벡터 지도
    P.drawBuf(ctx, `mvmap${index}`, BW, ROWS, s.mvMap, MX, MY, MS, 24);
    P.frameRect(ctx, MX, MY, BW * MS, ROWS * MS, '#5a6478', 1);
    D.text(ctx, '모션 벡터 지도', MX + 3, MY + 6, { size: 8, color: '#c9cfdb' });
    const moving = s.dx !== 0;
    if (params.mv && moving) {
      const hx = MX + (s.x + HERO_W / 2) * MS, hy = MY + (FLOOR - HERO_H / 2 - Y0) * MS;
      const dir = Math.sign(s.dx);
      P.arrow(ctx, hx - dir * 6, hy, hx + dir * 16, hy, D.C.white, 2, 5);
      D.text(ctx, `${dir > 0 ? '+' : '−'}1칸/프레임`, Math.min(MX + BW * MS - 30, Math.max(MX + 30, hx)), MY + ROWS * MS - 7, { size: 8, color: D.C.white, align: 'center' });
    } else if (!params.mv && moving) {
      D.text(ctx, '기록 없음 (0, 0)', MX + BW * MS / 2, MY + ROWS * MS / 2 + 4, { size: 9, color: D.C.off, align: 'center' });
    }
    P.card(ctx, `주인공 오차 ${s.err}%`, 146, 136, s.err < 3);
    P.card(ctx, `최대 ${s.maxErr}%`, 146, 156, s.maxErr < 3);
    P.tag(ctx, '(시뮬레이션)', 320);
  },
};
