import { noticeClues } from '../src/core/fun-b.js';
import * as D from '../src/engine/draw.js';
import { card } from '../src/engine/fun-b-ui.js';

const FLOOR = 132;
const RADIUS = 34;
const CLUES = [
  { id: 'bowl', x: 156, y: 100, r: 13, label: '아직 김 나는 수프' },
  { id: 'chair', x: 196, y: 124, r: 13, label: '엎어진 의자' },
  { id: 'bag', x: 228, y: 122, r: 14, label: '반쯤 싼 가방' },
  { id: 'prints', x: 262, y: 145, r: 14, label: '문으로 난 발자국' },
];

function chair(ctx, x, fallen) {
  ctx.save(); ctx.translate(x, FLOOR);
  if (fallen) ctx.rotate(-Math.PI / 2 + 0.15);
  ctx.fillStyle = '#7b5a3a';
  ctx.fillRect(-8, -16, 16, 3); ctx.fillRect(-8, -16, 3, 16); ctx.fillRect(5, -16, 3, 16); ctx.fillRect(5, -32, 3, 16);
  ctx.restore();
}

export default {
  id: 'fun-env-story',
  keys: ['right'],
  frames: 250,
  variants: [
    { label: 'OFF', sub: '방은 말끔, 사연은 대사로 설명', params: { story: false } },
    { label: 'ON', sub: '대사 없이 물건 배치로 전함', params: { story: true } },
  ],
  input: (f) => ({ right: f >= 10 && f < 210 }),
  init: () => ({ x: 22, seen: new Set(), f: 0, popups: [] }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (inp.right) s.x = Math.min(282, s.x + 1.3);
    if (params.story) {
      const next = noticeClues(CLUES, s.x, RADIUS, s.seen);
      for (const c of CLUES) if (next.has(c.id) && !s.seen.has(c.id)) s.flash = { id: c.id, t: frame };
      s.seen = next;
    }
  },
  trace: (s) => ({ x: Math.round(s.x), seen: [...s.seen].join(',') }),
  draw(ctx, s, { assets, params }) {
    const st = params.story;
    // 방
    ctx.fillStyle = '#efe3cc'; ctx.fillRect(0, 0, 320, FLOOR);
    ctx.fillStyle = '#b98a5a'; ctx.fillRect(0, FLOOR, 320, 48);
    ctx.fillStyle = '#a07448'; for (let x = 0; x < 320; x += 40) ctx.fillRect(x, FLOOR, 2, 48);
    ctx.fillStyle = '#9fd3f5'; ctx.fillRect(36, 46, 40, 34); ctx.strokeStyle = '#7b5a3a'; ctx.lineWidth = 3; ctx.strokeRect(36, 46, 40, 34); ctx.lineWidth = 1;
    // 문
    ctx.fillStyle = st ? '#2b2118' : '#8a5a3b'; ctx.fillRect(286, 70, 26, FLOOR - 70);
    if (st) { ctx.fillStyle = '#8a5a3b'; ctx.fillRect(286, 70, 7, FLOOR - 70); }
    else { ctx.fillStyle = D.C.accent; ctx.fillRect(306, 100, 3, 3); }
    // 식탁
    ctx.fillStyle = '#8a5a3b'; ctx.fillRect(114, 104, 54, 5); ctx.fillRect(118, 109, 4, 23); ctx.fillRect(160, 109, 4, 23);
    if (st) {
      ctx.fillStyle = '#e8e8e8'; ctx.beginPath(); ctx.ellipse(152, 100, 7, 4, 0.9, 0, 7); ctx.fill();
      ctx.fillStyle = '#e0a458'; ctx.beginPath(); ctx.ellipse(164, 106, 10, 2.5, 0, 0, 7); ctx.fill(); ctx.fillRect(167, 106, 2, 10);
      ctx.strokeStyle = 'rgba(120,120,120,0.7)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 2; i++) { const yy = 92 - ((s.f * 0.5 + i * 8) % 16); ctx.beginPath(); ctx.moveTo(150 + i * 5, yy + 6); ctx.quadraticCurveTo(153 + i * 5, yy + 3, 150 + i * 5, yy); ctx.stroke(); }
      ctx.lineWidth = 1;
    } else {
      ctx.fillStyle = '#e8e8e8'; ctx.beginPath(); ctx.ellipse(130, 101, 7, 3, 0, 0, 7); ctx.ellipse(152, 101, 7, 3, 0, 0, 7); ctx.fill();
    }
    // 의자
    chair(ctx, 104, false);
    chair(ctx, st ? 192 : 178, st);
    // 가방
    if (st) {
      ctx.fillStyle = '#5b4b8a'; ctx.fillRect(214, 120, 30, 12); ctx.fillStyle = '#7a69ad'; ctx.fillRect(214, 112, 30, 4);
      ctx.fillStyle = '#e5484d'; ctx.fillRect(220, 124, 10, 5); ctx.fillStyle = '#3e63dd'; ctx.fillRect(244, 128, 9, 4); ctx.fillStyle = '#ffb224'; ctx.fillRect(203, 129, 8, 3);
      ctx.fillStyle = 'rgba(70,50,30,0.55)';
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(234 + i * 9, 142 + (i % 2) * 5, 3, 2, 0, 0, 7); ctx.fill(); }
    } else {
      ctx.fillStyle = '#5b4b8a'; ctx.fillRect(220, 106, 20, 26); ctx.fillStyle = '#3d3163'; ctx.fillRect(227, 101, 6, 5);
    }
    D.sprite(ctx, assets.hero, s.x, FLOOR + 6, 40);
    // 단서 표시
    if (st) for (const c of CLUES) {
      if (!s.seen.has(c.id)) continue;
      const fresh = s.flash && s.flash.id === c.id && s.f - s.flash.t < 50;
      ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 7); ctx.stroke(); ctx.lineWidth = 1;
      if (fresh) D.text(ctx, c.label, Math.max(60, Math.min(258, c.x)), 62, { size: 10, color: D.C.ink, bg: '#ffe7a6', align: 'center' });
    }
    // 해설 대사 (OFF만)
    if (!st && s.f >= 40) {
      card(ctx, 12, 146, 296, 28, 'rgba(27,31,39,0.88)');
      const msg = '해설: "이 집 가족은 무언가에 쫓겨 급히 떠났다."';
      const n = Math.min(msg.length, Math.floor((s.f - 40) / 2));
      D.text(ctx, msg.slice(0, n), 22, 160, { size: 10, color: D.C.white });
    }
    const info = st ? `대사 0줄 · 찾은 단서 ${s.seen.size}/${CLUES.length}` : `대사 ${s.f >= 40 ? 1 : 0}줄 · 단서 0개`;
    D.text(ctx, info, 312, 32, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'right' });
    if (st && s.seen.size === CLUES.length && s.f > 200) D.text(ctx, '말없이도 "급히 떠났다"가 읽힘', 160, 160, { size: 10, color: D.C.white, bg: D.C.on, align: 'center', pad: 4 });
  },
};
