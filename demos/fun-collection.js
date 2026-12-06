import { createCollection } from '../src/core/fun-c.js';
import { step } from '../src/core/platformer.js';
import * as D from '../src/engine/draw.js';
import { heroBody, drawHero } from '../src/engine/presets.js';
import { card, ground } from '../src/engine/fun-c-ui.js';

const GROUND = 140;
const solids = [{ x: 0, y: GROUND, w: 320, h: 40 }];
// 길 위 4개 + 점프해야 닿는 1개 + 나무 꼭대기에 숨은 1개
const GEMS = [
  { id: 'g1', x: 62, y: 128 }, { id: 'g2', x: 108, y: 128 }, { id: 'g3', x: 168, y: 92 },
  { id: 'g4', x: 232, y: 128 }, { id: 'g5', x: 272, y: 128 }, { id: 'g6', x: 234, y: 66 },
];
const TREE_X = 205;
const FLAG_X = 292;
const JUMP_AT = 66;

const hits = (b, g) => g.x > b.x - 8 && g.x < b.x + b.w + 8 && g.y > b.y - 8 && g.y < b.y + b.h + 8;

export default {
  id: 'fun-collection',
  keys: ['right', 'jump'],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '모은 개수만 셈', params: { tracker: false } },
    { label: 'ON', sub: '전체 칸과 남은 수를 보여 줌', params: { tracker: true } },
  ],
  input: (f) => ({ right: f >= 10 && f < 140, jump: f >= JUMP_AT && f < JUMP_AT + 12 }),
  init: () => ({ body: heroBody(20, GROUND), col: createCollection(GEMS.map((g) => g.id)), parts: [], rand: D.rng(3), end: null, t: 0 }),
  update(s, inp, { frame, params }) {
    s.t = frame;
    step(s.body, inp, { solids }, {});
    for (const g of GEMS) {
      if (hits(s.body, g) && s.col.collect(g.id)) {
        D.burst(s.parts, g.x, g.y, 8, s.rand, { color: '#7fe3ff', speed: 2 });
        const p = s.col.progress();
        D.popup(s, params.tracker ? `${p.got}/${p.total}` : `보석 +1`, g.x, g.y - 16, D.C.info, 30);
      }
    }
    s.parts = D.tickParticles(s.parts, 0.1);
    if (s.end === null && s.body.x + s.body.w / 2 >= FLAG_X - 8) {
      s.end = frame;
      const p = s.col.progress();
      if (params.tracker) D.popup(s, `구역 끝: ${p.got}/${p.total} · ${p.missing.length}개 남음!`, 150, 162, D.C.off, 120);
      else D.popup(s, `구역 끝: 보석 ${p.got}개`, 150, 162, D.C.ink, 120);
    }
  },
  trace: (s) => JSON.stringify(s.col.progress()),
  draw(ctx, s, { assets, params, frame }) {
    D.background(ctx, { pit: false });
    ground(ctx, GROUND);
    // 숨은 보석은 나무 잎 뒤에 살짝 보인다
    D.sprite(ctx, assets.tree, TREE_X, GROUND + 2, 92);
    for (const g of GEMS) if (!s.col.has(g.id)) D.sprite(ctx, assets.gem, g.x, g.y + 8, 16, { alpha: g.id === 'g6' ? 0.55 : 1 });
    // 깃발
    ctx.fillStyle = D.C.ink; ctx.fillRect(FLAG_X, 96, 3, 44);
    ctx.fillStyle = D.C.on; ctx.beginPath(); ctx.moveTo(FLAG_X + 3, 96); ctx.lineTo(FLAG_X + 18, 103); ctx.lineTo(FLAG_X + 3, 110); ctx.fill();
    drawHero(ctx, assets, s.body);
    D.particles(ctx, s.parts);
    const p = s.col.progress();
    if (params.tracker) {
      card(ctx, 8, 24, 160, 26);
      GEMS.forEach((g, i) => {
        const x = 22 + i * 20, has = s.col.has(g.id);
        if (has) D.sprite(ctx, assets.gem, x, 45, 16);
        else { ctx.fillStyle = 'rgba(27,31,39,0.18)'; ctx.beginPath(); ctx.arc(x, 37, 7, 0, 7); ctx.fill(); }
      });
      D.text(ctx, `${p.got}/${p.total}`, 160, 37, { size: 12, weight: 800, align: 'right', color: p.complete ? D.C.on : D.C.ink });
      // 구역 끝: 놓친 보석 자리를 깜빡이며 알려 준다
      if (s.end !== null) {
        for (const id of p.missing) {
          const g = GEMS.find((x) => x.id === id);
          const blink = Math.floor((frame - s.end) / 8) % 2 === 0;
          ctx.strokeStyle = blink ? D.C.off : D.C.accent; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(g.x, g.y, 13, 0, 7); ctx.stroke(); ctx.lineWidth = 1;
          D.text(ctx, '여기 1개!', g.x - 18, g.y - 22, { size: 9, color: D.C.white, bg: D.C.off });
          const slot = GEMS.indexOf(g);
          ctx.strokeStyle = blink ? D.C.off : D.C.accent; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(22 + slot * 20, 37, 9, 0, 7); ctx.stroke(); ctx.lineWidth = 1;
        }
      }
    } else {
      card(ctx, 8, 24, 70, 26);
      D.sprite(ctx, assets.gem, 22, 45, 16);
      D.text(ctx, `보석 ${p.got}`, 34, 37, { size: 12, weight: 800 });
    }
    D.drawPopups(ctx, s);
  },
};
