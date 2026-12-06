import * as D from '../src/engine/draw.js';
import { buildHzb, hzbTest } from '../src/core/perf-b.js';
import { card, MUTED } from '../src/engine/perf-b-ui.js';

// 카메라에서 본 깊이 한 줄(16칸, 숫자가 클수록 멂)과, 그 위에 쌓은 HZB(두 칸 → 더 먼 쪽 하나).
// 깊이 5인 물체가 옆으로 지나가며 "가려졌는가"를 묻는다.
const DEPTH = [9, 9, 3, 3, 3, 3, 3, 3, 9, 9, 2, 2, 2, 2, 9, 9];
const LEVELS = buildHzb(DEPTH);
const NEAR = 5, STEP = 14;
// 물체가 지나가는 자리 [시작 칸, 폭]
const SEQ = [[0, 3], [1, 5], [2, 6], [3, 4], [4, 4], [5, 6], [7, 5], [9, 6], [10, 4], [11, 3], [12, 4]];
const X0 = 16, CW = 18, ROW0 = 52, RH = 17;
const shade = (d) => (d >= 9 ? '#cfe3f2' : d >= 5 ? '#8fa6c4' : d >= 3 ? '#5b6b8a' : '#3b4252');

function at(frame) {
  const [a, w] = SEQ[Math.min(SEQ.length - 1, Math.floor(frame / STEP))];
  return { a, b: a + w - 1 };
}

function compute(s, frame, params) {
  const { a, b } = at(frame);
  const moved = s.a !== a;
  s.a = a; s.b = b;
  if (params.hzb) {
    const r = hzbTest(LEVELS, a, b, NEAR);
    s.level = r.level; s.cells = r.cells; s.checks = r.checks; s.occluded = r.occluded;
    s.far = Math.max(...r.cells.map((i) => LEVELS[r.level][i]));
  } else {
    s.checks = b - a + 1;
    s.occluded = DEPTH.slice(a, b + 1).every((d) => NEAR > d);
    s.far = Math.max(...DEPTH.slice(a, b + 1));
  }
  if (moved) s.total += s.checks;
}

export default {
  id: 'perf-hzb',
  keys: [],
  frames: SEQ.length * STEP + 20,
  variants: [
    { label: '개념', color: D.C.off, sub: '깊이 버퍼를 칸마다 비교', params: { hzb: false } },
    { label: '개념', color: D.C.on, sub: 'HZB에서 두 칸만 비교', params: { hzb: true } },
  ],
  init({ params }) {
    const s = { a: null, total: 0 };
    compute(s, 0, params);
    return s;
  },
  update(s, inp, { frame, params }) { compute(s, frame, params); },
  trace: (s) => ({ a: s.a, checks: s.checks, occluded: s.occluded, level: s.level, total: s.total }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#eef1f5'; ctx.fillRect(0, 0, 320, 180);
    // 물체(깊이 5)가 덮는 칸
    const ox = X0 + s.a * CW, ow = (s.b - s.a + 1) * CW;
    ctx.fillStyle = s.occluded ? 'rgba(229,72,77,0.18)' : 'rgba(48,164,108,0.22)';
    ctx.fillRect(ox, 28, ow, 18);
    ctx.strokeStyle = s.occluded ? D.C.off : D.C.on; ctx.lineWidth = 2;
    if (s.occluded) ctx.setLineDash([4, 3]);
    ctx.strokeRect(ox + 1, 29, ow - 2, 16); ctx.setLineDash([]); ctx.lineWidth = 1;
    D.text(ctx, `물체 깊이 ${NEAR}`, ox + ow / 2, 37, { size: 8, weight: 900, align: 'center', color: s.occluded ? D.C.off : D.C.on });
    // 층마다 칸
    const rows = params.hzb ? LEVELS.length : 1;
    for (let k = 0; k < rows; k++) {
      const n = LEVELS[k].length, w = (DEPTH.length * CW) / n, y = ROW0 + k * RH;
      for (let i = 0; i < n; i++) {
        const v = LEVELS[k][i];
        const hit = params.hzb ? k === s.level && s.cells.includes(i) : i >= s.a && i <= s.b;
        ctx.fillStyle = shade(v); ctx.fillRect(X0 + i * w + 1, y, w - 2, RH - 3);
        if (hit) { ctx.strokeStyle = D.C.accent; ctx.lineWidth = 3; ctx.strokeRect(X0 + i * w + 1.5, y + 0.5, w - 3, RH - 4); ctx.lineWidth = 1; }
        D.text(ctx, `${v}`, X0 + i * w + w / 2, y + 6, { size: 8, weight: 800, align: 'center', color: v >= 5 ? D.C.ink : D.C.white });
      }
      D.text(ctx, k === 0 ? '깊이' : `${2 ** k}칸`, X0 - 3, y + 6, { size: 6, align: 'right', color: MUTED });
    }
    // 결과 카드
    const cy = params.hzb ? ROW0 + rows * RH + 2 : 84;
    card(ctx, 10, cy, 300, 172 - cy);
    const why = params.hzb
      ? `${2 ** s.level}칸 요약층의 ${s.checks}칸: 가장 먼 깊이 ${s.far}`
      : `깊이 칸 ${s.checks}개를 하나씩: 가장 먼 깊이 ${s.far}`;
    D.text(ctx, why, 18, cy + 10, { size: 8, color: D.C.ink });
    const msg = s.occluded ? `물체(${NEAR})가 더 멂 → 가려짐, 안 그림`
      : params.hzb ? `더 먼 칸(${s.far})이 섞여 확실치 않음 → 그림` : `물체(${NEAR})보다 먼 칸(${s.far}) 있음 → 그림`;
    D.text(ctx, msg, 18, cy + 24, { size: 9, weight: 900, color: s.occluded ? D.C.off : D.C.on });
    D.text(ctx, `이번 비교 ${s.checks}번 · 누적 ${s.total}번`, 302, cy + 10, { size: 8, weight: 900, align: 'right', color: params.hzb ? D.C.on : D.C.off });
    if (!params.hzb) D.text(ctx, '물체가 넓을수록 비교 횟수가 늘어난다', 18, cy + 50, { size: 8, color: MUTED });
  },
};
