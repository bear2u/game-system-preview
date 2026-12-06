import * as D from '../src/engine/draw.js';
import { rayBoxExit, probeLookup } from '../src/core/refl.js';
import { tag, card } from '../src/engine/refl-scene.js';

// 방 단면. 바닥(y=FLOOR)은 반짝이는 타일이고, 천장에 밝은 채광창이 있다.
const FLOOR = 132;
const ROOM = { x0: 14, y0: 30, x1: 306, y1: FLOOR };
const PROBE = { x: 160, y: 66 };
const SKY = { x0: 196, x1: 252 };
const EYE_UP = 32;
const STEP = 2;

function wallColor(pt) {
  const e = 0.5;
  if (pt.y <= ROOM.y0 + e) return pt.x >= SKY.x0 && pt.x <= SKY.x1 ? '#ffe066' : '#c3cad8';
  if (pt.x <= ROOM.x0 + e) return pt.y >= 56 && pt.y <= 96 ? '#e5484d' : '#e9dcc4';
  if (pt.x >= ROOM.x1 - e) return pt.y >= 70 ? '#3e9b6a' : '#e9dcc4';
  return '#8a8f9c';
}

const heroX = (f) => 44 + Math.round(200 * (0.5 - 0.5 * Math.cos(Math.min(1, f / 170) * Math.PI)));

function compute(s, frame, boxProjection) {
  s.hx = heroX(frame);
  const eye = { x: s.hx + 3, y: FLOOR - EYE_UP };
  s.eye = eye;
  // 바닥 점마다: 눈 → 바닥 → 반사 방향 r. 정답은 r이 실제로 닿는 벽, 프로브는 조회한 벽.
  s.cells = [];
  for (let x = ROOM.x0; x < ROOM.x1; x += STEP) {
    const p = { x: x + STEP / 2, y: FLOOR };
    const r = { x: p.x - eye.x, y: -(FLOOR - eye.y) };
    s.cells.push({ x, truth: wallColor(rayBoxExit(p, r, ROOM)), got: wallColor(probeLookup(p, r, ROOM, PROBE, { boxProjection })) });
  }
  const p = { x: s.hx + 46, y: FLOOR };
  const r = { x: p.x - eye.x, y: -(FLOOR - eye.y) };
  s.sample = { p, truth: rayBoxExit(p, r, ROOM), got: probeLookup(p, r, ROOM, PROBE, { boxProjection }), r };
  s.err = Math.round(Math.hypot(s.sample.got.x - s.sample.truth.x, s.sample.got.y - s.sample.truth.y));
  return s;
}

function line(ctx, a, b, color, w = 1.5, dash = []) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.setLineDash([]); ctx.lineWidth = 1;
}

function dot(ctx, p, color, r = 3) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
}

export default {
  id: 'refl-probe',
  keys: [],
  frames: 190,
  variants: [
    { label: 'OFF', sub: '방향만으로 프로브 사진을 찾음', params: { box: false } },
    { label: 'ON', sub: '박스 투영: 방 상자에 맞춰 보정', params: { box: true } },
  ],
  init: ({ params }) => compute({}, 0, params.box),
  update(s, inp, { frame, params }) { compute(s, frame, params.box); },
  draw(ctx, s, { assets, params }) {
    ctx.fillStyle = '#2a2f3a'; ctx.fillRect(0, 0, 320, 180);
    // 벽·천장·채광창
    ctx.fillStyle = '#f3ecdf'; ctx.fillRect(ROOM.x0, ROOM.y0, ROOM.x1 - ROOM.x0, FLOOR - ROOM.y0);
    ctx.fillStyle = '#c3cad8'; ctx.fillRect(ROOM.x0, ROOM.y0 - 4, ROOM.x1 - ROOM.x0, 4);
    ctx.fillStyle = '#ffe066'; ctx.fillRect(SKY.x0, ROOM.y0 - 6, SKY.x1 - SKY.x0, 8);
    D.text(ctx, '채광창', (SKY.x0 + SKY.x1) / 2, ROOM.y0 + 9, { size: 8, color: D.C.ink, align: 'center' });
    ctx.fillStyle = '#e5484d'; ctx.fillRect(ROOM.x0, 56, 6, 40);
    ctx.fillStyle = '#e9dcc4'; ctx.fillRect(ROOM.x0, 30, 3, FLOOR - 30); ctx.fillRect(ROOM.x1 - 3, 30, 3, FLOOR - 30);
    ctx.fillStyle = '#3e9b6a'; ctx.fillRect(ROOM.x1 - 6, 70, 6, FLOOR - 70);
    // 프로브: 자기 자리에서 찍은 방 사진 (둘레 색 = 그 방향의 벽)
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      ctx.strokeStyle = wallColor(rayBoxExit(PROBE, { x: Math.cos(a), y: Math.sin(a) }, ROOM)); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(PROBE.x, PROBE.y, 9, a, a + (Math.PI * 2) / 48 + 0.02); ctx.stroke();
    }
    ctx.lineWidth = 1;
    dot(ctx, PROBE, '#ffffff', 5);
    D.text(ctx, '프로브', PROBE.x - 32, PROBE.y, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'center' });
    // 바닥과 바닥에 비친 색 (줄 하나 = 그 자리의 반사)
    ctx.fillStyle = '#4b5263'; ctx.fillRect(0, FLOOR, 320, 180 - FLOOR);
    for (const c of s.cells) { ctx.fillStyle = c.got; ctx.fillRect(c.x, FLOOR + 1, STEP, 12); }
    // 정답 자리(채광창이 실제로 비쳐야 하는 곳) 표시
    const sky = s.cells.filter((c) => c.truth === '#ffe066');
    if (sky.length) {
      const x0 = sky[0].x, x1 = sky.at(-1).x + STEP;
      ctx.strokeStyle = D.C.white; ctx.lineWidth = 1.5; ctx.setLineDash([3, 2]);
      ctx.strokeRect(x0 - 1, FLOOR + 0.5, x1 - x0 + 2, 13);
      ctx.setLineDash([]); ctx.lineWidth = 1;
      D.text(ctx, '정답 자리', (x0 + x1) / 2, FLOOR + 21, { size: 8, color: D.C.white, align: 'center' });
    }
    if (assets.hero) D.sprite(ctx, assets.hero, s.hx, FLOOR + 1, 40);
    // 표본 바닥 점 하나의 광선
    const sm = s.sample;
    line(ctx, s.eye, sm.p, 'rgba(27,31,39,0.6)', 1.2, [2, 2]);
    line(ctx, sm.p, sm.truth, D.C.on, 1.5);
    dot(ctx, sm.truth, D.C.on, 3.5);
    if (!params.box) {
      line(ctx, PROBE, sm.got, D.C.off, 2);
      dot(ctx, sm.got, D.C.off, 3.5);
    } else {
      line(ctx, PROBE, sm.got, D.C.on, 1.5, [4, 3]);
    }
    dot(ctx, sm.p, D.C.accent, 3);
    card(ctx, params.box ? `반사 광선이 닿는 벽 점을 먼저 구함 → 어긋남 ${s.err}px` : `프로브 자리에서 같은 방향 → 다른 벽 점, 어긋남 ${s.err}px`, 6, 166, params.box ? D.C.on : D.C.off);
    tag(ctx, '개념', 320, 150);
  },
};
