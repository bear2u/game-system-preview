// 빛 단위(light-b) 데모가 함께 쓰는 그리기 도우미 (공용 엔진은 건드리지 않는다).
import * as D from './draw.js';
import { cellPoint } from '../core/light-b.js';

export const BG = '#1d2230';      // 방 안(어두운 공기)
export const WALL = '#5b6274';    // 벽 선
export const LAMP = '#ffd34d';

// 패널 전체 배경 (매 프레임 먼저 칠한다: 일부만 칠하면 GIF가 커진다)
export function panelBg(ctx, pw = D.PANEL_W, color = BG) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, pw, D.PANEL_H);
}

// 선형 밝기 → 화면 0~255. 로그 곡선으로 어두운 간접광도 보이게, levels 단계로 계단화해 GIF 디더를 줄인다.
export function tone(v, k = 40, levels = 12) {
  const s = Math.min(1, Math.log(1 + k * Math.max(0, v)) / Math.log(1 + k));
  return Math.round(Math.round(s * levels) / levels * 255);
}

// 오른쪽 아래 작은 표시 (시뮬레이션/개념). 패널 폭 기준 오른쪽 정렬.
export function tag(ctx, str, pw = D.PANEL_W, y = 172) {
  D.text(ctx, str, pw - 6, y, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.78)', align: 'right' });
}

// 배지 옆 설명 (배지 글자 폭을 재서 겹치지 않게). 배지는 하네스가 나중에 그린다.
export function sub(ctx, label, str) {
  ctx.font = `800 11px ${D.FONT}`;
  const x = 8 + ctx.measureText(label).width + 12;
  D.text(ctx, str, x, 12, { size: 10, color: D.C.white, bg: 'rgba(27,31,39,0.7)' });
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

export function line(ctx, x0, y0, x1, y1, color, width = 1, dash = null) {
  ctx.strokeStyle = color; ctx.lineWidth = width;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  if (dash) ctx.setLineDash([]);
  ctx.lineWidth = 1;
}

export function dot(ctx, x, y, r, color, ring = null) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  if (ring) { ctx.strokeStyle = ring; ctx.lineWidth = 1; ctx.stroke(); }
}

// ---------- 선분 방 (light-importance / nee / roulette / restir) ----------
// 월드 좌표 → 화면: view = {x, y, s}
export const wx = (v, x) => v.x + x * v.s;
export const wy = (v, y) => v.y + y * v.s;

export function drawLampRoom(ctx, scene, v) {
  ctx.fillStyle = '#262c3b';
  ctx.fillRect(wx(v, 0), wy(v, 0), scene.W * v.s, scene.H * v.s);
  for (const s of scene.segs) {
    if (s.lamp) continue;
    line(ctx, wx(v, s.x0), wy(v, s.y0), wx(v, s.x1), wy(v, s.y1), WALL, 3);
  }
  const l = scene.lamp;
  ctx.fillStyle = LAMP;
  ctx.fillRect(wx(v, l.x0), wy(v, l.y) - 2, (l.x1 - l.x0) * v.s, 4);
}

// 바닥 띠: 위치별 추정 밝기 vals(0~)를 회색~노랑으로. ref를 주면 아래에 기준 띠를 같이.
export function floorBand(ctx, vals, x, y, w, h, scale = 1) {
  const n = vals.length, cw = w / n;
  for (let i = 0; i < n; i++) {
    const g = tone(vals[i] * scale, 30, 10);
    ctx.fillStyle = `rgb(${g},${Math.round(g * 0.92)},${Math.round(g * 0.7)})`;
    ctx.fillRect(Math.floor(x + i * cw), y, Math.ceil(cw), h);
  }
}

// ---------- 격자 방 (light-ddgi / surfel / voxel-gi / ssgi) ----------
// 상태 객체마다 작은 캔버스를 하나씩 두고, version이 바뀔 때만 다시 칠한다.
const canvases = new WeakMap();
export function gridCanvas(holder, w, h, version, colorAt) {
  let e = canvases.get(holder);
  if (!e) {
    const cv = new OffscreenCanvas(w, h);
    e = { cv, c: cv.getContext('2d'), img: null, version: null };
    e.img = e.c.createImageData(w, h);
    canvases.set(holder, e);
  }
  if (e.version !== version) {
    const d = e.img.data;
    for (let i = 0; i < w * h; i++) {
      const col = colorAt(i);
      d[i * 4] = col[0]; d[i * 4 + 1] = col[1]; d[i * 4 + 2] = col[2]; d[i * 4 + 3] = 255;
    }
    e.c.putImageData(e.img, 0, 0);
    e.version = version;
  }
  return e.cv;
}

export function blit(ctx, cv, x, y, scale) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cv, x, y, cv.width * scale, cv.height * scale);
  ctx.imageSmoothingEnabled = true;
}

export const SECTION = [70, 74, 86]; // 벽 속(잘린 단면) 색
export const BACK = [0.8, 0.78, 0.72]; // 뒷벽(공기 칸) 반사율

// 칸 색: 공기는 뒷벽 × 빛, 표면은 반사율 × 빛, 벽 속은 단면색. light(i) → [r,g,b] 받은 빛.
export function shadeCell(room, i, rgbLight, k = 40, levels = 12) {
  const m = room.solid[i];
  if (m && !room.normal[i]) return SECTION;
  const a = m ? room.materials[m] : BACK;
  return [tone(a[0] * rgbLight[0], k, levels), tone(a[1] * rgbLight[1], k, levels), tone(a[2] * rgbLight[2], k, levels)];
}

export const cellCenter = (room, i, cell) => {
  const p = cellPoint(room, i);
  return { x: p.x * cell, y: p.y * cell };
};
