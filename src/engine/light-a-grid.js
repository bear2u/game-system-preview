// 빛 단위(light-a) 데모가 함께 쓰는 그리기 도우미 (공용 엔진은 건드리지 않는다).
import * as D from './draw.js';
import { cellColor, defaultRoom, solveGI, march, surfaceRadiance } from '../core/light-a.js';

export const CELL = 4;
export const SECTION = [78, 82, 94]; // 잘린 벽 속 색

// 선형 rgb → 화면 0~255. 햇빛(1)과 간접광(0.01~0.1)이 같이 보이도록 로그 곡선(카메라 응답처럼)을 쓰고,
// levels 단계로 계단화해 GIF 디더를 줄인다.
export function toScreen(rgb, k = 1000, levels = 10) {
  const norm = Math.log(1 + k);
  return rgb.map((v) => {
    const s = Math.min(1, Math.log(1 + k * Math.max(0, v)) / norm);
    return Math.round(Math.round(s * levels) / levels * 255);
  });
}

// 칸 색 함수(i -> [r,g,b] 0~255 또는 null)로 작은 그림을 만들어 둔다. draw에서만 부른다(캔버스 필요).
const cache = new Map();
export function cellImage(key, w, h, colorAt) {
  if (cache.has(key)) return cache.get(key);
  const cv = new OffscreenCanvas(w, h);
  const c = cv.getContext('2d');
  const img = c.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const col = colorAt(i) || SECTION;
    img.data[i * 4] = col[0]; img.data[i * 4 + 1] = col[1]; img.data[i * 4 + 2] = col[2]; img.data[i * 4 + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  cache.set(key, cv);
  return cv;
}

// 방 조명 결과(total rgb)를 그림으로
export function roomImage(key, room, total) {
  return cellImage(key, room.w, room.h, (i) => {
    const c = cellColor(room, total, i);
    return c && toScreen(c);
  });
}

export function blit(ctx, cv, x = 0, y = 0, scale = CELL) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cv, x, y, cv.width * scale, cv.height * scale);
  ctx.imageSmoothingEnabled = true;
}

// 오른쪽 아래 작은 표시 (시뮬레이션/개념). 패널 폭 기준으로 오른쪽 정렬.
export function tag(ctx, str, y = 172, pw = 320) {
  D.text(ctx, str, pw - 6, y, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.72)', align: 'right' });
}

export function arrow(ctx, x0, y0, x1, y1, color, width = 2) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.beginPath(); ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - Math.cos(a - 0.5) * 6, y1 - Math.sin(a - 0.5) * 6);
  ctx.lineTo(x1 - Math.cos(a + 0.5) * 6, y1 - Math.sin(a + 0.5) * 6);
  ctx.fill(); ctx.lineWidth = 1;
}

// 창문 밖 해 표시: 창문 앞 노란 화살표
export function sunArrow(ctx, room, y0 = 8, y1 = 21) {
  const s = room.sun;
  for (let y = y0 + 2; y < y1; y += 5) {
    const x = 1.5 * CELL, yy = y * CELL;
    arrow(ctx, x + s.x * 10, yy + s.y * 10, x + 2, yy + 1, '#ffd34d', 2);
  }
}

// 탐침 점에서 광선을 그린다: hits = [{x,y,col}] (화면 좌표)
export function rays(ctx, px, py, hits, width = 1) {
  ctx.lineWidth = width;
  for (const h of hits) {
    ctx.strokeStyle = h.col;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(h.x, h.y); ctx.stroke();
  }
  ctx.lineWidth = 1;
  ctx.fillStyle = D.C.ink; ctx.beginPath(); ctx.arc(px, py, 3, 0, 7); ctx.fill();
  ctx.fillStyle = D.C.white; ctx.beginPath(); ctx.arc(px, py, 1.5, 0, 7); ctx.fill();
}

// 데모들이 같이 쓰는 방 조명 결과(4번까지 튕김). 모듈에서 한 번만 계산한다.
let SOL = null;
export function roomSolution() {
  if (!SOL) {
    const room = defaultRoom();
    const gi = solveGI(room, { bounces: 4, rays: 256 });
    SOL = { room, gi, L: gi.steps.map((t) => surfaceRadiance(room, t)) };
  }
  return SOL;
}

// 탐침(칸 좌표)에서 n개 방향으로 광선: 맞은 칸 화면 좌표와 그 칸이 내보내는 밝기(L)
export function probeRays(room, L, px, py, n, turn = 0) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = ((k + turn) / n) * Math.PI * 2;
    const dx = Math.cos(a), dy = Math.sin(a);
    const j = march(room, px, py, dx, dy);
    if (j < 0) { out.push({ x: (px + dx * 60) * CELL, y: (py + dy * 60) * CELL, L: 0, sky: true }); continue; }
    const cx = (j % room.w) + 0.5, cy = Math.floor(j / room.w) + 0.5;
    out.push({ x: cx * CELL, y: cy * CELL, L: (L[j * 3] + L[j * 3 + 1] + L[j * 3 + 2]) / 3 });
  }
  return out;
}
