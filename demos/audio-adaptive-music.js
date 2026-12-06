import * as D from '../src/engine/draw.js';
import * as U from '../src/engine/audio-ui.js';
import { STEMS, createMusic, stepMusic } from '../src/core/audio.js';

// 탐색 → 적 발견 → 전투 → 정리. 전투 강도에 따라 악기 층(스템)이 마디 경계에서 켜지고 꺼진다.
const FRAMES = 250, BAR = 30, FADE = 12;
const KEYS = [[0, 0.1], [50, 0.1], [80, 0.55], [100, 0.9], [160, 0.9], [190, 0.2], [250, 0.1]];
const intensityAt = (f) => {
  for (let i = 1; i < KEYS.length; i++) {
    const [f0, a0] = KEYS[i - 1], [f1, a1] = KEYS[i];
    if (f <= f1) return a0 + (a1 - a0) * ((f - f0) / (f1 - f0));
  }
  return 0.1;
};
const COLS = ['#6b8fb5', '#e5484d', '#8e4ec6', '#c27c0e'];
const TX = 46, TW = 266;
const colX = (i) => TX + Math.floor((i * TW) / FRAMES);
const enemyX = (f, k) => (f < 50 ? 340 : f < 100 ? 340 - ((f - 50) / 50) * (200 - k * 26) : 140 + k * 26);

export default {
  id: 'audio-adaptive-music',
  keys: [],
  frames: FRAMES,
  variants: [
    { label: '개념', color: D.C.off, sub: '고정 곡: 전투 중에도 탐색 음악 그대로', params: { adaptive: false } },
    { label: '개념', color: D.C.on, sub: '적응형: 강도에 따라 층이 마디마다 켜짐', params: { adaptive: true } },
  ],
  init: () => ({ f: 0, x: 0.1, m: createMusic(), hist: [] }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    s.x = intensityAt(frame);
    if (params.adaptive) stepMusic(s.m, s.x, frame, { bar: BAR, fade: FADE });
    s.hist.push({ x: s.x, g: [...s.m.gains] });
  },
  trace: (s) => ({ x: +s.x.toFixed(2), g: s.m.gains.map((g) => +g.toFixed(2)) }),
  draw(ctx, s, { params, assets }) {
    U.panel(ctx, { sky: s.x > 0.5 ? ['#f3b6a6', '#f8e0d6'] : ['#b9dcf2', '#e6f4fb'] });
    ctx.fillStyle = '#7aa95c'; ctx.fillRect(0, 90, 320, 14);
    if (assets.hero) D.sprite(ctx, assets.hero, 90, 91, 30);
    const alive = s.f < 168;
    if (assets.blob && alive) for (let k = 0; k < 2; k++) D.sprite(ctx, assets.blob, enemyX(s.f, k), 91, 18, { alpha: s.f > 156 ? (168 - s.f) / 12 : 1 });
    if (s.f >= 100 && s.f < 160 && s.f % 12 < 5) { ctx.fillStyle = D.C.accent; ctx.beginPath(); ctx.arc(122, 78, 6, 0, 7); ctx.fill(); }
    const phase = s.f < 50 ? '탐색' : s.f < 100 ? '적 발견' : s.f < 160 ? '전투' : '정리';
    U.card(ctx, `${phase} · 전투 강도 ${s.x.toFixed(2)}`, 8, 36, s.x > 0.5 ? D.C.off : U.INK, 9);
    // 지금 울리는 층 칩
    STEMS.forEach((st, i) => {
      const g = s.m.gains[i], x = 168 + i * 37;
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(x, 48, 34, 14);
      ctx.fillStyle = COLS[i]; ctx.fillRect(x, 48, Math.round(34 * g), 14);
      U.label(ctx, st.name, x + 17, 55, g > 0.5 ? '#fff' : '#5b5f6b', 8, 'center');
    });
    U.label(ctx, `울리는 층 ${s.m.gains.filter((g) => g > 0.5).length}개`, 312, 38, U.INK, 9, 'right');
    // 아래: 강도 곡선과 스템 타임라인 (세로선 = 마디 경계)
    ctx.fillStyle = 'rgba(27,31,39,0.1)';
    for (let f = 0; f <= FRAMES; f += BAR) ctx.fillRect(colX(f), 108, 1, 70);
    U.label(ctx, '강도', 6, 118, U.INK, 8);
    U.polyline(ctx, s.hist.map((h, i) => ({ x: colX(i), y: 130 - h.x * 20 })), U.INK, 1.5);
    STEMS.forEach((st, r) => {
      const y0 = 136 + r * 11, H = 8;
      U.label(ctx, st.name, 6, y0 + 4, COLS[r], 8);
      ctx.fillStyle = 'rgba(27,31,39,0.06)'; ctx.fillRect(TX, y0, TW, H);
      ctx.fillStyle = COLS[r];
      s.hist.forEach((h, i) => { const hh = Math.round(h.g[r] * H); if (hh) ctx.fillRect(colX(i), y0 + H - hh, colX(i + 1) - colX(i), hh); });
    });
  },
};
