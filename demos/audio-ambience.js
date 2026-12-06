import * as D from '../src/engine/draw.js';
import * as U from '../src/engine/audio-ui.js';
import { oneShotTimes, layerLevel, mixLevel, silenceFraction } from '../src/core/audio.js';

// 숲길. 주인공이 천천히 걷는다. OFF는 발소리만, ON은 바람·시냇물 바닥 소리 + 무작위 간격 새소리를 깐다.
const FRAMES = 240;
const STEPS = { name: '발소리', kind: 'shots', times: Array.from({ length: 8 }, (_, i) => 14 + i * 24), peak: 0.55, decay: 4, color: '#8a5a3b' };
const WIND = { name: '바람', kind: 'bed', base: 0.17, depth: 0.06, period: 160, color: '#6b8fb5' };
const BROOK = { name: '시냇물', kind: 'bed', base: 0.08, depth: 0.02, period: 37, color: '#3e9ad6' };
const BIRDS = (() => {
  const rand = D.rng(21);
  const times = oneShotTimes(rand, { min: 22, max: 64, until: FRAMES });
  return { name: '새', kind: 'shots', times, xs: times.map(() => 60 + Math.round(rand() * 240)), peak: 0.3, decay: 7, color: '#c27c0e' };
})();
const heroX = (f) => 30 + Math.min(Math.max(0, f - 6), 200) * 0.8;
const TX = 46, TW = 266, THR = 0.05;
const colX = (i) => TX + Math.floor((i * TW) / FRAMES);

export default {
  id: 'audio-ambience',
  keys: ['→'],
  frames: FRAMES,
  variants: [
    { label: '개념', color: D.C.off, sub: '배경 없음: 발소리만', params: { amb: false } },
    { label: '개념', color: D.C.on, sub: '앰비언스: 바람·시냇물 + 무작위 새소리', params: { amb: true } },
  ],
  input: (f) => ({ '→': f >= 6 && f < 206 }),
  init: ({ params }) => ({ f: 0, layers: params.amb ? [WIND, BROOK, BIRDS, STEPS] : [STEPS], mix: [] }),
  update(s, inp, { frame }) {
    s.f = frame;
    s.mix.push(mixLevel(frame, s.layers));
  },
  trace: (s) => ({ level: +(s.mix[s.mix.length - 1] || 0).toFixed(2), silent: Math.round(silenceFraction(s.mix, THR) * 100) }),
  draw(ctx, s, { params, assets }) {
    U.panel(ctx, { sky: ['#bfe6c8', '#e3f4e2'] });
    ctx.fillStyle = '#6fae5a'; ctx.fillRect(0, 88, 320, 16);
    ctx.fillStyle = '#d8c39a'; ctx.fillRect(0, 92, 320, 6);
    if (params.amb) { ctx.fillStyle = '#5fb1e0'; ctx.fillRect(0, 99, 320, 5); }
    if (assets.tree) for (const x of [70, 150, 240, 300]) D.sprite(ctx, assets.tree, x, 90, 58);
    // 새 울음: 울린 직후 몇 프레임 동안 새 모양 + 소리 호
    if (params.amb) BIRDS.times.forEach((t, i) => {
      const age = s.f - t;
      if (age < 0 || age > 16) return;
      const x = BIRDS.xs[i], y = 42;
      ctx.strokeStyle = U.INK; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 4, y - 2); ctx.lineTo(x, y + 1); ctx.lineTo(x + 4, y - 2); ctx.stroke(); ctx.lineWidth = 1;
      U.soundArcs(ctx, x, y, 2, BIRDS.color, -Math.PI / 2, 5);
    });
    if (params.amb) U.card(ctx, '바람·시냇물: 계속 깔림', 8, 34, '#2e5b80', 8);
    if (assets.hero) D.sprite(ctx, assets.hero, heroX(s.f), 95, 26);
    // 아래: 층별 음량 기록과 합친 음량
    const rows = params.amb ? [WIND, BROOK, BIRDS, STEPS] : [STEPS];
    const H = params.amb ? 9 : 18;
    rows.forEach((l, r) => {
      const y0 = 110 + r * (H + 3);
      U.label(ctx, l.name, 6, y0 + H / 2, l.color, 8);
      ctx.fillStyle = 'rgba(27,31,39,0.07)'; ctx.fillRect(TX, y0, TW, H);
      ctx.fillStyle = l.color;
      for (let i = 0; i <= s.f; i++) { const h = Math.round(Math.min(1, layerLevel(i, l) / 0.35) * H); if (h) ctx.fillRect(colX(i), y0 + H - h, colX(i + 1) - colX(i), h); }
    });
    const my = 176, MH = 20;
    U.label(ctx, '합친 음량', 6, my - 8, U.INK, 8);
    ctx.fillStyle = 'rgba(27,31,39,0.07)'; ctx.fillRect(TX, my - MH, TW, MH);
    s.mix.forEach((v, i) => {
      const h = Math.round(v * MH * 1.4);
      ctx.fillStyle = v < THR ? D.C.off : D.C.on;
      if (v < THR) ctx.fillRect(colX(i), my - 2, colX(i + 1) - colX(i), 2);
      else ctx.fillRect(colX(i), my - Math.min(MH, h), colX(i + 1) - colX(i), Math.min(MH, h));
    });
    const sil = s.mix.length ? Math.round(silenceFraction(s.mix, THR) * 100) : 0;
    U.card(ctx, `완전 무음 ${sil}%`, 312, 34, sil > 0 ? D.C.off : D.C.on, 9, 'right');
  },
};
