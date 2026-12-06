import { thermalRun } from '../src/core/perf-c.js';
import * as D from '../src/engine/draw.js';
import { card, tag, MUTED } from '../src/engine/perf-c-ui.js';

const MINUTES = 30, SWEEP = 180;
const GX = 92, GW = 216, PX_PER_MIN = GW / MINUTES;
const TY = 30, TH = 50, FY = 98, FH = 44;
const T_MIN = 24, T_MAX = 46, LIMIT = 42;
const tempColor = (t) => (t > LIMIT ? D.C.off : t > 38 ? D.C.accent : D.C.on);

export default {
  id: 'perf-thermal',
  keys: [],
  frames: 210,
  variants: [
    { label: '개념', color: D.C.off, sub: '처음부터 60fps 전력 질주', params: { fpsCap: 60 } },
    { label: '개념', color: D.C.on, sub: '45fps로 묶어 열 여유를 둠', params: { fpsCap: 45 } },
  ],
  init: ({ params }) => ({ run: thermalRun({ minutes: MINUTES, fpsCap: params.fpsCap }), i: 0, firstDrop: null, low: 60 }),
  update(s, inp, { frame }) {
    s.i = Math.min(s.run.length - 1, Math.round((frame / SWEEP) * (s.run.length - 1)));
    const cur = s.run[s.i];
    if (s.firstDrop === null && cur.clock < 1) s.firstDrop = cur.t;
    s.low = Math.min(s.low, cur.fps);
  },
  trace: (s) => ({ t: s.run[s.i].t, fps: s.run[s.i].fps, temp: +s.run[s.i].temp.toFixed(1) }),
  draw(ctx, s) {
    ctx.fillStyle = '#eef1f6'; ctx.fillRect(0, 0, 320, 180);
    const cur = s.run[s.i];
    // 휴대폰
    const hot = tempColor(cur.temp);
    ctx.fillStyle = D.C.ink; D.roundRect(ctx, 14, 34, 60, 104, 9); ctx.fill();
    ctx.fillStyle = hot; D.roundRect(ctx, 19, 42, 50, 86, 4); ctx.fill();
    D.text(ctx, `${cur.temp.toFixed(1)}°C`, 44, 70, { size: 12, color: D.C.white, align: 'center', weight: 800 });
    D.text(ctx, `${Math.round(cur.fps)}fps`, 44, 92, { size: 12, color: D.C.white, align: 'center', weight: 800 });
    D.text(ctx, cur.clock < 1 ? '클럭 65%' : '클럭 100%', 44, 112, { size: 9, color: D.C.white, align: 'center' });
    // 그래프 두 개: 온도, fps
    card(ctx, GX - 6, 22, GW + 12, 128);
    const tY = (v) => TY + TH - ((v - T_MIN) / (T_MAX - T_MIN)) * TH;
    const fY = (v) => FY + FH - (v / 60) * FH;
    D.text(ctx, '기기 온도', GX, TY - 2, { size: 8, color: MUTED });
    D.text(ctx, 'fps', GX, FY - 9, { size: 8, color: MUTED });
    ctx.strokeStyle = D.C.off; ctx.setLineDash([3, 2]);
    ctx.beginPath(); ctx.moveTo(GX, tY(LIMIT)); ctx.lineTo(GX + GW, tY(LIMIT)); ctx.stroke(); ctx.setLineDash([]);
    D.text(ctx, `한계 ${LIMIT}°C`, GX + GW, tY(LIMIT) - 6, { size: 8, color: D.C.off, align: 'right' });
    ctx.strokeStyle = 'rgba(27,31,39,0.15)';
    ctx.beginPath(); ctx.moveTo(GX, fY(0)); ctx.lineTo(GX + GW, fY(0)); ctx.moveTo(GX, fY(60)); ctx.lineTo(GX + GW, fY(60)); ctx.stroke();
    D.text(ctx, '60', GX - 2, fY(60), { size: 7, color: MUTED, align: 'right' });
    for (let k = 0; k <= s.i; k++) {
      const p = s.run[k], x = GX + p.t * PX_PER_MIN;
      ctx.fillStyle = tempColor(p.temp); ctx.fillRect(x, tY(p.temp) - 1, 1.6, 2.5);
      ctx.fillStyle = p.clock < 1 ? D.C.off : D.C.info; ctx.fillRect(x, fY(p.fps) - 1, 1.6, 2.5);
    }
    for (const m of [0, 10, 20, 30]) D.text(ctx, `${m}분`, GX + m * PX_PER_MIN, FY + FH + 6, { size: 7, color: MUTED, align: 'center' });
    const msg = s.firstDrop !== null
      ? `${s.firstDrop.toFixed(0)}분부터 뜨거워져 60↔${Math.round(s.low)}fps로 출렁임`
      : `${cur.t.toFixed(0)}분째 · ${Math.round(cur.fps)}fps 그대로`;
    D.text(ctx, msg, 160, 164, { size: 10, color: D.C.white, bg: s.firstDrop !== null ? D.C.off : cur.t >= MINUTES ? D.C.on : D.C.ink, align: 'center' });
    tag(ctx, 320, '가상의 발열 모델 · 30분을 3초로', 12);
  },
};
