import { bisect, linearSearch, buildAt, jumpApex, jumpClears } from '../src/core/prod.js';
import * as D from '../src/engine/draw.js';
import { plainBg, tag, card, mono, verdict, MUTED } from '../src/engine/prod-ui.js';

// 커밋 32개. 23번 커밋이 '중력 상수 정리'에서 중력을 두 배로 바꿔 점프가 턱(48px)을 못 넘게 됐다.
const N = 32, CULPRIT = 23, LEDGE = 48, MIN_PER_CHECK = 8;
const BASE = { jumpV: 7, gravity: 0.35 };
const COMMITS = Array.from({ length: N }, (_, i) => (i + 1 === CULPRIT ? { gravity: 0.7 } : { note: i + 1 }));
const isBad = (i) => !jumpClears(buildAt(BASE, COMMITS, i), LEDGE);
export const BIS = { N, CULPRIT, LEDGE, BASE, COMMITS, isBad };

const START = 16, STEP = 9;
const X0 = 16, CW = 9, ROW_Y = 50;

export default {
  id: 'prod-bisect',
  keys: [],
  frames: 290,
  variants: [
    { label: 'OFF', sub: '순차 탐색: 1번 커밋부터 하나씩', params: { bisect: false } },
    { label: 'ON', sub: '이분 탐색: 가운데를 확인해 절반씩', params: { bisect: true } },
  ],
  init: ({ params }) => {
    const plan = params.bisect ? bisect(N, isBad) : linearSearch(N, isBad);
    return { plan, done: 0, f: 0, found: false };
  },
  update(s, inp, { frame }) {
    s.f = frame;
    const k = Math.floor((frame - START) / STEP);
    const done = Math.max(0, Math.min(s.plan.checks.length, k));
    if (done > s.done) {
      s.done = done;
      if (done === s.plan.checks.length) s.found = true;
    }
  },
  trace: (s) => ({ done: s.done, checked: s.plan.checks.slice(0, s.done).map((c) => c.commit).join(','), found: s.found }),
  draw(ctx, s, { params }) {
    plainBg(ctx);
    tag(ctx, '커밋 32개 · 확인 1번 = 빌드 + 점프 테스트 (시뮬레이션)', 30);
    const checks = s.plan.checks.slice(0, s.done);
    // 후보 범위
    let lo = 0, hi = N;
    for (const c of checks) { if (params.bisect) { if (c.bad) hi = c.commit; else lo = c.commit; } else if (!c.bad) lo = c.commit; else hi = c.commit; }
    if (s.found) lo = s.plan.culprit - 1, hi = s.plan.culprit;
    ctx.fillStyle = 'rgba(255,178,36,0.35)';
    ctx.fillRect(X0 + lo * CW - 2, ROW_Y - 3, (hi - lo) * CW + 3, 20);
    for (let i = 1; i <= N; i++) {
      const c = checks.find((q) => q.commit === i);
      ctx.fillStyle = c ? (c.bad ? D.C.off : D.C.on) : '#c3c9d4';
      ctx.fillRect(X0 + (i - 1) * CW, ROW_Y, CW - 2, 14);
      if (s.found && i === s.plan.culprit) { ctx.strokeStyle = D.C.ink; ctx.lineWidth = 2; ctx.strokeRect(X0 + (i - 1) * CW - 1, ROW_Y - 1, CW, 16); }
    }
    for (const i of [1, 8, 16, 24, 32]) mono(ctx, `${i}`, X0 + (i - 1) * CW + 3, ROW_Y + 22, { size: 8, color: MUTED, align: 'center' });
    // 지금 확인 중인 커밋
    const cur = s.plan.checks[s.done];
    if (cur && s.f >= START) {
      const x = X0 + (cur.commit - 1) * CW + 3;
      ctx.fillStyle = D.C.ink;
      ctx.beginPath(); ctx.moveTo(x - 4, ROW_Y - 9); ctx.lineTo(x + 4, ROW_Y - 9); ctx.lineTo(x, ROW_Y - 3); ctx.fill();
    }
    // 아래: 확인 중인 빌드로 점프 테스트
    card(ctx, 6, 84, 150, 66);
    const show = cur || checks.at(-1);
    if (show) {
      const apex = jumpApex(buildAt(BASE, COMMITS, show.commit));
      const ph = cur ? ((s.f - START) % STEP) / (STEP - 1) : 1;
      const h = apex * 0.6 * Math.sin(Math.PI * Math.min(1, ph));
      const G = 144;
      ctx.fillStyle = '#8a5a3b'; ctx.fillRect(98, G - LEDGE * 0.6, 54, LEDGE * 0.6);
      ctx.fillStyle = D.C.grass; ctx.fillRect(98, G - LEDGE * 0.6, 54, 3);
      ctx.fillStyle = D.C.info; ctx.fillRect(70, G - 12 - h, 9, 12);
      ctx.strokeStyle = 'rgba(27,31,39,0.35)'; ctx.setLineDash([3, 2]);
      ctx.beginPath(); ctx.moveTo(60, G - apex * 0.6); ctx.lineTo(96, G - apex * 0.6); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = D.C.ink; ctx.fillRect(10, G, 142, 2);
      D.text(ctx, `빌드 #${show.commit}`, 12, 93, { size: 9 });
      mono(ctx, `최고 ${Math.round(apex)}px`, 12, 106, { size: 8, color: apex >= LEDGE ? D.C.on : D.C.off });
      mono(ctx, `턱 ${LEDGE}px`, 12, 118, { size: 8, color: MUTED });
      const last = checks.at(-1);
      if (last) D.text(ctx, `#${last.commit} ${last.bad ? '버그' : '정상'}`, 12, 134, { size: 9, color: D.C.white, bg: last.bad ? D.C.off : D.C.on });
    }
    // 오른쪽: 확인 횟수와 걸린 시간
    card(ctx, 162, 84, 152, 66);
    const n = s.done;
    D.text(ctx, '확인 횟수', 170, 95, { size: 9, color: MUTED });
    D.text(ctx, `${n}번`, 306, 95, { size: 12, align: 'right', color: params.bisect ? D.C.on : D.C.ink });
    D.text(ctx, '남은 후보', 170, 113, { size: 9, color: MUTED });
    D.text(ctx, `${hi - lo}개`, 306, 113, { size: 11, align: 'right' });
    const mins = n * MIN_PER_CHECK;
    D.text(ctx, `걸린 시간 (1번 ${MIN_PER_CHECK}분)`, 170, 131, { size: 9, color: MUTED });
    D.text(ctx, mins >= 60 ? `${Math.floor(mins / 60)}시간 ${mins % 60}분` : `${mins}분`, 306, 131, { size: 11, align: 'right' });
    if (s.found) verdict(ctx, `커밋 #${s.plan.culprit}(중력 0.35 → 0.7) · ${n}번 확인`, true, 166, D.PANEL_W, params.bisect ? D.C.on : D.C.off);
    else verdict(ctx, params.bisect ? '가운데 커밋을 확인 → 버그면 앞쪽 절반, 정상이면 뒤쪽 절반' : '정상이면 다음 커밋으로 한 칸씩', true, 166, D.PANEL_W, DARKBG);
  },
};
const DARKBG = 'rgba(27,31,39,0.7)';
