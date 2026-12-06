import { applyLook, warmSpread } from '../src/core/prod.js';
import * as D from '../src/engine/draw.js';
import { plainBg, card, mono, rgbStr, MUTED } from '../src/engine/prod-ui.js';

// 에셋 6개를 서로 다른 사람이 각자 고른 색으로 만든다. ON은 같은 룩(차갑고 건조한 분위기)을 모두에 입힌다.
const ASSETS = [
  { name: '하늘', rgb: [120, 190, 255], at: 14 },
  { name: '땅', rgb: [108, 192, 74], at: 34 },
  { name: '나무', rgb: [40, 200, 60], at: 54 },
  { name: '바위', rgb: [230, 140, 60], at: 74 },
  { name: '집', rgb: [190, 80, 200], at: 94 },
  { name: '주인공', rgb: [255, 90, 90], at: 114 },
];
const LOOK = { name: '차갑고 건조', tint: [150, 180, 210], amount: 0.5, sat: 0.25, contrast: 1.1 };
export const LOOKDEV = { ASSETS, LOOK };

function scene(ctx, n, col) {
  const has = (i) => i < n;
  ctx.fillStyle = has(0) ? rgbStr(col(0)) : '#e9edf3'; ctx.fillRect(10, 40, 300, 88);
  if (has(1)) { ctx.fillStyle = rgbStr(col(1)); ctx.fillRect(10, 112, 300, 16); }
  else { ctx.strokeStyle = '#c3c9d4'; ctx.strokeRect(10.5, 112.5, 299, 15); }
  if (has(2)) { ctx.fillStyle = rgbStr(col(2)); ctx.beginPath(); ctx.arc(60, 78, 18, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(57, 92, 6, 20); }
  if (has(3)) { ctx.fillStyle = rgbStr(col(3)); ctx.beginPath(); ctx.ellipse(120, 108, 22, 10, 0, Math.PI, 0); ctx.fill(); }
  if (has(4)) { ctx.fillStyle = rgbStr(col(4)); ctx.fillRect(196, 76, 46, 36); ctx.beginPath(); ctx.moveTo(190, 78); ctx.lineTo(219, 56); ctx.lineTo(248, 78); ctx.fill(); }
  if (has(5)) { ctx.fillStyle = rgbStr(col(5)); ctx.fillRect(272, 88, 12, 24); ctx.beginPath(); ctx.arc(278, 84, 6, 0, Math.PI * 2); ctx.fill(); }
}

export default {
  id: 'prod-lookdev',
  keys: [],
  frames: 200,
  variants: [
    { label: '개념', color: D.C.off, sub: '룩 없음: 에셋마다 만든 사람이 색을 정함', params: { look: false } },
    { label: '개념', color: D.C.on, sub: '룩 개발: 정한 룩을 모든 에셋에 똑같이', params: { look: true } },
  ],
  init: () => ({ n: 0, f: 0, spread: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    s.n = ASSETS.filter((a) => frame >= a.at).length;
    const cols = ASSETS.slice(0, s.n).map((a) => (params.look ? applyLook(a.rgb, LOOK) : a.rgb));
    s.spread = cols.length ? Math.round(warmSpread(cols)) : 0;
  },
  trace: (s) => ({ n: s.n, spread: s.spread }),
  draw(ctx, s, { params }) {
    plainBg(ctx);
    const col = (i) => (params.look ? applyLook(ASSETS[i].rgb, LOOK) : ASSETS[i].rgb);
    scene(ctx, s.n, col);
    // 에셋 색 견본
    card(ctx, 6, 132, D.PANEL_W - 12, 44);
    ASSETS.forEach((a, i) => {
      const x = 12 + i * 34;
      if (i < s.n) { ctx.fillStyle = rgbStr(col(i)); ctx.fillRect(x, 138, 28, 12); }
      else { ctx.strokeStyle = '#c3c9d4'; ctx.strokeRect(x + 0.5, 138.5, 27, 11); }
      D.text(ctx, a.name, x + 14, 158, { size: 8, color: MUTED, align: 'center' });
    });
    D.text(ctx, '색온도 편차', 306, 140, { size: 8, color: MUTED, align: 'right' });
    D.text(ctx, `${s.spread}`, 306, 155, { size: 13, color: s.spread > 40 ? D.C.off : D.C.on, align: 'right' });
    mono(ctx, '(빨강-파랑)의 표준편차', 306, 169, { size: 7, color: MUTED, align: 'right' });
    if (params.look) {
      card(ctx, 10, 26, 118, 30, 'rgba(27,31,39,0.78)');
      D.text(ctx, `룩: ${LOOK.name}`, 16, 34, { size: 9, color: D.C.white });
      ctx.fillStyle = rgbStr(LOOK.tint); ctx.fillRect(16, 43, 10, 8);
      mono(ctx, `채도 ${LOOK.sat * 100}% · 대비 ${LOOK.contrast}`, 30, 47, { size: 8, color: '#c9cfdb' });
    }
    if (s.n === ASSETS.length) {
      D.text(ctx, params.look ? '한 장면처럼 보임' : '에셋마다 따로 놂', 304, 34, { size: 10, color: D.C.white, bg: params.look ? D.C.on : D.C.off, align: 'right' });
    }
  },
};
