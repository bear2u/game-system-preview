import * as D from '../src/engine/draw.js';
import * as U from '../src/engine/audio-ui.js';
import { dopplerFreq, waveFromFreqs } from '../src/core/audio.js';

// 구급차가 듣는 사람(주인공) 앞 25m 길을 시속 306km(85m/s)로 지나간다. 1px = 1m.
const F0 = 440, V = 85, ROAD_Y = -25, LEAD = 12, RUN = 248;
const X0 = -176;
const GX = 10, GW = 300;
const posAt = (f) => ({ x: X0 + V * Math.max(0, Math.min(RUN, f - LEAD)) / 60, y: ROAD_Y });
const toPx = (p) => ({ x: 160 + p.x, y: 92 + p.y });
const FY = (hz) => 172 - ((hz - 340) / 260) * 28;

export default {
  id: 'audio-doppler',
  keys: [],
  frames: LEAD + RUN + 10,
  variants: [
    { label: 'OFF', sub: '음높이 고정 440Hz', params: { doppler: false } },
    { label: 'ON', sub: "f' = f·c/(c − v), v = 다가오는 속도", params: { doppler: true } },
  ],
  init: () => ({ f: 0, hz: F0, hist: [], vr: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    const p = posAt(frame);
    const moving = frame >= LEAD && frame < LEAD + RUN;
    const lis = { x: 0, y: 0 };
    const d = Math.hypot(p.x, p.y);
    s.vr = moving ? (V * -p.x) / d : 0;
    s.hz = params.doppler ? dopplerFreq(F0, p, { x: moving ? V : 0, y: 0 }, lis) : F0;
    if (moving) s.hist.push(s.hz);
  },
  trace: (s) => ({ hz: +s.hz.toFixed(1), vr: +s.vr.toFixed(1) }),
  draw(ctx, s, { assets, params }) {
    U.panel(ctx);
    // 길과 땅
    ctx.fillStyle = '#8fbf7a'; ctx.fillRect(0, 74, 320, 30);
    ctx.fillStyle = '#5c6270'; ctx.fillRect(0, 56, 320, 16);
    ctx.fillStyle = '#e8e2c8'; for (let x = 4; x < 320; x += 24) ctx.fillRect(x, 63, 12, 2);
    const p = toPx(posAt(s.f));
    U.car(ctx, Math.round(p.x), 70, Math.floor(s.f / 8) % 2 === 0);
    if (assets.hero) D.sprite(ctx, assets.hero, 160, 103, 26);
    U.ear(ctx, 174, 84, 5);
    const approaching = s.vr > 0.5, receding = s.vr < -0.5;
    if (approaching || receding) U.arrow(ctx, p.x + (receding ? 18 : 18), 48, p.x + 34, 48, approaching ? D.C.on : D.C.info);
    const col = params.doppler ? (s.hz > F0 + 1 ? D.C.off : s.hz < F0 - 1 ? D.C.info : U.INK) : U.INK;
    if (s.f < LEAD + RUN) U.card(ctx, `들리는 음 ${Math.round(s.hz)}Hz`, 184, 88, col, 9);
    U.tag(ctx, '(시뮬레이션)', 31);
    U.label(ctx, approaching ? '다가옴' : receding ? '멀어짐' : '', Math.round(p.x) - 14, 46, U.INK, 8);
    // 아래: 들린 소리의 파형(위상 누적)과 음높이 기록
    U.label(ctx, '들린 파형', GX, 111, '#5b5f6b', 8);
    const ys = waveFromFreqs(s.hist, 1 / (12 * F0));
    U.polyline(ctx, ys.map((v, i) => ({ x: GX + i * (GW / RUN), y: 129 - v * 10 })), U.INK, 1.5);
    ctx.fillStyle = '#c9c2b2'; ctx.fillRect(GX, Math.round(FY(F0)), GW, 1);
    U.label(ctx, '440', GX + GW, FY(F0) - 5, '#5b5f6b', 7, 'right');
    U.polyline(ctx, s.hist.map((hz, i) => ({ x: GX + i * (GW / RUN), y: FY(hz) })), params.doppler ? D.C.off : '#5b5f6b', 2);
    U.label(ctx, '음높이', GX, 150, '#5b5f6b', 8);
    if (params.doppler && s.hist.length > 0) {
      const hi = Math.max(...s.hist), lo = Math.min(...s.hist);
      U.card(ctx, `최고 ${Math.round(hi)}Hz`, 60, 112, D.C.off, 8);
      if (lo < F0 - 1) U.card(ctx, `최저 ${Math.round(lo)}Hz`, 250, 112, D.C.info, 8);
    } else if (!params.doppler) U.card(ctx, '지나가도 간격이 그대로', 60, 112, 'rgba(27,31,39,0.75)', 8);
  },
};
