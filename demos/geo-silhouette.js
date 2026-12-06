import { silhouetteError, sidesForError } from '../src/core/geo.js';
import * as D from '../src/engine/draw.js';
import { card } from '../src/engine/geo-ui.js';

const C0 = { x: 120, y: 100 };
const FIXED = 10; // 멀리서 보기 좋게 만든 고정 변 수
const MAX_ERR = 0.7;

export default {
  id: 'geo-silhouette',
  keys: ['up', 'down'],
  frames: 250,
  variants: [
    { label: 'OFF', sub: `늘 ${FIXED}각형 (멀리서 맞춘 모델)`, params: { adaptive: false } },
    { label: 'ON', sub: `오차 ${MAX_ERR}px 넘으면 변을 더 나눔`, params: { adaptive: true } },
  ],
  input: (f) => ({ up: f >= 20 && f < 120, down: f >= 185 && f < 235 }),
  init: () => ({ r: 14 }),
  update(s, inp) {
    if (inp.up) s.r = Math.min(76, s.r + 0.62);
    if (inp.down) s.r = Math.max(14, s.r - 1.2);
  },
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#dfe7ee'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#c4d0da'; ctx.fillRect(0, 150, 320, 30);
    const r = s.r, n = params.adaptive ? sidesForError(r, MAX_ERR) : FIXED;
    const err = silhouetteError(r, n);
    // 실루엣(검은 다각형)
    ctx.fillStyle = '#232833';
    ctx.beginPath();
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2 - Math.PI / 2;
      const p = { x: C0.x + Math.cos(a) * r, y: C0.y + Math.sin(a) * r };
      k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
    }
    ctx.fill();
    // 원래 둥근 모양(점선)
    ctx.strokeStyle = params.adaptive ? D.C.on : D.C.off; ctx.lineWidth = 2; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.arc(C0.x, C0.y, r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
    // 정점
    ctx.fillStyle = D.C.accent;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath(); ctx.arc(C0.x + Math.cos(a) * r, C0.y + Math.sin(a) * r, 2, 0, Math.PI * 2); ctx.fill();
    }
    const RX = 212;
    card(ctx, `화면 반지름 ${Math.round(r)}px`, RX, 40);
    card(ctx, `변 ${n}개`, RX, 58, params.adaptive ? true : null);
    card(ctx, `실루엣 오차 ${err.toFixed(1)}px`, RX, 76, err <= MAX_ERR);
    D.text(ctx, '점선 = 원래 둥근 모양', RX, 96, { size: 9, color: '#4a5568' });
    D.text(ctx, '노란 점 = 정점', RX, 110, { size: 9, color: '#4a5568' });
    D.text(ctx, '↑ 다가가기 · ↓ 물러나기', RX, 160, { size: 9, color: '#4a5568' });
    D.text(ctx, err > 1.5 ? '가까이서 각이 보임' : '둥글게 보임', RX, 132, { size: 10, color: D.C.white, bg: err > 1.5 ? D.C.off : D.C.on });
  },
};
