import { walkRoute } from '../src/core/fun-c.js';
import * as D from '../src/engine/draw.js';
import { card, dot } from '../src/engine/fun-c-ui.js';

const N = 20; // 처음 온 가상의 플레이어 수
const SEED = 1400; // 기대값(OFF 2.5명, ON 11.6명)에 가까운 난수열
const SPAWN = 6;
const SPEED = 2.2;
const NODES = {
  S: { x: 18, y: 112 }, J1: { x: 62, y: 112 },
  G1: { x: 112, y: 84, key: '첫 전투' }, X1: { x: 108, y: 164, side: true },
  G2: { x: 176, y: 120, key: '전망대' }, X2: { x: 168, y: 62, side: true },
  G3: { x: 236, y: 84, key: '보스' }, X3: { x: 232, y: 164, side: true },
  E: { x: 292, y: 84, end: true },
};
const GOLDEN = new Set(['S-J1', 'J1-G1', 'G1-G2', 'G2-G3', 'G3-E']);
const EDGES = [['S', 'J1'], ['J1', 'G1'], ['J1', 'X1'], ['G1', 'G2'], ['G1', 'X2'], ['G2', 'G3'], ['G2', 'X3'], ['G3', 'E']];
const graphFor = (polished) => {
  const g = {};
  for (const [a, b] of EDGES) (g[a] ||= []).push({ to: b, appeal: polished && GOLDEN.has(`${a}-${b}`) ? 5 : 1 });
  return g;
};
const KEYS = ['G1', 'G2', 'G3'];

export default {
  id: 'fun-golden-path',
  keys: [],
  frames: 270,
  variants: [
    { label: 'OFF', sub: '모든 갈림길이 똑같이 생김', params: { polished: false } },
    { label: 'ON', sub: '대표 동선을 넓고 밝게 다듬음', params: { polished: true } },
  ],
  init: ({ params }) => {
    // 플레이어마다 같은 난수열을 두 패널에 똑같이 준다: 차이는 길의 끌림뿐
    const g = graphFor(params.polished);
    const players = Array.from({ length: N }, (_, i) => ({ route: walkRoute(g, 'S', D.rng(SEED + i)), seg: 0, k: 0, start: i * SPAWN, done: false }));
    return { players, visits: {}, allThree: 0, arrived: 0 };
  },
  update(s, inp, { frame }) {
    for (const p of s.players) {
      if (p.done || frame < p.start) continue;
      const a = NODES[p.route[p.seg]], b = NODES[p.route[p.seg + 1]];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      p.k += SPEED / len;
      if (p.k >= 1) {
        p.seg++; p.k = 0;
        const at = p.route[p.seg];
        s.visits[at] = (s.visits[at] || 0) + 1;
        if (p.seg === p.route.length - 1) {
          p.done = true; s.arrived++;
          if (KEYS.every((k) => p.route.includes(k))) s.allThree++;
        }
      }
    }
  },
  trace: (s) => `arrived ${s.arrived} all3 ${s.allThree} ${JSON.stringify(s.visits)}`,
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#b4dc9b'; ctx.fillRect(0, 0, D.PANEL_W, D.PANEL_H);
    // 길
    for (const [a, b] of EDGES) {
      const A = NODES[a], B = NODES[b];
      const gold = params.polished && GOLDEN.has(`${a}-${b}`);
      const side = params.polished && !gold;
      ctx.lineCap = 'round';
      if (gold) { ctx.strokeStyle = 'rgba(255,214,102,0.55)'; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke(); }
      ctx.strokeStyle = gold ? '#e8c27a' : side ? '#a3b59a' : '#c9b08a';
      ctx.lineWidth = gold ? 9 : side ? 3 : 7;
      ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
    }
    ctx.lineWidth = 1;
    // 장소
    for (const [id, n] of Object.entries(NODES)) {
      if (n.key) {
        dot(ctx, n.x, n.y, 9, D.C.accent); dot(ctx, n.x, n.y, 6, '#fff2c2');
        D.text(ctx, n.key, n.x, n.y + (id === 'G2' ? 18 : -18), { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.75)', align: 'center' });
      } else if (n.side) D.text(ctx, `샛길 ${s.visits[id] || 0}명`, n.x + 8, n.y, { size: 9, weight: 800, color: s.visits[id] ? D.C.off : D.C.ink, bg: 'rgba(255,255,255,0.75)' });
      else if (n.end) D.text(ctx, `끝 ${s.visits[id] || 0}명`, n.x, n.y - 16, { size: 9, color: D.C.white, bg: D.C.on, align: 'center' });
    }
    // 플레이어 (한 장소에 모인 점은 옆으로 쌓는다)
    const stacks = {};
    for (const p of s.players) {
      if (s.players.indexOf(p) < 0) continue;
      let x, y;
      if (p.done) {
        const n = NODES[p.route.at(-1)], i = (stacks[p.route.at(-1)] = (stacks[p.route.at(-1)] || 0) + 1) - 1;
        if (n.end) { x = n.x - 8 + (i % 5) * 4; y = n.y + 12 + Math.floor(i / 5) * 4; }
        else { x = n.x - 8 - (i % 4) * 4; y = n.y - 4 + Math.floor(i / 4) * 4; }
      } else {
        const a = NODES[p.route[p.seg]], b = NODES[p.route[p.seg + 1]];
        x = a.x + (b.x - a.x) * p.k; y = a.y + (b.y - a.y) * p.k;
        if (p.start > 0 && p.seg === 0 && p.k === 0) continue;
      }
      dot(ctx, x, y, 2.6, D.C.info);
    }
    card(ctx, 8, 24, 216, 28);
    D.text(ctx, `핵심 경험 3곳 다 본 사람 ${s.allThree}/${N}명`, 14, 32, { size: 10, weight: 800, color: params.polished ? D.C.on : D.C.off });
    D.text(ctx, `처음 온 가상의 플레이어 ${N}명 (시뮬레이션)`, 14, 45, { size: 8, color: '#5b616e' });
  },
};
