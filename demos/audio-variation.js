import * as D from '../src/engine/draw.js';
import * as U from '../src/engine/audio-ui.js';
import { varyPlayback } from '../src/core/audio.js';

// 주인공이 걸으며 같은 발소리 샘플을 10번 재생한다. 아래에 재생마다 파형·피치·음량을 남긴다.
const STEP0 = 14, EVERY = 20, N = 10;
const CX = 42, CW = 27;

export default {
  id: 'audio-variation',
  keys: ['→'],
  frames: STEP0 + EVERY * (N - 1) + 30,
  variants: [
    { label: '개념', color: D.C.off, sub: '변형 없음: 매번 똑같이 재생', params: { semis: 0, db: 0 } },
    { label: '개념', color: D.C.on, sub: '무작위 변형: 피치 ±2반음 · 음량 ±3dB', params: { semis: 2, db: 3 } },
  ],
  input: (f) => ({ '→': f < STEP0 + EVERY * (N - 1) + 6 }),
  init: () => ({ rand: D.rng(11), x: 24, steps: [], lastStep: -99, f: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (inp['→']) s.x += 1.3;
    if (frame >= STEP0 && (frame - STEP0) % EVERY === 0 && s.steps.length < N) {
      s.steps.push(varyPlayback(s.rand, params));
      s.lastStep = frame;
    }
  },
  trace: (s) => ({ n: s.steps.length, last: s.steps.length ? +s.steps[s.steps.length - 1].semis.toFixed(2) : null }),
  draw(ctx, s, { params, assets }) {
    U.panel(ctx, { sky: ['#bfe3f5', '#e8f6fb'] });
    ctx.fillStyle = '#c8a878'; ctx.fillRect(0, 90, 320, 14);
    ctx.fillStyle = '#a88758'; for (let x = 6; x < 320; x += 22) ctx.fillRect(x, 95, 8, 3);
    if (assets.hero) D.sprite(ctx, assets.hero, s.x, 91, 30);
    const age = s.f - s.lastStep;
    if (age >= 0 && age < 14 && s.steps.length) {
      const st = s.steps[s.steps.length - 1];
      const k = 10 ** (st.gainDb / 20);
      U.soundArcs(ctx, s.x + 4, 88, 2, params.semis ? D.C.on : U.INK, 0, 5 + 3 * k);
      U.card(ctx, `${s.steps.length}번째 발소리`, Math.min(s.x - 20, 240), 56, U.INK, 8);
    }
    // 아래: 재생마다 남는 파형, 피치(반음), 음량(dB)
    U.label(ctx, '파형', 6, 121, '#5b5f6b', 8);
    U.label(ctx, '피치', 6, 148, '#5b5f6b', 8);
    U.label(ctx, '음량', 6, 170, '#5b5f6b', 8);
    ctx.fillStyle = '#c9c2b2'; ctx.fillRect(CX, 148, CW * N, 1);
    const col = params.semis ? D.C.on : '#5b5f6b';
    for (let i = 0; i < N; i++) {
      const x = CX + i * CW;
      ctx.strokeStyle = '#ddd6c8'; ctx.strokeRect(x + 0.5, 108.5, CW - 3, 26);
      const st = s.steps[i];
      if (!st) continue;
      const amp = 10 * 10 ** (st.gainDb / 20) / 1.41;
      const pts = [];
      for (let j = 0; j <= CW - 5; j++) pts.push({ x: x + 1 + j, y: 121 - Math.sin(j * 0.9 * st.pitch) * amp * Math.exp(-j / 12) });
      U.polyline(ctx, pts, col, 1);
      const h = Math.round((st.semis / 2) * 10);
      ctx.fillStyle = col; ctx.fillRect(x + 6, h >= 0 ? 148 - h : 149, CW - 15, Math.max(2, Math.abs(h)));
      const vh = Math.round(((st.gainDb + 6) / 9) * 14);
      ctx.fillRect(x + 6, 177 - vh, CW - 15, vh);
    }
    if (s.steps.length >= 2) {
      const ss = s.steps.map((t) => t.semis), gs = s.steps.map((t) => t.gainDb);
      const r = (a) => (Math.max(...a) - Math.min(...a)).toFixed(1);
      U.card(ctx, `${s.steps.length}번 중 피치 폭 ${r(ss)}반음 · 음량 폭 ${r(gs)}dB`, 312, 42, params.semis ? D.C.on : D.C.off, 8, 'right');
    }
  },
};
