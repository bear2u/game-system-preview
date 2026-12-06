import { reviewScores } from '../src/core/prod.js';
import * as D from '../src/engine/draw.js';
import { plainBg, tag, card, MUTED } from '../src/engine/prod-ui.js';

// 레벨 시안 3개. quality는 결과물 자체의 점수, bias는 이름을 볼 때 평가자에게 생기는 선입견이다.
const ENTRIES = [
  { id: 'A', author: '팀장', quality: 5 },
  { id: 'B', author: '신입', quality: 8 },
  { id: 'C', author: '외주', quality: 6 },
];
const BIAS = { 팀장: 3, 신입: -2, 외주: -1 };
export const BLIND = { ENTRIES, BIAS };
const SCORE_AT = [40, 70, 100], RANK_AT = 135, REVEAL_AT = 165;

// 시안 썸네일: 품질이 높을수록 발판 배치가 다양하고 보석 길이 이어진다
function thumb(ctx, x, y, e) {
  ctx.fillStyle = '#bfe6ff'; ctx.fillRect(x, y, 84, 48);
  ctx.fillStyle = '#8a5a3b'; ctx.fillRect(x, y + 42, 84, 6);
  const plats = { A: [[6, 32, 20], [34, 32, 20], [60, 32, 20]], B: [[6, 34, 16], [26, 26, 14], [44, 18, 14], [62, 28, 16]], C: [[8, 30, 22], [40, 22, 18], [64, 32, 14]] }[e.id];
  ctx.fillStyle = '#6cc04a';
  for (const [px, py, w] of plats) ctx.fillRect(x + px, y + py, w, 4);
  ctx.fillStyle = '#ffb224';
  for (const [px, py, w] of plats.slice(0, e.quality > 6 ? 4 : 2)) ctx.fillRect(x + px + w / 2 - 2, y + py - 7, 4, 4);
}

export default {
  id: 'prod-blind-review',
  keys: [],
  frames: 220,
  variants: [
    { label: '개념', color: D.C.off, sub: '이름 공개: 누가 만들었는지 보고 평가', params: { blind: false } },
    { label: '개념', color: D.C.on, sub: '블라인드: 결과물만 보고 평가', params: { blind: true } },
  ],
  init: ({ params }) => ({ scored: 0, ranked: false, revealed: false, f: 0, result: reviewScores(ENTRIES, { blind: params.blind, bias: BIAS }) }),
  update(s, inp, { frame }) {
    s.f = frame;
    s.scored = SCORE_AT.filter((t) => frame >= t).length;
    s.ranked = frame >= RANK_AT;
    s.revealed = frame >= REVEAL_AT;
  },
  trace: (s) => ({ scored: s.scored, rank: s.result.map((e) => `${e.id}:${e.score}`).join(' ') }),
  draw(ctx, s, { params }) {
    plainBg(ctx);
    tag(ctx, '같은 레벨 시안 3개 · 같은 평가자', 30);
    const top = s.result[0];
    ENTRIES.forEach((e, i) => {
      const x = 12 + i * 102, y = 42;
      const isTop = s.ranked && e.id === top.id;
      card(ctx, x - 4, y - 4, 92, 104, isTop ? 'rgba(255,178,36,0.45)' : undefined);
      thumb(ctx, x, y, e);
      const hide = params.blind && !s.revealed;
      D.text(ctx, hide ? `시안 #${i + 1}` : `시안 ${e.id}`, x + 2, y + 58, { size: 10 });
      D.text(ctx, hide ? '만든 사람: ?' : `만든 사람: ${e.author}`, x + 2, y + 72, { size: 9, color: hide ? MUTED : params.blind ? MUTED : D.C.info });
      const r = s.result.find((q) => q.id === e.id);
      if (i < s.scored) {
        D.bar(ctx, x + 2, y + 84, 54, 7, r.score / 10, isTop ? D.C.accent : '#9aa1ae');
        D.text(ctx, `${r.score}점`, x + 82, y + 88, { size: 10, align: 'right' });
      }
    });
    if (s.ranked) {
      const q = ENTRIES.find((e) => e.id === top.id);
      const msg = params.blind
        ? `1위 ${s.revealed ? `시안 ${q.id}(${q.author})` : `시안 #${ENTRIES.indexOf(q) + 1}`} · 품질 ${q.quality}점, 이름 영향 0`
        : `1위 시안 ${q.id}(${q.author}) · 품질 ${q.quality}점에 이름 덕분 +${BIAS[q.author]}점`;
      D.text(ctx, msg, D.PANEL_W / 2, 164, { size: 10, color: D.C.white, bg: params.blind ? D.C.on : D.C.off, align: 'center' });
    } else D.text(ctx, '평가 중…', D.PANEL_W / 2, 164, { size: 10, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'center' });
  },
};
