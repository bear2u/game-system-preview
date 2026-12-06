import * as D from '../src/engine/draw.js';
import { pix, blit, card } from '../src/engine/mat-b-px.js';
import { makeGrassTile, tiledLookup, bombedLookup, repeatScore, GRASS } from '../src/core/mat-b.js';

// 위에서 내려다본 잔디 바닥 160x90 텍셀을 2배로 확대해 패널 전체에 깐다
const W = 160, H = 90, S = 2, T = 16;
const tile = makeGrassTile(T, 5);
const PAL = { [GRASS.dark]: '#4f9a3a', [GRASS.mid]: '#66b84a', [GRASS.light]: '#86d062', [GRASS.flower]: '#fff3a0', [GRASS.rock]: '#7b7468' };
const lookFor = (bomb) => (bomb ? (x, y) => bombedLookup(tile, x, y, T, 11) : (x, y) => tiledLookup(tile, x, y));

// 꽃(+자 5칸)의 가운데 찾기
function flowers(look) {
  const out = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if ([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => look(x + dx, y + dy) === GRASS.flower)) out.push({ x, y });
  }
  return out;
}

export default {
  id: 'mat-bombing',
  keys: ['right'],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '16px 타일을 그대로 반복', params: { bomb: false } },
    { label: 'ON', sub: '타일마다 무작위 회전·밀기', params: { bomb: true } },
  ],
  input: (f) => ({ right: f >= 10 && f < 190 }),
  init: ({ params }) => {
    const look = lookFor(params.bomb);
    return { x: 20, look, score: repeatScore(look, W, H, T, (v) => v === GRASS.flower || v === GRASS.rock), flowers: flowers(look), f: 0 };
  },
  update(s, inp, { frame }) {
    if (inp.right) s.x += 1.5;
    s.f = frame;
  },
  draw(ctx, s, { params, assets }) {
    const cv = pix(`bomb-${params.bomb}`, W, H, (x, y) => PAL[s.look(x, y)]);
    blit(ctx, cv, 0, 0, S);
    // 꽃 위치에 고리를 차례로 표시: 격자처럼 줄 서 있는지 보인다
    const shown = Math.min(s.flowers.length, Math.max(0, Math.floor((s.f - 30) / 3)));
    ctx.strokeStyle = params.bomb ? D.C.info : D.C.off; ctx.lineWidth = 2;
    for (const p of s.flowers.slice(0, shown)) { ctx.beginPath(); ctx.arc(p.x * S + 1, p.y * S + 1, 6, 0, 7); ctx.stroke(); }
    ctx.lineWidth = 1;
    D.sprite(ctx, assets.hero, s.x, 150, 40);
    const pct = Math.round(s.score * 100);
    card(ctx, `꽃·돌이 16px 옆에 또 있음 ${pct}%`, 8, 34, params.bomb);
    card(ctx, params.bomb ? '꽃이 흩어져 반복 티가 안 남' : '꽃이 격자로 줄 섬 = 반복 티', 8, 52, params.bomb);
  },
};
