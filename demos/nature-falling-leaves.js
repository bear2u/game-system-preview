import * as D from '../src/engine/draw.js';
import { card, pixLine } from '../src/engine/nature-ui.js';
import { makeLeaf, stepLeaf } from '../src/core/nature.js';

// 옆에서 본 가을 나뭇가지 아래. 8프레임마다 같은 자리에서 잎이 하나씩 떨어진다(두 패널 같은 순서).
const GROUND = 150;
const LEAF = { fall: 0.9, swing: 1.3, omega: 0.08, wind: 0.12, ground: GROUND };
const COLORS = ['#e8772e', '#c9412a', '#e9a81f'];
const SPAWN_EVERY = 8, SPAWN_END = 150;

function schedule() {
  const rand = D.rng(17);
  const out = [];
  for (let f = 0; f < SPAWN_END; f += SPAWN_EVERY) {
    out.push({ f, x: 24 + rand() * 250, y: 34 + rand() * 8, phase: rand() * Math.PI * 2, color: COLORS[Math.floor(rand() * 3)] });
  }
  return out;
}
const SCHED = schedule();
// 위쪽 가지와 잎 덩어리 (정적)
const CLUSTERS = (() => { const r = D.rng(3); return Array.from({ length: 16 }, (_, i) => ({ x: 10 + i * 20 + r() * 8, y: 22 + r() * 10, rx: 12 + r() * 5, c: COLORS[i % 3] })); })();

export default {
  id: 'nature-falling-leaves',
  keys: [],
  frames: 300,
  variants: [
    { label: 'OFF', sub: '곧게 떨어지고 땅에서 사라짐', params: { mode: 'straight', pile: false } },
    { label: 'ON', sub: '좌우로 흔들리며 떨어지고 쌓임', params: { mode: 'flutter', pile: true } },
  ],
  init: () => ({ leaves: [], dropped: 0 }),
  update(s, inp, { frame, params }) {
    for (const sp of SCHED) if (sp.f === frame) s.leaves.push({ ...makeLeaf(sp.x, sp.y, sp.phase), color: sp.color });
    for (const l of s.leaves) {
      const was = l.landed;
      stepLeaf(l, { ...LEAF, mode: params.mode });
      if (!was && l.landed) s.dropped++;
    }
    if (!params.pile) s.leaves = s.leaves.filter((l) => !l.landed);
  },
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#f6e3c4'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#9a7a4e'; ctx.fillRect(0, GROUND, 320, 30);
    for (const c of CLUSTERS) { ctx.fillStyle = c.c; ctx.beginPath(); ctx.ellipse(c.x, c.y, c.rx, 9, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#6b4329'; pixLine(ctx, 0, 18, 320, 26, 5);
    for (const l of s.leaves) {
      ctx.fillStyle = l.color;
      const r = l.landed ? 0 : l.rot, x = l.x, y = l.landed ? GROUND - 1 : l.y;
      pixLine(ctx, x - Math.cos(r) * 4.5, y - Math.sin(r) * 4.5, x + Math.cos(r) * 4.5, y + Math.sin(r) * 4.5, 3);
    }
    const onGround = s.leaves.filter((l) => l.landed).length;
    card(ctx, `땅에 닿은 잎 ${s.dropped}장 · 바닥에 남은 잎 ${onGround}장`, 8, 168, params.pile ? D.C.on : D.C.off, 10);
  },
};
