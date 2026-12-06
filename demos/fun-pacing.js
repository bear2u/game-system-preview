import { PACING, stepFatigue } from '../src/core/fun-b.js';
import * as D from '../src/engine/draw.js';
import { tag, dashed, MUTED } from '../src/engine/fun-b-ui.js';

const SEG = 24;
const MODEL = { threshold: 0.5, gain: 0.042, recover: 0.05 };
const GROUND = 90;
const GX = 20, GW = 280, GY = 152, GH = 40;

export default {
  id: 'fun-pacing',
  keys: [],
  frames: SEG * 10 + 20,
  variants: [
    { label: 'OFF', sub: '쉬지 않고 계속 어려워짐', params: { curve: PACING.ramp } },
    { label: 'ON', sub: '고비 뒤에 쉬어 가는 구간', params: { curve: PACING.wave } },
  ],
  init: () => ({ peak: 0, fatigue: 0, seg: 0, quitAt: null, popups: [], f: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (s.quitAt !== null || frame >= SEG * 10) return;
    const seg = Math.floor(frame / SEG);
    const k = params.curve[seg];
    if (frame % SEG === 0 && seg > 0 && k < params.curve[seg - 1] - 0.2) D.popup(s, '휴식', 60, GROUND - 52, D.C.on, 40);
    s.seg = seg;
    s.fatigue = stepFatigue(s.fatigue, k, MODEL);
    s.peak = Math.max(s.peak, s.fatigue);
    if (s.fatigue >= 1) s.quitAt = frame;
  },
  trace: (s) => ({ seg: s.seg, fat: +s.fatigue.toFixed(2), quit: s.quitAt }),
  draw(ctx, s, { assets, params }) {
    const curve = params.curve;
    ctx.fillStyle = '#cfeeff'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#94d1a4'; ctx.fillRect(0, GROUND, 320, 8);
    ctx.fillStyle = '#f4f1ea'; ctx.fillRect(0, GROUND + 8, 320, 92);
    // 장면: 지금 구간의 적 수
    const quit = s.quitAt !== null;
    const k = curve[s.seg];
    const n = Math.round(k * 6);
    D.sprite(ctx, assets.hero, 50, GROUND + 1, 34, { alpha: quit ? 0.35 : 1 });
    for (let i = 0; i < n; i++) D.sprite(ctx, assets.blob, 110 + i * 32, GROUND + 1, i === 5 ? 26 : 16, { alpha: quit ? 0.35 : 1 });
    if (s.seg === 8 && params.curve === PACING.wave || s.seg === 9 && params.curve === PACING.ramp) {
      if (!quit) D.text(ctx, '보스', 270, GROUND - 34, { size: 9, color: D.C.white, bg: D.C.off, align: 'center' });
    }
    // 난이도 그래프
    const sw = GW / curve.length;
    dashed(ctx, GX, GY - MODEL.threshold * GH, GX + GW, GY - MODEL.threshold * GH, 'rgba(229,72,77,0.7)');
    for (let i = 0; i < curve.length; i++) {
      const h = curve[i] * GH;
      const seen = quit ? (i * SEG <= s.quitAt) : i <= s.seg;
      ctx.fillStyle = !seen ? 'rgba(27,31,39,0.12)' : curve[i] > MODEL.threshold ? '#f2994a' : '#6cc04a';
      ctx.fillRect(GX + i * sw + 1, GY - h, sw - 2, h);
    }
    const px = GX + (quit ? s.quitAt : Math.min(s.f, SEG * 10)) / SEG * sw;
    ctx.fillStyle = D.C.ink; ctx.fillRect(px - 1, GY - GH - 4, 2, GH + 6);
    D.text(ctx, '난이도', GX, GY - GH - 4, { size: 8, color: MUTED });
    const top = curve.indexOf(Math.max(...curve));
    D.text(ctx, '보스', GX + top * sw + sw / 2, GY - GH - 6, { size: 8, color: D.C.white, bg: D.C.off, align: 'center' });
    D.text(ctx, '지치는 선', GX + 34, GY - MODEL.threshold * GH - 6, { size: 7, color: D.C.off });
    if (quit) D.text(ctx, '못 본 구간', (px + GX + GW) / 2, GY - 10, { size: 9, color: D.C.white, bg: D.C.off, align: 'center' });
    // 피로 막대
    D.text(ctx, '피로', 20, 168, { size: 9 });
    D.bar(ctx, 46, 164, 160, 8, s.fatigue, s.fatigue > 0.7 ? D.C.off : D.C.accent);
    D.text(ctx, `${Math.round(s.fatigue * 100)}% (최고 ${Math.round(s.peak * 100)}%)`, 212, 168, { size: 9, color: s.fatigue > 0.7 ? D.C.off : D.C.ink });
    if (quit) D.text(ctx, '지쳐서 그만둠', 160, 50, { size: 11, color: D.C.white, bg: D.C.off, align: 'center', pad: 4 });
    if (!quit && s.f >= SEG * 10) D.text(ctx, '보스까지 완주', 160, 50, { size: 11, color: D.C.white, bg: D.C.on, align: 'center', pad: 4 });
    tag(ctx, 320, '가상 플레이어 (시뮬레이션)', 30);
    D.drawPopups(ctx, s);
  },
};
