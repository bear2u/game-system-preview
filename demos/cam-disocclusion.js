// 디스오클루전: 주인공이 지나가며 가렸던 벽이 드러나는 칸에는 쓸 만한 히스토리가 없다.
// 매 프레임 칸마다 표본 1개(밝기 ±50% 노이즈)를 그리고 최대 48프레임을 누적한다. 세 패널 모두 모션 벡터로 재투영한다.
// OFF: 감지 없음 → 지난 프레임 그 칸의 주인공 색을 히스토리로 씀(번짐).
// 리셋: 물체 id가 다르면 감지해 히스토리를 버림 → 표본이 적은 띠가 지글거림.
// ON: 감지 + 버린 칸을 같은 id 이웃(5x5) 히스토리로 채우고 표본 32개짜리로 이어 누적.
import * as D from '../src/engine/draw.js';
import * as P from '../src/engine/cam-c-px.js';
import { temporalStep, startHistory, uniformMotion, meanError } from '../src/core/cam-c.js';
import { BW, ID, sceneFrame, noisy, heroX } from '../src/engine/cam-c-scene.js';

const PW = 214, S = 3, OX = 11, OY = 26, Y0 = 12, ROWS = 24, Q = 12;
const AMP = 0.5, ALPHA = 1 / 48;
const pos = (f) => heroX(f, { every: 1, from: 4, to: 50 });

// 표시 값(Q단계)이 지난 프레임과 달라진 칸 수 (= 눈에 보이는 깜빡임). mask 칸만 센다.
function flickerCount(prev, rgb, mask) {
  let k = 0;
  for (let i = 0; i < rgb.length; i += 3) {
    let ch = false;
    for (let c = 0; c < 3; c++) {
      const q = Math.round(Math.max(0, Math.min(1, rgb[i + c])) * Q);
      if (q !== prev[i + c]) ch = true;
      prev[i + c] = q;
    }
    if (ch && mask(i / 3)) k++;
  }
  return k;
}

function measure(s, params) {
  s.shown = s.hist.rgb;
  for (let p = 0; p < s.since.length; p++) s.since[p] = s.truth.id[p] === ID.hero ? 0 : Math.min(999, s.since[p] + 1);
  s.revealed = 0;
  for (let p = 0; p < s.hist.revealed.length; p++) s.revealed += s.hist.revealed[p];
  // 세 패널 같은 칸: 최근 4프레임 안에 주인공이 비켜서 드러난 벽
  const fresh = (p) => s.truth.id[p] === ID.wall && s.since[p] <= 4;
  s.err = Math.round(meanError({ rgb: s.shown }, s.truth, fresh) * 100);
  // 최근 24프레임 안에 드러난 벽에서 깜빡인 칸
  s.flicker = flickerCount(s.prevQ, s.shown, (p) => s.truth.id[p] === ID.wall && s.since[p] <= 24);
}

export default {
  id: 'cam-disocclusion',
  keys: ['left', 'right'],
  frames: 150,
  panelW: PW,
  variants: [
    { label: 'OFF', sub: '감지 없음', params: { reject: false, fill: 0 } },
    { label: '리셋', color: '#d97706', sub: '감지해 히스토리 버림', params: { reject: true, fill: 0 } },
    { label: 'ON', sub: '감지 + 이웃으로 채움', params: { reject: true, fill: 2 } },
  ],
  input: (f) => ({ right: f >= 20 && f < 66, left: f >= 96 && f < 142 }),
  init: ({ params }) => {
    const x = pos(0);
    const truth = sceneFrame(x);
    let hist = startHistory(noisy(truth, 0, AMP));
    // 장면이 이미 한동안 보이던 상태에서 시작한다(배경 수렴)
    for (let f = 1; f < 48; f++) hist = temporalStep(hist, noisy(truth, f - 48, AMP), { alpha: ALPHA });
    const s = { x, dx: 0, truth, hist, since: new Uint16Array(truth.id.length).fill(999), prevQ: new Int16Array(truth.rgb.length).fill(-1), sumErr: 0, sumFlick: 0, n: 0 };
    measure(s, params);
    s.flicker = 0;
    return s;
  },
  update(s, inp, { frame, params }) {
    const x = pos(frame);
    s.dx = x - s.x;
    s.x = x;
    s.truth = sceneFrame(x);
    s.hist = temporalStep(s.hist, noisy(s.truth, frame, AMP), { alpha: ALPHA, useMv: true, reject: params.reject, fill: params.fill, fillAge: 32, mv: uniformMotion(s.dx, 0, ID.hero) });
    measure(s, params);
    if (s.dx !== 0) { s.sumErr += s.err; s.sumFlick += s.flicker; s.n++; }
  },
  trace: (s) => ({ x: s.x, rev: s.revealed, err: s.err, flick: s.flicker }),
  draw(ctx, s, { params, index }) {
    P.panelBg(ctx, PW);
    P.drawBuf(ctx, `dis${index}`, BW, ROWS, s.shown.subarray(Y0 * BW * 3, (Y0 + ROWS) * BW * 3), OX, OY, S, Q);
    P.frameRect(ctx, OX, OY, BW * S, ROWS * S);
    if (params.reject && s.revealed) {
      // 이번 프레임에 새로 드러난 칸 테두리
      ctx.strokeStyle = D.C.accent; ctx.lineWidth = 1;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < BW; x++) {
        if (s.hist.revealed[(y + Y0) * BW + x]) ctx.strokeRect(OX + x * S + 0.5, OY + y * S + 0.5, S - 1, S - 1);
      }
    }
    const L = 12;
    P.card(ctx, params.reject ? `새로 드러난 칸 ${s.revealed}개 감지` : '드러난 칸 감지 안 함', L, 112, params.reject ? null : false);
    const e = s.n ? Math.round(s.sumErr / s.n) : 0, fl = s.n ? Math.round(s.sumFlick / s.n) : 0;
    P.card(ctx, `드러난 벽 오차 평균 ${e}%`, L, 132, e < 5);
    P.card(ctx, `깜빡인 칸 평균 ${fl}개/프레임`, L, 152, fl < 30);
    P.tag(ctx, '(시뮬레이션)', PW);
  },
};
