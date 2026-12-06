import { isDominated, tradeoff } from '../src/core/fun-b.js';
import * as D from '../src/engine/draw.js';
import { card, tag, MUTED } from '../src/engine/fun-b-ui.js';

const STATS = ['공격', '방어', '속도'];
const CARDS = [{ x: 14, y: 40 }, { x: 166, y: 40 }];
const CW = 140, CH = 98;
const HOVER = [[14, 84], [84, 154]];

function sword(ctx, x, y, big) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.7);
  ctx.fillStyle = '#c9ced8'; ctx.fillRect(-3 - (big ? 2 : 0), -22, 6 + (big ? 4 : 0), 26);
  ctx.fillStyle = '#7b5a3a'; ctx.fillRect(-8, 4, 16, 3); ctx.fillRect(-2, 7, 4, 8);
  ctx.restore();
}
function shield(ctx, x, y) {
  ctx.fillStyle = '#3e63dd'; ctx.beginPath();
  ctx.moveTo(x - 11, y - 12); ctx.lineTo(x + 11, y - 12); ctx.lineTo(x + 11, y + 2); ctx.quadraticCurveTo(x, y + 14, x - 11, y + 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffb224'; ctx.fillRect(x - 2, y - 10, 4, 18);
}
function cursor(ctx, x, y) {
  ctx.fillStyle = D.C.white; ctx.strokeStyle = D.C.ink; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 16); ctx.lineTo(x + 4, y + 12); ctx.lineTo(x + 8, y + 19); ctx.lineTo(x + 10, y + 18); ctx.lineTo(x + 7, y + 11); ctx.lineTo(x + 12, y + 11); ctx.closePath();
  ctx.fill(); ctx.stroke(); ctx.lineWidth = 1;
}

export default {
  id: 'fun-choice',
  keys: [],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '한쪽이 모든 면에서 나음', params: { options: [
      { name: '강철 검', icon: 'sword', s: { 공격: 8, 방어: 5, 속도: 6 } },
      { name: '나무 검', icon: 'sword', s: { 공격: 5, 방어: 4, 속도: 6 } }] } },
    { label: 'ON', sub: '고르면 무언가를 포기함', params: { options: [
      { name: '대검', icon: 'big', s: { 공격: 9, 방어: 3, 속도: 4 } },
      { name: '방패', icon: 'shield', s: { 공격: 4, 방어: 9, 속도: 5 } }] } },
  ],
  init: () => ({ f: 0 }),
  update(s, inp, { frame }) { s.f = frame; },
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#eef1f6'; ctx.fillRect(0, 0, 320, 180);
    const [A, B] = params.options;
    const hover = HOVER.findIndex(([a, b]) => s.f >= a && s.f < b);
    const verdict = s.f >= HOVER[1][1];
    let costly = 0;
    params.options.forEach((o, i) => {
      const other = params.options[1 - i];
      const dom = isDominated(o.s, other.s);
      const t = tradeoff(o.s, other.s);
      if (t.losses.length && t.gains.length) costly++;
      const { x, y } = CARDS[i];
      const lit = hover === i || verdict;
      card(ctx, x, y, CW, CH, verdict && dom ? 'rgba(210,214,222,0.9)' : 'rgba(255,255,255,0.95)');
      if (lit) { ctx.strokeStyle = verdict && dom ? D.C.off : D.C.info; ctx.lineWidth = 2; D.roundRect(ctx, x, y, CW, CH, 5); ctx.stroke(); ctx.lineWidth = 1; }
      if (o.icon === 'shield') shield(ctx, x + 18, y + 18); else sword(ctx, x + 18, y + 20, o.icon === 'big');
      D.text(ctx, o.name, x + 36, y + 16, { size: 11 });
      STATS.forEach((k, j) => {
        const yy = y + 38 + j * 16;
        D.text(ctx, k, x + 8, yy, { size: 9, color: MUTED });
        ctx.fillStyle = 'rgba(27,31,39,0.12)'; ctx.fillRect(x + 34, yy - 4, 60, 8);
        ctx.fillStyle = D.C.ink; ctx.fillRect(x + 34, yy - 4, o.s[k] * 6, 8);
        if (lit) {
          const d = o.s[k] - other.s[k];
          if (d !== 0) D.text(ctx, `${d > 0 ? '+' : ''}${d}`, x + 102, yy, { size: 9, color: D.C.white, bg: d > 0 ? D.C.on : D.C.off });
        }
      });
      if (lit) {
        const lose = t.losses.map(([k, d]) => `${k} ${d}`).join(', ');
        D.text(ctx, lose ? `포기: ${lose}` : '포기할 것 없음', x + CW / 2, y + CH - 8, { size: 9, color: lose ? D.C.off : D.C.on, align: 'center' });
      }
      if (verdict && dom) D.text(ctx, '고를 이유 없음', x + CW / 2, y + 46, { size: 12, color: D.C.white, bg: D.C.off, align: 'center', pad: 4 });
    });
    if (hover >= 0) cursor(ctx, CARDS[hover].x + CW - 22, CARDS[hover].y + 6);
    D.text(ctx, '둘 중 하나만 가질 수 있다', 160, 30, { size: 9, color: MUTED, align: 'center' });
    if (verdict) {
      const meaningful = costly === 2;
      D.text(ctx, meaningful ? `고민할 가치 있음 (맞바꿈 있는 선택지 ${costly}/2)` : `정답이 뻔함 (맞바꿈 있는 선택지 ${costly}/2)`, 160, 160, { size: 10, color: D.C.white, bg: meaningful ? D.C.on : D.C.off, align: 'center', pad: 4 });
    }
    tag(ctx, 320, '개념', 12);
  },
};
