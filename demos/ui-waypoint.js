import { projectMarker, metersLabel } from '../src/core/ui-b.js';
import * as D from '../src/engine/draw.js';
import { VIEW, moveTopDown, cameraFor, drawWorld } from '../src/engine/ui-b-world.js';
import { stat } from '../src/engine/ui-b-draw.js';

const GOAL = { x: 780, y: 300 };
const START = { x: 150, y: 120 };
const SPEED = 3.4;
const MARGIN = 16;
const PX_PER_M = 4;
// 같은 입력: 오른쪽 → 아래 → 오른쪽 → 멈춤
const PATH = [[0, 60, 'right'], [60, 100, 'down'], [100, 196, 'right']];

export default {
  id: 'ui-waypoint',
  keys: ['right', 'down'],
  frames: 230,
  variants: [
    { label: 'OFF', sub: '마커 없음', params: { marker: false } },
    { label: 'ON', sub: '상자에 웨이포인트 + 거리', params: { marker: true } },
  ],
  input: (f) => {
    const seg = PATH.find(([a, b]) => f >= a && f < b);
    return seg ? { [seg[2]]: true } : {};
  },
  init: () => ({ x: START.x, y: START.y, heading: 90 }),
  update(s, inp) { moveTopDown(s, inp, SPEED); },
  trace: (s) => {
    const m = projectMarker(GOAL, cameraFor(s), VIEW, MARGIN);
    return { x: Math.round(s.x), y: Math.round(s.y), on: m.onScreen, mx: m.x, my: m.y, d: metersLabel(s, GOAL, PX_PER_M) };
  },
  draw(ctx, s, { assets, params }) {
    const cam = cameraFor(s);
    drawWorld(ctx, cam);
    D.sprite(ctx, assets.crate, GOAL.x - cam.x, GOAL.y - cam.y + 10, 22);
    D.sprite(ctx, assets.hero, s.x - cam.x, s.y - cam.y + 10, 24, { flip: s.heading > 180 });
    D.text(ctx, '퀘스트: 보물 상자 찾기', 8, 32, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.7)' });
    const m = projectMarker(GOAL, cam, VIEW, MARGIN);
    const dist = metersLabel(s, GOAL, PX_PER_M);
    if (!params.marker) {
      stat(ctx, m.onScreen ? '상자가 화면에 들어옴' : '상자 위치: 알 수 없음', 8, 170, m.onScreen);
      return;
    }
    if (m.onScreen) pin(ctx, m.x, m.y - 22, dist);
    else edgeMarker(ctx, m, dist);
    stat(ctx, m.onScreen ? `마커가 상자 위에 · ${dist}` : `마커가 화면 끝에서 방향 표시 · ${dist}`, 8, 170, true);
  },
};

// 화면 안: 목표 위에 꽂힌 핀과 거리
function pin(ctx, x, y, dist) {
  ctx.fillStyle = D.C.accent; ctx.strokeStyle = D.C.ink; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y + 10); ctx.lineTo(x + 7, y); ctx.lineTo(x, y - 8); ctx.lineTo(x - 7, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 1;
  D.text(ctx, dist, x, y - 17, { size: 10, color: D.C.ink, bg: D.C.accent, align: 'center' });
}

// 화면 밖: 가장자리에 붙인 표시, 화살표는 목표 쪽을 가리킨다
function edgeMarker(ctx, m, dist) {
  ctx.save();
  ctx.translate(m.x, m.y); ctx.rotate(m.angle);
  ctx.fillStyle = D.C.accent; ctx.strokeStyle = D.C.ink; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(0, -8); ctx.lineTo(0, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.lineWidth = 1;
  const tx = m.x - Math.cos(m.angle) * 26, ty = m.y - Math.sin(m.angle) * 16;
  D.text(ctx, dist, tx, ty, { size: 10, color: D.C.ink, bg: D.C.accent, align: 'center' });
}
