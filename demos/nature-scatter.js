import * as D from '../src/engine/draw.js';
import { card } from '../src/engine/nature-ui.js';
import { poissonDisk, scatterRandom, countClosePairs, minDistance } from '../src/core/nature.js';

// 위에서 내려다본 풀밭(300×118)에 덤불을 흩뿌린다. 덤불 반지름 7, 최소 거리 R=16.
const AREA = { x: 10, y: 26, w: 300, h: 118 };
const R = 16;
const PD = poissonDisk(AREA.w, AREA.h, R, D.rng(5));
const RND = scatterRandom(PD.length, AREA.w, AREA.h, D.rng(5));
const SPAWN_END = 150;

export default {
  id: 'nature-scatter',
  keys: [],
  frames: 230,
  variants: [
    { label: 'OFF', sub: '균일 무작위: 뭉치고 겹침', params: { pts: RND } },
    { label: 'ON', sub: `포아송 디스크: 최소 ${R}px 보장`, params: { pts: PD } },
  ],
  init: ({ params }) => ({ n: 0, pts: params.pts, close: 0, min: Infinity }),
  update(s, inp, { frame }) {
    s.n = Math.min(s.pts.length, Math.ceil(((frame + 1) / SPAWN_END) * s.pts.length));
    const shown = s.pts.slice(0, s.n);
    s.close = countClosePairs(shown, R);
    s.min = shown.length > 1 ? minDistance(shown) : Infinity;
  },
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#7fbf5a'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#6aa84a'; ctx.fillRect(AREA.x, AREA.y, AREA.w, AREA.h);
    const shown = s.pts.slice(0, s.n);
    // 다른 덤불과 R 미만으로 붙은 덤불은 빨간 테두리
    const crowded = shown.map((a, i) => shown.some((b, j) => j !== i && Math.hypot(a.x - b.x, a.y - b.y) < R));
    shown.forEach((p, i) => {
      const x = Math.round(AREA.x + p.x), y = Math.round(AREA.y + p.y);
      ctx.fillStyle = '#2f6b2a'; ctx.beginPath(); ctx.arc(x, y + 1, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3f8f35'; ctx.beginPath(); ctx.arc(x - 1, y - 1, 5, 0, Math.PI * 2); ctx.fill();
    });
    ctx.strokeStyle = D.C.off; ctx.lineWidth = 2;
    shown.forEach((p, i) => {
      if (!crowded[i]) return;
      ctx.beginPath(); ctx.arc(Math.round(AREA.x + p.x), Math.round(AREA.y + p.y), 8, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.lineWidth = 1;
    const ok = s.close === 0;
    const minTxt = s.min === Infinity ? '-' : `${s.min.toFixed(1)}px`;
    card(ctx, `덤불 ${s.n}/${s.pts.length}개 · ${R}px 안의 쌍 ${s.close}개 · 최소 거리 ${minTxt}`, 8, 160, ok ? D.C.on : D.C.off, 10);
  },
};
