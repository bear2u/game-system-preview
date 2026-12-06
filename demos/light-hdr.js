import * as D from '../src/engine/draw.js';
import { CELL, cellImage, blit, tag } from '../src/engine/light-a-grid.js';
import { present } from '../src/core/light-a.js';

// 실내 단면 80x45 칸의 실제 밝기(선형, 햇빛 비율). 창문 밖 하늘 1.5~3, 구름 5, 해 50, 실내 0.03~0.5.
const W = 80, H = 45;
const WIN = { x0: 6, x1: 36, y0: 8, y1: 32 };
const inWin = (x, y) => x >= WIN.x0 && x < WIN.x1 && y >= WIN.y0 && y < WIN.y1;
function radiance(x, y) {
  if (inWin(x, y)) {
    if (Math.hypot(x - 14, y - 14) < 3) return [50, 48, 40];
    const cloud = [[24, 13, 6, 2.6], [29, 15, 4, 2], [12, 24, 7, 2.4], [20, 26, 5, 2]].some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1);
    if (cloud) return [5, 5, 5];
    const k = 1.5 + 1.5 * (1 - (y - WIN.y0) / (WIN.y1 - WIN.y0));
    return [k * 0.75, k * 0.88, k];
  }
  if (x >= WIN.x0 - 1 && x <= WIN.x1 && y >= WIN.y0 - 1 && y <= WIN.y1) return [0.03, 0.025, 0.02]; // 창틀
  // 탁자와 화분 실루엣
  if ((y >= 30 && y < 32 && x >= 50 && x < 70) || (y >= 32 && y < 40 && (x === 52 || x === 67))) return [0.05, 0.035, 0.025];
  if (x >= 56 && x < 62 && y >= 24 && y < 30) return [0.06, 0.12, 0.05];
  // 실내 벽과 바닥: 창문에서 멀수록 어두워지고, 바닥에 창빛이 떨어진 자리만 밝다
  const floor = y >= 40;
  const d = Math.hypot(x - 21, y - 20);
  let v = 0.03 + 0.22 * Math.exp(-d / 14);
  if (floor && x >= 30 && x < 52) v = 0.5;
  const tint = floor ? [1, 0.8, 0.6] : [1, 0.9, 0.78];
  return tint.map((t) => v * t);
}
const SCENE = Array.from({ length: W * H }, (_, i) => radiance(i % W, Math.floor(i / W)));
const STAGES = [{ f: 0, exposure: 1, name: '노출 ×1' }, { f: 90, exposure: 1 / 8, name: '노출 ×1/8 (하늘에 맞춤)' }];
const stageAt = (f) => STAGES.filter((s) => f >= s.f).at(-1);

function skyLevels(hdr, exposure) {
  const set = new Set();
  for (let i = 0; i < W * H; i++) if (inWin(i % W, Math.floor(i / W))) set.add(present(SCENE[i][2], { hdr, exposure }));
  return set.size;
}

export default {
  id: 'light-hdr',
  keys: [],
  frames: 180,
  variants: [
    { label: 'OFF', sub: '8비트(0~1)에 담고 노출', params: { hdr: false } },
    { label: 'ON', sub: 'HDR: 실수로 담고 노출 + 톤 매핑', params: { hdr: true } },
  ],
  init: ({ params }) => measure({ st: STAGES[0] }, params),
  update(s, inp, { frame, params }) {
    const st = stageAt(frame);
    if (st !== s.st) { s.st = st; measure(s, params); }
  },
  trace: (s) => ({ exp: s.st.exposure, levels: s.levels, room: s.room }),
  draw(ctx, s, { params }) {
    const e = s.st.exposure;
    const img = cellImage(`hdr${params.hdr}-${e}`, W, H, (i) => SCENE[i].map((v) => present(v, { hdr: params.hdr, exposure: e })));
    blit(ctx, img);
    ctx.strokeStyle = 'rgba(27,31,39,0.9)'; ctx.lineWidth = 2;
    ctx.strokeRect(WIN.x0 * CELL, WIN.y0 * CELL, (WIN.x1 - WIN.x0) * CELL, (WIN.y1 - WIN.y0) * CELL);
    ctx.lineWidth = 1;
    D.text(ctx, s.st.name, 314, 30, { size: 10, color: D.C.ink, bg: D.C.accent, align: 'right' });
    D.text(ctx, `하늘 밝기 단계 ${s.levels}개`, WIN.x0 * CELL + 2, WIN.y1 * CELL + 10, { size: 10, color: D.C.white, bg: s.levels > 2 ? D.C.on : D.C.off });
    D.text(ctx, `실내 화면값 ${s.room}`, 200, 150, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.75)' });
    D.text(ctx, params.hdr ? '저장: 실수 그대로 (해 50.0)' : '저장: 1.0에서 잘림 (해 50 → 1.0)', 8, 170, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.8)' });
    tag(ctx, '2D 시뮬레이션', 170, 320);
  },
};

function measure(s, params) {
  s.levels = skyLevels(params.hdr, s.st.exposure);
  s.room = present(SCENE[25 * W + 70][0], { hdr: params.hdr, exposure: s.st.exposure });
  return s;
}
