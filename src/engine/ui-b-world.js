// 미니맵/웨이포인트 데모가 같이 쓰는 위에서 내려다본 넓은 들판 (화면보다 3배 넓다)
import * as D from './draw.js';

export const WORLD = { w: 960, h: 540 };
export const VIEW = { w: 320, h: 180 };

// 나무(원)와 연못. 화면이 따라가며 스크롤되므로 단색 도형만 쓴다.
const rand = D.rng(42);
export const TREES = Array.from({ length: 22 }, () => ({ x: 30 + rand() * 900, y: 30 + rand() * 480, r: 9 + rand() * 7 }));
export const PONDS = [{ x: 300, y: 120, rx: 60, ry: 30 }, { x: 640, y: 400, rx: 70, ry: 34 }];

// 위에서 본 이동: 누른 방향으로 speed만큼, 바라보는 방향(북 0°, 시계 방향)을 기억한다
export function moveTopDown(s, inp, speed) {
  const dx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  const dy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
  if (!dx && !dy) return;
  const len = Math.hypot(dx, dy);
  s.x = Math.max(10, Math.min(WORLD.w - 10, s.x + (dx / len) * speed));
  s.y = Math.max(10, Math.min(WORLD.h - 10, s.y + (dy / len) * speed));
  s.heading = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
}

// 주인공을 가운데에 두되 월드 밖은 보이지 않게
export function cameraFor(p) {
  return {
    x: Math.max(0, Math.min(WORLD.w - VIEW.w, p.x - VIEW.w / 2)),
    y: Math.max(0, Math.min(WORLD.h - VIEW.h, p.y - VIEW.h / 2)),
  };
}

export function drawWorld(ctx, cam) {
  ctx.fillStyle = '#8fcf78'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.save();
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
  ctx.fillStyle = '#5aa6e0';
  for (const p of PONDS) { ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); ctx.fill(); }
  for (const t of TREES) {
    if (t.x < cam.x - 20 || t.x > cam.x + VIEW.w + 20 || t.y < cam.y - 20 || t.y > cam.y + VIEW.h + 20) continue;
    ctx.fillStyle = '#3f7d3a'; ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// 미니맵에 그릴 축소 지도 (나무는 점)
export function drawMiniWorld(ctx, rect) {
  ctx.fillStyle = '#8fcf78'; ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  const kx = rect.w / WORLD.w, ky = rect.h / WORLD.h;
  ctx.fillStyle = '#5aa6e0';
  for (const p of PONDS) { ctx.beginPath(); ctx.ellipse(rect.x + p.x * kx, rect.y + p.y * ky, p.rx * kx, p.ry * ky, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#3f7d3a';
  for (const t of TREES) ctx.fillRect(rect.x + t.x * kx - 1, rect.y + t.y * ky - 1, 2, 2);
}
