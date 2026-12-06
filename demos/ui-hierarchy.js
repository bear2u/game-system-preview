import { attentionOrder } from '../src/core/ui-a.js';
import * as D from '../src/engine/draw.js';
import { card } from '../src/engine/ui-a-ui.js';

const HUD_BG = '#2a303b';
const GROUND = 132;
const HITS = [30, 80, 130, 180];
const CHAT = ['길드원A: 안녕하세요', '길드원B: 오늘 레이드?', '길드원A: 저 갈게요', '길드원C: 저도요', '길드원B: 8시에 모여요'];
// 위치는 두 화면이 같다. 다른 것은 크기와 색뿐이다
const BOX = {
  채팅: { x: 8, y: 40, w: 132, h: 32 },
  퀘스트: { x: 186, y: 40, w: 126, h: 20 },
  체력: { x: 8, y: 146, w: 150, h: 28 },
  화살: { x: 226, y: 146, w: 86, h: 28 },
};
const FLAT = { size: 9, color: '#8b93a7' };
const STYLE = {
  flat: { 채팅: FLAT, 퀘스트: FLAT, 체력: FLAT, 화살: FLAT },
  layered: { 채팅: { size: 8, color: '#5b616e' }, 퀘스트: { size: 9, color: '#8b93a7' }, 체력: { size: 16, color: '#ff6369' }, 화살: { size: 11, color: '#8b93a7' } },
};
const NAMES = ['채팅', '퀘스트', '체력', '화살']; // 읽는 순서 (왼쪽 위부터)

export default {
  id: 'ui-hierarchy',
  keys: [],
  frames: 230,
  variants: [
    { label: 'OFF', sub: 'HUD 4개가 모두 같은 크기·같은 회색', params: { style: 'flat' } },
    { label: 'ON', sub: '체력은 크고 빨갛게, 채팅은 작고 옅게', params: { style: 'layered' } },
  ],
  init: ({ params }) => {
    const st = STYLE[params.style];
    const order = attentionOrder(NAMES.map((name) => ({ name, ...st[name] })), HUD_BG);
    return { st, order, hp: 100, hitAt: -99, f: 0 };
  },
  update(s, inp, { frame }) {
    s.f = frame;
    if (HITS.includes(frame)) { s.hp -= 20; s.hitAt = frame; D.popup(s, '-20', 150, GROUND - 40, D.C.off, 30); }
  },
  trace: (s) => `${s.hp} ${s.order.map((o) => `${o.name}${Math.round(o.score)}`).join(' ')}`,
  draw(ctx, s, { assets }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 60 }]);
    const lunge = s.f - s.hitAt < 10 ? 12 : 0;
    D.sprite(ctx, assets.hero, 120, GROUND + 1, 40, { flash: s.f - s.hitAt < 6 ? 1 : 0 });
    D.sprite(ctx, assets.blob, 196 - lunge, GROUND + 1, 26, { flip: true });
    const rank = Object.fromEntries(s.order.map((o, i) => [o.name, i + 1]));
    const hpRank = rank['체력'];
    for (const name of NAMES) {
      const b = BOX[name], st = s.st[name];
      card(ctx, b.x, b.y, b.w, b.h, HUD_BG, 4);
      const cy = b.y + b.h / 2;
      if (name === '채팅') {
        const n = 2 + Math.min(3, Math.floor(s.f / 60));
        CHAT.slice(n - 2, n).forEach((line, i) => D.text(ctx, line, b.x + 6, b.y + 9 + i * 13, { size: st.size, color: st.color, weight: 600 }));
      } else if (name === '퀘스트') {
        D.text(ctx, '슬라임 처치 2/5', b.x + 6, cy, { size: st.size, color: st.color, weight: 600 });
      } else if (name === '화살') {
        D.text(ctx, '화살 12', b.x + 6, cy, { size: st.size, color: st.color, weight: 700 });
      } else if (st.size > 12) {
        // 굵은 체력 막대: 높이 = 크기
        ctx.fillStyle = '#4a2026'; ctx.fillRect(b.x + 5, cy - st.size / 2, b.w - 10, st.size);
        ctx.fillStyle = s.f - s.hitAt < 6 ? D.C.white : st.color; ctx.fillRect(b.x + 5, cy - st.size / 2, ((b.w - 10) * s.hp) / 100, st.size);
        D.text(ctx, `체력 ${s.hp}`, b.x + 10, cy, { size: 11, color: D.C.white, weight: 800 });
      } else {
        D.text(ctx, `체력 ${s.hp}/100`, b.x + 6, cy, { size: st.size, color: st.color, weight: 600 });
      }
      // 눈에 띄는 순서 번호 (점수 = 크기 × 대비비)
      const r = rank[name], o = s.order[r - 1];
      const bx = b.x + b.w - 10, by = b.y + 9;
      ctx.fillStyle = r === 1 ? D.C.accent : '#c9cfdb';
      ctx.beginPath(); ctx.arc(bx, by, 7, 0, Math.PI * 2); ctx.fill();
      D.text(ctx, String(r), bx, by, { size: 9, align: 'center', weight: 800 });
      D.text(ctx, `${Math.round(o.score)}점`, bx - 11, by, { size: 8, color: '#c9cfdb', align: 'right' });
    }
    const ok = hpRank === 1;
    D.text(ctx, `체력이 눈에 띄는 순서: ${hpRank}번째`, 8, 29, { size: 9, color: D.C.white, bg: ok ? D.C.on : D.C.off });
    D.text(ctx, '점수 = 크기(px) × 배경 대비비', 312, 29, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'right' });
    D.drawPopups(ctx, s);
  },
};
