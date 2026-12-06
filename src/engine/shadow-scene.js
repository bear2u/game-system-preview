// 그림자 단위 데모가 함께 쓰는 그리기 도우미 (공용 엔진은 건드리지 않는다).
import * as D from './draw.js';

export const GROUND = 140;
export const SHADE = '18,26,48';

export function scene(ctx, { ground = true } = {}) {
  D.background(ctx, { hills: false, pit: false });
  if (ground) D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
}

// fn(x, y) -> 0..1 그림자 양. 같은 값이 이어지는 칸은 한 번에 칠한다.
export function shadeGrid(ctx, fn, { x0 = 0, y0 = 0, x1 = 320, y1 = GROUND + 6, cell = 4, max = 0.5, levels = 4, color = SHADE } = {}) {
  for (let y = y0; y < y1; y += cell) {
    let runX = x0, runV = -1;
    const flush = (xEnd) => {
      if (runV > 0) { ctx.fillStyle = `rgba(${color},${(runV * max).toFixed(3)})`; ctx.fillRect(runX, y, xEnd - runX, cell); }
    };
    for (let x = x0; x < x1; x += cell) {
      let v = Math.max(0, Math.min(1, fn(x + cell / 2, y + cell / 2)));
      v = Math.round(v * levels) / levels;
      if (v !== runV) { flush(x); runX = x; runV = v; }
    }
    flush(x1);
  }
}

export function sun(ctx, x, y, r = 9) {
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffb224'; ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3)); ctx.lineTo(x + Math.cos(a) * (r + 7), y + Math.sin(a) * (r + 7)); ctx.stroke();
  }
  ctx.lineWidth = 1;
}

export function lamp(ctx, x, y) {
  ctx.fillStyle = '#4a4f5c'; ctx.fillRect(x - 2, y, 4, GROUND - y);
  ctx.fillStyle = '#ffe58a'; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,229,138,0.35)'; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill();
}

// 오른쪽 아래 작은 표시 (시뮬레이션/개념)
export function tag(ctx, str, y = 172, x = 314) {
  D.text(ctx, str, x, y, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.72)', align: 'right' });
}

export function box(ctx, r, color = '#5b6478') {
  ctx.fillStyle = color; ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(r.x, r.y, r.w, 2);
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

// 섀도 맵 깊이 줄. 각 칸의 빛줄기가 y 높이의 수평선을 지나는 곳에 그린다 (빛이 기울어도 가로 줄로 보임).
export function stripX(map, u, y) {
  return u * map.P.x + ((y - u * map.P.y) / map.L.y) * map.L.x;
}

export function depthStrip(ctx, map, y, h, { dmin = 40, dmax = GROUND, hi = -1 } = {}) {
  for (let i = 0; i < map.res; i++) {
    const xa = stripX(map, map.u0 + i * map.w, y), xb = stripX(map, map.u0 + (i + 1) * map.w, y);
    const k = Math.max(0, Math.min(1, (map.depth[i] - dmin) / (dmax - dmin)));
    const g = Math.round(40 + k * 200);
    ctx.fillStyle = `rgb(${g},${g},${g})`;
    ctx.fillRect(xa, y, xb - xa + 0.5, h);
  }
  const x0 = stripX(map, map.u0, y), x1 = stripX(map, map.u1, y);
  ctx.strokeStyle = D.C.ink; ctx.strokeRect(x0 + 0.5, y + 0.5, x1 - x0 - 1, h - 1);
  if (hi >= 0 && hi < map.res) {
    const xa = stripX(map, map.u0 + hi * map.w, y), xb = stripX(map, map.u0 + (hi + 1) * map.w, y);
    ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2;
    ctx.strokeRect(xa, y - 1, xb - xa, h + 2); ctx.lineWidth = 1;
  }
}

// 지도 범위를 화면 가로 폭(y 높이 기준)에 맞춘다
export function uRangeAt(angle, y, x0 = 0, x1 = 320) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { u0: x0 * c - y * s, u1: x1 * c - y * s };
}

export function platform(ctx, r) {
  ctx.fillStyle = D.C.dirt; ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = D.C.grass; ctx.fillRect(r.x, r.y, r.w, 4);
  ctx.fillStyle = D.C.grassLight; ctx.fillRect(r.x, r.y, r.w, 1);
}
