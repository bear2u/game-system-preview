import * as D from '../src/engine/draw.js';
import { card, pixLine } from '../src/engine/nature-ui.js';
import { lsystem, turtle, createColonizer, stepColonize } from '../src/core/nature.js';

// 같은 자리(밑동 160,150)에서 두 성장 모델을 실제로 돌린다. 둘 다 나무 그림(스프라이트)이 아니라 계산 결과의 선이다.
const ROOT = { x: 160, y: 150 };
const RULES = { X: 'F[+X][-X]FX', F: 'FF' };
const ANGLE = (30 * Math.PI) / 180, HEADING = 0, MAXG = 5;
const GEN_EVERY = 50, GEN_START = 10, REVEAL = 36;
// 마지막 세대 높이가 128px이 되게 F 길이를 정하고(세대마다 F→FF라 절반씩), 가로 가운데로 맞춘다
const L5 = 128 / 62, DX = 0;
const GENS = Array.from({ length: MAXG + 1 }, (_, g) => {
  const str = lsystem('X', RULES, g);
  return { str, segs: turtle(str, { angle: ANGLE, len: L5 * 2 ** (MAXG - g), x: ROOT.x + DX, y: ROOT.y, heading: HEADING }), f: [...str].filter((c) => c === 'F').length };
});

const SC = { influence: 40, kill: 6, step: 3 };
const SC_EVERY = 4, SC_START = 10;
function makeAttractors() {
  const r = D.rng(8), at = [];
  while (at.length < 220) { const x = r() * 2 - 1, y = r() * 2 - 1; if (x * x + y * y < 1) at.push({ x: 160 + x * 100, y: 72 + y * 48 }); }
  return at;
}

export default {
  id: 'nature-tree-growth',
  keys: [],
  frames: 290,
  variants: [
    { label: 'A', color: D.C.info, sub: 'L-시스템: 문자열을 규칙으로 재작성', params: { model: 'lsys' } },
    { label: 'B', color: D.C.info, sub: '공간 식민화: 빈 공간의 점을 향해 뻗음', params: { model: 'sc' } },
  ],
  init: ({ params }) => (params.model === 'lsys' ? { g: 0, shown: 0 } : { col: createColonizer(ROOT, makeAttractors()), steps: 0 }),
  update(s, inp, { frame, params }) {
    if (params.model === 'lsys') {
      const g = Math.min(MAXG, Math.max(0, Math.floor((frame - GEN_START) / GEN_EVERY) + 1));
      if (g !== s.g) { s.g = g; s.shown = 0; }
      const into = frame - GEN_START - (g - 1) * GEN_EVERY;
      s.shown = g === 0 ? 0 : Math.min(GENS[g].segs.length, Math.ceil(((into + 1) / REVEAL) * GENS[g].segs.length));
    } else if (frame >= SC_START && (frame - SC_START) % SC_EVERY === 0 && s.col.attractors.length) {
      stepColonize(s.col, SC); s.steps++;
    }
  },
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#eaf4e4'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#b89a6a'; ctx.fillRect(0, ROOT.y, 320, 30);
    if (params.model === 'lsys') {
      // 이전 세대는 흐리게, 지금 세대는 처음부터 다시 그려 나간다
      if (s.g > 1) { ctx.fillStyle = '#cfdcc6'; for (const q of GENS[s.g - 1].segs) pixLine(ctx, q.x0, q.y0, q.x1, q.y1, 1); }
      const cur = GENS[s.g];
      for (let i = 0; i < s.shown; i++) {
        const q = cur.segs[i];
        ctx.fillStyle = q.depth < 2 ? '#6b4329' : q.depth < 4 ? '#5a7d2a' : '#3f8f35';
        pixLine(ctx, q.x0, q.y0, q.x1, q.y1, q.depth < 2 ? 2 : 1);
      }
      D.text(ctx, '규칙  X → F[+X][-X]FX', 8, 32, { size: 9, color: D.C.ink, bg: 'rgba(255,255,255,0.85)' });
      D.text(ctx, '        F → FF   (±30°)', 8, 46, { size: 9, color: D.C.ink, bg: 'rgba(255,255,255,0.85)' });
      card(ctx, `${s.g}세대 · 문자열 ${cur.str.length}자 · F ${cur.f}개`, 8, 166, D.C.info, 10);
    } else {
      const c = s.col;
      ctx.fillStyle = '#7fae6a';
      for (const a of c.attractors) ctx.fillRect(Math.round(a.x) - 1, Math.round(a.y) - 1, 2, 2);
      for (let i = 1; i < c.nodes.length; i++) {
        const n = c.nodes[i], p = c.nodes[n.parent];
        const trunk = n.y > 118;
        ctx.fillStyle = trunk ? '#6b4329' : '#5a4a2a';
        pixLine(ctx, p.x, p.y, n.x, n.y, trunk ? 3 : 1);
      }
      card(ctx, `${s.steps}단계 · 남은 점 ${c.attractors.length}/220개 · 마디 ${c.nodes.length}개`, 8, 166, D.C.info, 10);
    }
  },
};
