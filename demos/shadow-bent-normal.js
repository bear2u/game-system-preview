import * as D from '../src/engine/draw.js';
import { GROUND, tag, box, arrow, sun } from '../src/engine/shadow-scene.js';
import { bentNormal, castRay, rectSegs } from '../src/core/shadow.js';

// 처마(지붕) 아래 바닥: 위와 왼쪽은 막혀 있고 오른쪽 아래로만 트여 있다
const wall = { x: 30, y: 52, w: 10, h: GROUND - 52 };
const roof = { x: 30, y: 52, w: 170, h: 8 };
const segs = [...rectSegs(wall), ...rectSegs(roof), [{ x: -10, y: GROUND }, { x: 330, y: GROUND }]];
const UP = { x: 0, y: -1 };
const OPTS = { samples: 16, radius: 220 };
const P = { x: 110, y: GROUND - 0.5 };
const floorPts = [];
for (let x = 42; x < 320; x += 2) {
  const p = { x, y: GROUND - 0.5 };
  floorPts.push({ x, b: bentNormal(p.x, p.y, UP, segs, OPTS) });
}
const PB = floorPts.find((f) => f.x === P.x);

const sunDir = (frame) => {
  const th = -1.35 + (Math.min(1, frame / 200)) * 2.7; // 왼쪽 낮게 → 머리 위 → 오른쪽 낮게
  return { th, L: { x: Math.sin(th), y: -Math.cos(th) } };
};
// 하늘빛 방향 반응 = max(0, 방향·빛). (실제로는 AO도 곱하지만 방향 차이만 보이려고 뺐다)
const shade = (f, L, bent) => Math.max(0, (bent ? f.b.x : 0) * L.x + (bent ? f.b.y : -1) * L.y);

export default {
  id: 'shadow-bent-normal',
  keys: [],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '보통 법선(위쪽)으로 빛 계산', params: { bent: false } },
    { label: 'ON', sub: '벤트 노멀(트인 쪽)으로 빛 계산', params: { bent: true } },
  ],
  init: () => ({ ...sunDir(0) }),
  update(s, inp, { frame }) { Object.assign(s, sunDir(frame)); },
  draw(ctx, s, { params }) {
    D.background(ctx, { hills: false, pit: false });
    // 해는 탐침 점에서 빛 방향으로 화면 가장자리까지 간 곳에 그린다
    const tx = s.L.x > 0 ? (308 - P.x) / s.L.x : s.L.x < 0 ? (12 - P.x) / s.L.x : Infinity;
    const ty = (46 - P.y) / s.L.y;
    const t = Math.min(tx, ty);
    ctx.strokeStyle = 'rgba(255,178,36,0.5)'; ctx.setLineDash([2, 4]);
    ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(P.x + s.L.x * t, P.y + s.L.y * t); ctx.stroke(); ctx.setLineDash([]);
    sun(ctx, P.x + s.L.x * t, P.y + s.L.y * t, 7);
    ctx.fillStyle = '#6b5a4a'; ctx.fillRect(0, GROUND, 320, 40);
    // 바닥 밝기: 처마 아래 구간만 계산 결과로 칠한다
    for (const f of floorPts) {
      const v = Math.round(shade(f, s.L, params.bent) * 8) / 8;
      ctx.fillStyle = `rgb(${Math.round(60 + v * 195)},${Math.round(50 + v * 170)},${Math.round(40 + v * 110)})`;
      ctx.fillRect(f.x, GROUND, 2, 12);
    }
    box(ctx, wall, '#6b7385');
    box(ctx, roof, '#6b7385');
    // 화살표: 보통 법선(흰색)과 벤트 노멀(초록)
    arrow(ctx, P.x, P.y, P.x, P.y - 30, params.bent ? 'rgba(27,31,39,0.35)' : D.C.ink);
    if (params.bent) arrow(ctx, P.x, P.y, P.x + PB.b.x * 34, P.y + PB.b.y * 34, D.C.on, 3);
    D.text(ctx, params.bent ? '벤트 노멀' : '법선', params.bent ? P.x + PB.b.x * 34 + 4 : P.x + 4, params.bent ? P.y + PB.b.y * 34 - 6 : P.y - 36, { size: 8, color: D.C.white, bg: params.bent ? D.C.on : D.C.ink });
    // 탐침 점의 밝기와 실제로 해가 보이는지
    const lit = castRay({ x: P.x, y: P.y }, s.L, segs) === Infinity;
    const v = Math.round(shade(PB, s.L, params.bent) * 100);
    D.text(ctx, `처마 밑 밝기 ${v}% · 해가 ${lit ? '보임' : '가려짐'}`, 160, 166, { size: 10, color: D.C.white, bg: D.C.ink, align: 'center' });
    // 벤트 노멀은 가시성 판정이 아니라 트인 방향의 평균이다: 가장 밝은 순간이 어디로 옮겨 가는지를 본다
    D.text(ctx, params.bent ? '가장 밝을 때 = 해가 트인 오른쪽 아래' : '가장 밝을 때 = 해가 머리 위(지붕에 가려짐)', 160, 30, { size: 9, color: D.C.white, bg: params.bent ? D.C.on : D.C.off, align: 'center' });
    tag(ctx, '개념 (2D로 옮김)', 46);
  },
};
