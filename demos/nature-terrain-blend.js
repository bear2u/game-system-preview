import * as D from '../src/engine/draw.js';
import { card, tag, lowres, mix } from '../src/engine/nature-ui.js';
import { terrainBlend, gapUnder } from '../src/core/nature.js';

// 옆에서 본 울퉁불퉁한 언덕 위를 바위가 천천히 옮겨 간다(레벨 디자이너가 끌어다 놓는 것처럼).
// 화면을 160×90 칸(1칸 2px)으로 칠하는 2D 시뮬레이션. 바위는 발밑 지면의 가장 높은 곳에 얹힌다.
const W = 160, H = 90, BLEND = 7;
const ground = (x) => 62 + 6 * Math.sin(x * 0.07) + 4 * Math.sin(x * 0.19 + 1);
const A = 17, HT = 22; // 바위 반폭, 높이
const rockX = (f) => 2 * Math.round(19 + 42 * Math.min(1, Math.max(0, (f - 10) / 230))); // 2칸(4px)씩 옮긴다
const bottomOff = (u) => 3 * u * u; // 밑면이 가장자리로 갈수록 조금 올라간다 (u = -1~1)
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

function place(cx) {
  // 밑면이 지면을 뚫지 않는 가장 낮은 자리 = 발밑 지면에 얹힘
  let base = Infinity;
  for (let x = Math.ceil(cx - A); x <= Math.floor(cx + A); x++) base = Math.min(base, ground(x) + bottomOff((x - cx) / A));
  const bottom = (x) => base - bottomOff((x - cx) / A);
  const top = (x) => base - HT * Math.sqrt(Math.max(0, 1 - ((x - cx) / A) ** 2)) ** 0.7;
  return { cx, base, bottom, top, gap: gapUnder(bottom, ground, Math.ceil(cx - A), Math.floor(cx + A) + 1) };
}

const SKY = [191, 227, 245], DIRT = [138, 90, 59], GRASS = [108, 182, 74];
const terrainAt = (y, gy, x) => (y - gy < 2 ? GRASS : hash(x, y) > 0.85 ? [120, 78, 50] : DIRT);
function rockCol(x, y, r) {
  const n = Math.floor(hash(Math.floor((x - r.cx) / 3), Math.floor((y - r.base) / 3)) * 3) * 10 - 10; // 3칸 덩어리 무늬 3단계
  const lit = 1.15 - Math.floor(((y - r.top(x)) / HT) * 4) * 0.12; // 음영 4단계
  return [124 * lit + n, 126 * lit + n, 134 * lit + n].map(Math.round);
}
// ON에서 메운 뒤의 지면: 바위 밑은 밑면까지, 바위 양옆 6칸은 흙 비탈(1칸에 1.5칸씩 내려감)
function filledGround(x, r) {
  const gy = ground(x), dx = Math.abs(x - r.cx) - A;
  if (dx <= 0) return Math.min(gy, r.bottom(x));
  if (dx > 6) return gy;
  const edge = r.bottom(r.cx + Math.sign(x - r.cx) * A);
  return Math.min(gy, edge + dx * 1.5);
}

export default {
  id: 'nature-terrain-blend',
  keys: [],
  frames: 260,
  variants: [
    { label: 'OFF', sub: '바위를 얹기만 함: 경계가 뚝 끊기고 틈', params: { blend: false } },
    { label: 'ON', sub: `밑 ${BLEND}칸을 지면 색과 섞고 틈은 흙으로`, params: { blend: true } },
  ],
  init: () => ({ rock: place(rockX(0)), mixed: 0 }),
  update(s, inp, { frame }) { s.rock = place(rockX(frame)); },
  draw(ctx, s, { params, index }) {
    const r = s.rock;
    let mixed = 0;
    lowres(ctx, `blend-${index}`, W, H, (x, y) => {
      const gy = params.blend ? filledGround(x, r) : ground(x);
      const inRock = Math.abs(x - r.cx) <= A && y >= r.top(x) && y <= r.bottom(x);
      if (inRock) {
        const c = rockCol(x, y, r);
        if (!params.blend) return c;
        // 지면에서 위로 잰 높이 d에 잡음(±2칸)을 더해 경계를 들쭉날쭉하게 섞는다
        const w = terrainBlend(gy - y + (hash(x - r.cx, Math.round(y - r.base) + 7) - 0.5) * 4, BLEND);
        if (w > 0.05) mixed++;
        const t = hash(Math.floor((x - r.cx) / 2), Math.floor((y - r.base) / 2) + 3) > 0.5 ? GRASS : DIRT;
        return mix(c, t, Math.round(w * 4) / 4).map(Math.round);
      }
      return y >= gy ? terrainAt(y, gy, x) : SKY; // OFF는 바위 밑 틈으로 하늘이 보인다
    }, { scale: 2 });
    s.mixed = mixed;
    if (params.blend) card(ctx, `블렌드 ${BLEND}칸 · 바위 픽셀 ${mixed}개를 지면 색과 섞음 · 틈 ${r.gap}칸 메움`, 6, 166, D.C.on, 9);
    else card(ctx, `바위 밑 빈 틈 ${r.gap}칸 (하늘이 보임) · 섞은 픽셀 0개`, 6, 166, D.C.off, 9);
    tag(ctx, '(시뮬레이션)', 30);
  },
};
