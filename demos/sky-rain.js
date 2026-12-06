import * as D from '../src/engine/draw.js';
import { stepRain, streakLength } from '../src/core/sky.js';

// 밤비 내리는 거리. 땅 y=150, 상자 윗면 y=122. 빗방울 40개, 바람 없음.
const GROUND = 150;
const BOX = { x: 196, y: 122, w: 44, h: 28 };
const SHUTTER = 3;
const surfaceAt = (x) => (x >= BOX.x && x < BOX.x + BOX.w ? BOX.y : GROUND);

function makeDrops() {
  const rand = D.rng(7);
  return Array.from({ length: 40 }, () => ({ x: rand() * 360, y: rand() * 150 - 10, vx: 0, vy: 7.5 }));
}

export default {
  id: 'sky-rain',
  keys: [],
  frames: 160,
  variants: [
    { label: 'OFF', sub: '점이 떨어지다 땅에서 사라짐', params: { streak: false, splash: 0 } },
    { label: 'ON', sub: '빗줄기 + 땅에 닿으면 물보라', params: { streak: true, splash: 3 } },
  ],
  init: () => ({ drops: makeDrops(), splashes: [], rand: D.rng(99), hits: 0 }),
  update(s, inp, { params }) {
    const before = s.drops.map((d) => d.y);
    stepRain(s, s.rand, { surfaceAt, top: -10, width: 340, splash: params.splash });
    s.hits += s.drops.filter((d, i) => d.y < before[i]).length;
  },
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#34405a'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#2b2f38'; ctx.fillRect(0, GROUND, 320, 30);
    ctx.fillStyle = '#5c6474'; ctx.fillRect(0, GROUND, 320, 2);
    ctx.fillStyle = '#7a5a3a'; ctx.fillRect(BOX.x, BOX.y, BOX.w, BOX.h);
    ctx.strokeStyle = '#4f3a26'; ctx.lineWidth = 2; ctx.strokeRect(BOX.x + 1, BOX.y + 1, BOX.w - 2, BOX.h - 2);
    ctx.lineWidth = 1;
    // 빗방울: OFF는 점, ON은 속도×셔터 길이의 단색 짧은 선
    ctx.strokeStyle = '#b8c8e0'; ctx.fillStyle = '#b8c8e0';
    if (params.streak) {
      // 바람이 없어 세로 줄: 1px 폭 사각형으로 또렷하게(GIF 색 수를 줄인다)
      for (const d of s.drops) {
        const len = Math.round(streakLength(d, SHUTTER));
        const top = Math.round(d.y) - len, bottom = Math.min(Math.round(d.y), surfaceAt(d.x));
        if (bottom > top) ctx.fillRect(Math.round(d.x), top, 1, bottom - top);
      }
    } else {
      for (const d of s.drops) ctx.fillRect(Math.round(d.x) - 1, Math.round(d.y) - 1, 2, 2);
    }
    ctx.fillStyle = '#dfe8f5';
    for (const p of s.splashes) ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 2, 2);
    const d0 = s.drops[0];
    const msg = params.streak
      ? `빗줄기 = 속도 ${Math.hypot(d0.vx, d0.vy).toFixed(1)}px × 셔터 ${SHUTTER}프레임 = ${Math.round(streakLength(d0, SHUTTER))}px`
      : '빗방울이 점으로만 보임';
    D.text(ctx, msg, 8, 32, { size: 10, color: D.C.white, bg: params.streak ? D.C.on : D.C.off });
    D.text(ctx, params.splash ? `땅에 닿은 빗방울 ${s.hits}개 → 물보라 ${s.hits * params.splash}개` : `땅에 닿은 빗방울 ${s.hits}개 → 그냥 사라짐`, 8, 166, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.8)' });
  },
};
