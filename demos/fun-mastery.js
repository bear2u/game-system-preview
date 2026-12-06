import * as D from '../src/engine/draw.js';
import { masteryCurve, segmentRates } from '../src/core/fun-a.js';
import { card } from '../src/engine/fun-a-ui.js';

const TRIES = 24, SEG = 8, EACH = 11;
const TOP = 104; // 발판 윗면
const A = { x: 0, w: 70 }, B = { x: 118, w: 56 };
const FROM = 54, TO = B.x + 18;

export default {
  id: 'fun-mastery',
  keys: [],
  frames: TRIES * EACH + 36,
  variants: [{ label: '개념', color: D.C.info, sub: '같은 구덩이 점프를 24번 연습 (가상 플레이어)', params: {} }],
  init: () => ({ rand: D.rng(1), results: [], cur: null, t: 0, f: 0 }),
  update(s, inp, { frame }) {
    s.f = frame;
    if (frame % EACH === 0 && s.results.length < TRIES && !s.cur) {
      s.cur = { n: s.results.length, ok: s.rand() < masteryCurve(s.results.length) };
      s.t = 0;
    }
    if (!s.cur) return;
    s.t++;
    if (s.t === EACH) { s.results.push(s.cur.ok); s.last = s.cur; s.cur = null; }
  },
  trace: (s) => ({ n: s.results.length, rates: segmentRates(s.results, SEG).map((r) => Math.round(r * 100)) }),
  draw(ctx, s, { assets }) {
    D.background(ctx, { hills: false, pit: true });
    D.solids(ctx, [{ x: A.x, y: TOP, w: A.w, h: 180 - TOP }, { x: B.x, y: TOP, w: B.w, h: 180 - TOP }]);
    // 지금 시도: 성공이면 건너편에 닿고, 실패면 구덩이로 떨어진다
    const c = s.cur;
    if (c) {
      const k = s.t / EACH;
      let x, y;
      if (c.ok) { x = FROM + (TO - FROM) * k; y = TOP - Math.sin(k * Math.PI) * 30; }
      else { x = FROM + (TO - FROM) * 0.55 * Math.min(1, k / 0.6); y = k < 0.6 ? TOP - Math.sin((k / 0.6) * Math.PI * 0.6) * 20 : TOP - 19 + (k - 0.6) * 150; }
      D.sprite(ctx, assets.hero, x, y + 1, 30);
    } else D.sprite(ctx, assets.hero, s.last?.ok ? TO : FROM, TOP + 1, 30);
    D.text(ctx, `시도 ${s.results.length}/${TRIES}번`, 8, 32, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)' });
    // 시도 기록 점: 초록 성공, 빨강 실패 (8번씩 한 구간)
    card(ctx, 4, 136, 172, 38, 'rgba(255,255,255,0.88)');
    D.text(ctx, '시도 기록', 10, 145, { size: 8, color: '#6b7280' });
    s.results.forEach((ok, i) => {
      ctx.fillStyle = ok ? D.C.on : D.C.off;
      ctx.beginPath(); ctx.arc(14 + i * 6.2 + Math.floor(i / SEG) * 6, 162, 2.6, 0, 7); ctx.fill();
    });
    // 구간별 성공률: 측정값
    const rates = segmentRates(s.results, SEG);
    const gx = 196, base = 156, h = 100;
    card(ctx, 182, 26, 132, 148);
    D.text(ctx, '구간별 성공률 (8번씩)', 190, 36, { size: 9 });
    ctx.fillStyle = 'rgba(27,31,39,0.3)'; ctx.fillRect(gx - 4, base, 116, 1);
    const tops = [];
    rates.forEach((r, i) => {
      const x = gx + i * 38;
      const done = s.results.length >= (i + 1) * SEG;
      ctx.fillStyle = done ? D.C.info : 'rgba(62,99,221,0.4)';
      ctx.fillRect(x, base - r * h, 26, r * h);
      tops.push([x + 13, base - r * h]);
      D.text(ctx, `${Math.round(r * 100)}%`, x + 13, base - r * h - 8, { size: 9, align: 'center' });
      D.text(ctx, `${i * SEG + 1}~${(i + 1) * SEG}`, x + 13, base + 8, { size: 8, align: 'center', color: '#6b7280' });
      if (i > 0 && done) {
        const g = Math.round(r * 100) - Math.round(rates[i - 1] * 100);
        D.text(ctx, `+${g}%p`, x + 13, base - 12, { size: 9, align: 'center', color: D.C.white, bg: g >= 20 ? D.C.on : D.C.accent });
      }
    });
    ctx.strokeStyle = D.C.ink; ctx.lineWidth = 1.5; ctx.beginPath();
    tops.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); ctx.lineWidth = 1;
  },
};
