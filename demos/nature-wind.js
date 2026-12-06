import * as D from '../src/engine/draw.js';
import { card, pixLine } from '../src/engine/nature-ui.js';
import { poseTree } from '../src/core/nature.js';

// 옆에서 본 나무 한 그루. 줄기 1 + 가지 5 + 잎 30장. 두 패널은 같은 나무, 같은 시간.
const BASE = { x: 160, y: 150 };
function makeTree() {
  const rand = D.rng(21);
  const spec = [[0.45, -0.95, 42], [0.55, 0.9, 40], [0.72, -0.55, 36], [0.82, 0.5, 34], [1, 0, 26]];
  return {
    base: BASE, trunkLen: 72,
    branches: spec.map(([at, ang, len]) => ({
      at, ang, len,
      leaves: Array.from({ length: 6 }, (_, i) => ({
        at: 0.35 + (0.65 * i) / 5, ang: (i % 2 ? 1 : -1) * (0.7 + rand() * 0.5), len: 11,
      })),
    })),
  };
}
const TREE = makeTree();
const WIND = { amp: [0.035, 0.12, 0.5], freq: [0.35, 0.9, 2.6], rigidAmp: 0.11 };
const REST = poseTree(TREE, 0, { amp: [0, 0, 0], freq: WIND.freq }, 'layered');
const HL = 11; // 강조할 잎 하나 (오른쪽 가지 끝)
const deg = (r) => Math.round((r * 180) / Math.PI);

function measure(s, p) {
  s.max[0] = Math.max(s.max[0], Math.abs(p.trunk.ang - REST.trunk.ang));
  p.branches.forEach((b, i) => { s.max[1] = Math.max(s.max[1], Math.abs(b.ang - p.trunk.ang - (REST.branches[i].ang - REST.trunk.ang))); });
  p.leaves.forEach((l, i) => { s.max[2] = Math.max(s.max[2], Math.abs(l.ang - p.branches[l.branch].ang - (REST.leaves[i].ang - REST.branches[l.branch].ang))); });
}

export default {
  id: 'nature-wind',
  keys: [],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '나무 전체가 한 각도로 흔들림', params: { mode: 'rigid' } },
    { label: 'ON', sub: '줄기 작게 · 가지 중간 · 잎 크게', params: { mode: 'layered' } },
  ],
  init({ params }) {
    const s = { max: [0, 0, 0], pose: poseTree(TREE, 0, WIND, params.mode), trail: [] };
    measure(s, s.pose);
    return s;
  },
  update(s, inp, { frame, params }) {
    s.pose = poseTree(TREE, frame / 60, WIND, params.mode);
    measure(s, s.pose);
    // 강조한 잎 끝이 지나간 자리 (최근 0.7초)
    const l = s.pose.leaves[HL];
    s.trail.push({ x: Math.round(l.x1), y: Math.round(l.y1) });
    if (s.trail.length > 40) s.trail.shift();
  },
  draw(ctx, s) {
    ctx.fillStyle = '#cdeefc'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#7fbf5a'; ctx.fillRect(0, BASE.y, 320, 30);
    D.text(ctx, '바람 →', 250, 34, { size: 10, color: D.C.ink });
    const p = s.pose;
    ctx.fillStyle = '#6b4329';
    pixLine(ctx, p.trunk.x0, p.trunk.y0, p.trunk.x1, p.trunk.y1, 7);
    for (const b of p.branches) pixLine(ctx, b.x0, b.y0, b.x1, b.y1, 3);
    ctx.fillStyle = '#c96a00';
    for (const t of s.trail) ctx.fillRect(t.x - 1, t.y - 1, 2, 2);
    p.leaves.forEach((l, i) => {
      ctx.fillStyle = i === HL ? D.C.accent : '#3f8f35';
      pixLine(ctx, l.x0, l.y0, l.x1, l.y1, 5);
    });
    card(ctx, `부모 대비 흔들림 폭  줄기 ±${deg(s.max[0])}° · 가지 ±${deg(s.max[1])}° · 잎 ±${deg(s.max[2])}°`, 8, 166, 'rgba(27,31,39,0.85)', 10);
  },
};
