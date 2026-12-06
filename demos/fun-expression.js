import { loadoutCount, buildLoadout, distinctLooks } from '../src/core/fun-b.js';
import * as D from '../src/engine/draw.js';
import { tag } from '../src/engine/fun-b-ui.js';

const FEET = 118;
const XS = [58, 160, 262];
const LOCK = [40, 62, 84];         // 각 플레이어가 고르기를 마치는 프레임
const ACT = [100, 130, 160];       // 각자 기술을 쓰는 프레임 (90프레임마다 반복)
const TASTES = [
  { 무기: '활', 모자: '깃털', 색: '초록' },
  { 무기: '지팡이', 모자: '없음', 색: '파랑' },
  { 무기: '검', 모자: '투구', 색: '빨강' },
];
const COLOR = { 빨강: '#e5484d', 파랑: '#3e63dd', 초록: '#30a46c', 노랑: '#ffb224', 기본: '#9aa1ae' };

function weapon(ctx, kind, x, y, k) {
  ctx.lineWidth = 3;
  if (kind === '검') {
    const a = -1.2 + k * 2.2;
    ctx.strokeStyle = '#c9ced8'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 20, y + Math.sin(a) * 20); ctx.stroke();
    if (k > 0 && k < 1) { ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 22, -1.2, a); ctx.stroke(); }
  } else if (kind === '활') {
    ctx.strokeStyle = '#7b5a3a'; ctx.beginPath(); ctx.arc(x - 4, y, 12, -1.2, 1.2); ctx.stroke();
    if (k > 0 && k < 1) { ctx.fillStyle = D.C.ink; ctx.fillRect(x + 6 + k * 40, y - 1, 12, 2); }
  } else {
    ctx.strokeStyle = '#7b5a3a'; ctx.beginPath(); ctx.moveTo(x, y + 10); ctx.lineTo(x + 2, y - 18); ctx.stroke();
    ctx.fillStyle = '#a77bf3'; ctx.beginPath(); ctx.arc(x + 2, y - 20, 4 + (k > 0 && k < 1 ? 6 * (1 - k) : 0), 0, 7); ctx.fill();
  }
  ctx.lineWidth = 1;
}

function hat(ctx, kind, x, top, color) {
  if (kind === '투구') { ctx.fillStyle = '#8b93a7'; ctx.beginPath(); ctx.arc(x - 2, top + 6, 10, Math.PI, 0); ctx.fill(); ctx.fillRect(x - 12, top + 5, 20, 3); }
  if (kind === '깃털') { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x + 4, top - 4, 3, 10, 0.5, 0, 7); ctx.fill(); }
}

export default {
  id: 'fun-expression',
  keys: [],
  frames: 230,
  variants: [
    { label: 'OFF', sub: '고를 것 없음: 모두 같은 모습', params: { slots: { 무기: ['검'], 모자: ['없음'], 색: ['기본'] } } },
    { label: 'ON', sub: '무기·모자·색을 골라 꾸밈', params: { slots: { 무기: ['검', '활', '지팡이'], 모자: ['없음', '투구', '깃털'], 색: ['빨강', '파랑', '초록', '노랑'] } } },
  ],
  init: ({ params }) => ({ loads: TASTES.map((t) => buildLoadout(params.slots, t)), f: 0 }),
  update(s, inp, { frame }) { s.f = frame; },
  draw(ctx, s, { assets, params }) {
    ctx.fillStyle = '#eef1f6'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#d5dbe5'; ctx.fillRect(0, FEET, 320, 62);
    const slots = params.slots;
    const keys = Object.keys(slots);
    s.loads.forEach((lo, i) => {
      const x = XS[i];
      const locked = s.f >= LOCK[i];
      // 고르는 중이면 선택지를 돌려 보여 준다
      const shown = locked ? lo : Object.fromEntries(keys.map((k) => [k, slots[k][Math.floor(s.f / 6 + i) % slots[k].length]]));
      const col = COLOR[shown.색];
      ctx.fillStyle = col; ctx.globalAlpha = 0.35; D.roundRect(ctx, x - 40, 40, 80, FEET - 40, 8); ctx.fill(); ctx.globalAlpha = 1;
      ctx.fillStyle = col; ctx.fillRect(x - 40, FEET - 4, 80, 4);
      D.sprite(ctx, assets.hero, x, FEET + 1, 44);
      hat(ctx, shown.모자, x, FEET - 46, col);
      const k = s.f >= ACT[i] ? ((s.f - ACT[i]) % 90) / 24 : -1;
      weapon(ctx, shown.무기, x + 18, FEET - 22, locked ? k : -1);
      D.text(ctx, `P${i + 1}`, x, 50, { size: 9, color: D.C.white, bg: D.C.ink, align: 'center' });
      keys.forEach((kk, j) => D.text(ctx, shown[kk], x, FEET + 14 + j * 15, { size: 9, color: locked ? D.C.ink : '#8b93a7', bg: 'rgba(255,255,255,0.85)', align: 'center' }));
    });
    const n = loadoutCount(slots);
    D.text(ctx, `만들 수 있는 모습 ${n}가지`, 8, 32, { size: 9, color: D.C.white, bg: n > 1 ? D.C.on : D.C.off });
    if (s.f >= LOCK[2]) {
      const d = distinctLooks(s.loads);
      D.text(ctx, d === 1 ? '3명이 똑같음' : `3명 모두 다름`, 312, 32, { size: 9, color: D.C.white, bg: d === 1 ? D.C.off : D.C.on, align: 'right' });
    }
    tag(ctx, 320, '가상 플레이어 3명 (시뮬레이션)', 12);
  },
};
