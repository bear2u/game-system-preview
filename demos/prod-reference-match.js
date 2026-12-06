import { grade, matchGain, colorGap } from '../src/core/prod.js';
import * as D from '../src/engine/draw.js';
import { plainBg, card, mono, rgbStr, MUTED } from '../src/engine/prod-ui.js';

// 같은 구도의 노을 사진(목표)과 게임 화면. 영역: [넓이 비율, 게임 색, 사진 색]
const REGIONS = {
  sky: [0.55, [143, 211, 255], [242, 150, 90]],
  sun: [0.05, [255, 250, 220], [255, 220, 140]],
  hill: [0.15, [148, 209, 164], [110, 70, 90]],
  ground: [0.2, [108, 192, 74], [70, 50, 45]],
  hero: [0.05, [62, 99, 221], [40, 40, 60]],
};
const mean = (k) => [0, 1, 2].map((c) => Object.values(REGIONS).reduce((s, r) => s + r[0] * r[k][c], 0));
const SCENE = mean(1), PHOTO = mean(2);
const PASSES = [30, 62, 94, 126];
const BY_MEMORY = [1.1, 0.97, 0.85]; // 참조 없이 "노을이니까 빨강 올리고 파랑 내림"을 매번 같은 만큼
export const REF = { SCENE, PHOTO, BY_MEMORY, passes: PASSES.length };

function scene(ctx, x, y, w, h, col) {
  ctx.fillStyle = rgbStr(col('sky')); ctx.fillRect(x, y, w, h);
  ctx.fillStyle = rgbStr(col('sun')); ctx.beginPath(); ctx.arc(x + w * 0.7, y + h * 0.42, h * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = rgbStr(col('hill'));
  ctx.beginPath(); ctx.moveTo(x, y + h * 0.62); ctx.lineTo(x + w * 0.3, y + h * 0.48); ctx.lineTo(x + w * 0.6, y + h * 0.6); ctx.lineTo(x + w, y + h * 0.5); ctx.lineTo(x + w, y + h * 0.75); ctx.lineTo(x, y + h * 0.75); ctx.fill();
  ctx.fillStyle = rgbStr(col('ground')); ctx.fillRect(x, y + h * 0.75, w, h * 0.25);
  ctx.fillStyle = rgbStr(col('hero')); ctx.fillRect(x + w * 0.25, y + h * 0.58, w * 0.06, h * 0.17);
}

export default {
  id: 'prod-reference-match',
  keys: [],
  frames: 200,
  variants: [
    { label: '개념', color: D.C.off, sub: '참조 없이 기억으로 "노을 느낌"', params: { ref: false } },
    { label: '개념', color: D.C.on, sub: '사진 타깃을 옆에 두고 평균색 차이를 줄임', params: { ref: true } },
  ],
  init: () => ({ gain: [1, 1, 1], gaps: [Math.round(colorGap(SCENE, PHOTO))], f: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (PASSES.includes(frame)) {
      s.gain = params.ref ? matchGain(s.gain, SCENE, PHOTO) : s.gain.map((g, i) => g * BY_MEMORY[i]);
      s.gaps.push(Math.round(colorGap(grade(SCENE, s.gain), PHOTO)));
    }
  },
  trace: (s) => ({ gaps: s.gaps.join('→'), gain: s.gain.map((g) => +g.toFixed(2)).join(',') }),
  draw(ctx, s, { params }) {
    plainBg(ctx);
    const W = 140, H = 78, Y = 46;
    D.text(ctx, 'Δ = 사진과 화면의 평균색 거리(RGB)', 308, 30, { size: 8, color: MUTED, align: 'right' });
    const done = s.gaps.length - 1 === PASSES.length;
    D.text(ctx, '목표 사진', 12, 40, { size: 9, color: MUTED });
    if (params.ref || done) scene(ctx, 10, Y, W, H, (k) => REGIONS[k][2]);
    else { ctx.fillStyle = '#c9cfdb'; ctx.fillRect(10, Y, W, H); D.text(ctx, '보지 않고 작업', 80, Y + H / 2, { size: 10, color: MUTED, align: 'center' }); }
    if (!params.ref && done) D.text(ctx, '끝나고 나서 비교', 80, Y + H - 8, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'center' });
    D.text(ctx, `게임 화면 (${s.gaps.length - 1}번 고침)`, 170, 40, { size: 9, color: MUTED });
    scene(ctx, 170, Y, W, H, (k) => grade(REGIONS[k][1], s.gain));
    // 평균색 견본과 Δ 기록
    card(ctx, 6, 130, D.PANEL_W - 12, 46);
    const cur = grade(SCENE, s.gain);
    ctx.fillStyle = rgbStr(PHOTO); ctx.fillRect(12, 136, 14, 14);
    ctx.fillStyle = rgbStr(cur); ctx.fillRect(28, 136, 14, 14);
    D.text(ctx, '평균색 사진 | 화면', 48, 143, { size: 8, color: MUTED });
    const last = s.gaps.at(-1);
    const good = last < 20;
    D.text(ctx, `Δ ${last}`, 308, 143, { size: 12, align: 'right', color: good ? D.C.on : D.C.off });
    mono(ctx, `Δ ${s.gaps.join(' → ')}`, 12, 164, { size: 9, color: done ? (good ? D.C.on : D.C.off) : D.C.ink });
    if (done) D.text(ctx, good ? '평균 색감이 사진과 맞음' : '초록이 남아 사진과 다름', 308, 164, { size: 9, color: D.C.white, bg: good ? D.C.on : D.C.off, align: 'right' });
  },
};
