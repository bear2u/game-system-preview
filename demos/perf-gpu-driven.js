import { cpuDriven, gpuDriven } from '../src/core/perf-a.js';
import * as D from '../src/engine/draw.js';
import { simTag, card, dashed, MUTED, PAPER } from '../src/engine/perf-a-ui.js';

const COLS = 32, ROWS = 16;
const MS_PER_FRAME = 0.2; // 그림 1프레임 = 0.2ms (한 프레임 안을 늘려서 본다)
export const GD = { cpu: { perCheck: 0.03, perCall: 0.05 }, gpu: { lanes: 64, perWave: 0.05, submit: 0.3 } };
const rand = D.rng(9);
const EYE = { x: 16, y: 72 };
const HALF = 0.12, FAR = 240; // 카메라 시야 반각(rad), 보이는 거리
export const OBJS = Array.from({ length: COLS * ROWS }, (_, i) => {
  const x = 28 + (i % COLS) * 8.8 + rand() * 3, y = 45 + Math.floor(i / COLS) * 3.4 + rand() * 1.2;
  const a = Math.atan2(y - EYE.y, x - EYE.x);
  return { x, y, vis: Math.abs(a) < HALF && x < FAR };
});
const VISIBLE = OBJS.filter((o) => o.vis).length;

export default {
  id: 'perf-gpu-driven',
  keys: [],
  frames: 156,
  variants: [
    { label: '개념', color: D.C.off, sub: 'CPU가 512개를 하나씩 보고 부탁', params: { gpu: false } },
    { label: '개념', color: D.C.on, sub: 'GPU가 64개씩 한꺼번에 판단', params: { gpu: true } },
  ],
  input: () => ({}),
  init: ({ params }) => ({ r: params.gpu ? gpuDriven({ n: OBJS.length }, GD.gpu) : cpuDriven({ n: OBJS.length, visible: VISIBLE }, GD.cpu) }),
  update() {},
  trace: (s) => ({ visible: VISIBLE, ...s.r }),
  draw(ctx, s, { frame, params }) {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, 320, 180);
    simTag(ctx, '한 프레임 안을 늘려서 봄 (개념)', 30);
    const t = frame * MS_PER_FRAME;
    // 몇 개까지 검사했나
    let checked, cur = -1;
    if (!params.gpu) { checked = Math.min(OBJS.length, Math.floor(t / GD.cpu.perCheck)); cur = checked < OBJS.length ? checked : -1; }
    else checked = Math.min(OBJS.length, Math.floor(Math.max(0, t - GD.gpu.submit) / GD.gpu.perWave) * GD.gpu.lanes);
    card(ctx, 4, 38, 312, 72, '#eaf6ea');
    ctx.fillStyle = 'rgba(255,178,36,0.25)';
    ctx.beginPath(); ctx.moveTo(EYE.x, EYE.y); ctx.lineTo(FAR, EYE.y - (FAR - EYE.x) * Math.tan(HALF)); ctx.lineTo(FAR, EYE.y + (FAR - EYE.x) * Math.tan(HALF)); ctx.fill();
    D.text(ctx, '카메라', EYE.x - 6, EYE.y + 10, { size: 7, color: MUTED });
    ctx.fillStyle = D.C.ink; ctx.beginPath(); ctx.arc(EYE.x, EYE.y, 3, 0, Math.PI * 2); ctx.fill();
    OBJS.forEach((o, i) => {
      ctx.fillStyle = i >= checked ? '#c3c8d2' : o.vis ? D.C.on : '#6b7280';
      ctx.fillRect(o.x - 1.5, o.y - 1.2, 3, 2.4);
    });
    if (cur >= 0) { const o = OBJS[cur]; ctx.strokeStyle = D.C.off; ctx.lineWidth = 1.5; ctx.strokeRect(o.x - 4, o.y - 3.5, 8, 7); ctx.lineWidth = 1; }
    if (params.gpu && checked > 0 && checked < OBJS.length) {
      const rows = (checked / COLS);
      ctx.fillStyle = 'rgba(48,164,108,0.25)'; ctx.fillRect(24, 43 + (rows - 2) * 3.4, 290, 2 * 3.4);
    }
    const checkEnd = OBJS.length * GD.cpu.perCheck;
    const calling = !params.gpu && t >= checkEnd && t < s.r.cpu;
    const info = calling ? `보이는 것마다 드로우 콜 ${Math.floor((t - checkEnd) / GD.cpu.perCall)}/${s.r.calls}번 부탁 중`
      : `검사 ${checked}/${OBJS.length} · 보이는 것 ${OBJS.slice(0, checked).filter((o) => o.vis).length}개`;
    D.text(ctx, info, 312, 104, { size: 8, align: 'right', bg: 'rgba(234,246,234,0.9)', pad: 2 });
    // 판단에 쓴 시간
    card(ctx, 4, 114, 312, 40);
    const X = 40, PX = 9;
    const cpuNow = Math.min(t, s.r.cpu), gpuNow = params.gpu ? Math.min(Math.max(0, t - GD.gpu.submit), s.r.gpu) : 0;
    [['CPU', cpuNow, s.r.cpu], ['GPU', gpuNow, s.r.gpu || 0]].forEach(([name, now, total], i) => {
      const y = 120 + i * 16;
      D.text(ctx, name, 10, y + 5, { size: 10 });
      ctx.fillStyle = name === 'CPU' && total > 1000 / 60 ? D.C.off : name === 'CPU' ? '#8b93a7' : D.C.on;
      ctx.fillRect(X, y, Math.max(1, now * PX), 10);
      D.text(ctx, `${now.toFixed(1)}ms`, X + now * PX + 4, y + 5, { size: 9 });
    });
    dashed(ctx, X + (1000 / 60) * PX, 117, X + (1000 / 60) * PX, 150, D.C.ink);
    D.text(ctx, '16.7', X + (1000 / 60) * PX + 2, 147, { size: 7, color: MUTED });
    const done = params.gpu ? t >= s.r.cpu + s.r.gpu : t >= s.r.cpu;
    const msg = params.gpu
      ? `GPU가 ${GD.gpu.lanes}개씩 ${s.r.waves}번에 판단 · CPU 부탁 ${s.r.calls}번`
      : `CPU가 ${OBJS.length}번 검사 + 드로우 콜 ${s.r.calls}번`;
    D.text(ctx, msg, 160, 166, { size: 10, align: 'center', color: D.C.white, bg: done ? (params.gpu ? D.C.on : D.C.off) : D.C.ink });
  },
};
