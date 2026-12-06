import * as D from '../src/engine/draw.js';
import { encodeBC1, decodeBC1, textureBytes, quantizeMesh } from '../src/core/perf-b.js';
import { card, tag, MUTED } from '../src/engine/perf-b-ui.js';

// 같은 텍스처(48×48)와 메시(꼭짓점 128개)를 압축 없이 / 압축해서 불러온다.
// 압축은 실제로 계산한다(BC1, 8비트 양자화). 읽기 속도(프레임당 64바이트)만 가정이다.
const TW = 48, RATE = 64, NV = 128, BITS = 8;

function texel(x, y) {
  // 하늘 그라데이션 + 꽃 + 오른쪽 아래 색 조각 무늬(작은 칸에 색이 많이 섞임)
  let c = [120 + y * 2, 170 + y, 235];
  const dx = x - 20, dy = y - 20, r = Math.hypot(dx, dy);
  if (x >= 19 && x <= 21 && y > 24) c = [60, 150, 60];
  if (r < 13 && Math.cos(Math.atan2(dy, dx) * 5) > -0.2) c = [225, 60, 80];
  if (r < 5) c = [250, 210, 60];
  if (x >= 30 && y >= 30) c = [[230, 60, 60], [60, 180, 80], [70, 90, 220], [240, 200, 40]][((x >> 1) + (y >> 1) * 3) % 4];
  return c.map((v) => Math.max(0, Math.min(255, Math.round(v))));
}
const RAW = Array.from({ length: TW * TW }, (_, i) => texel(i % TW, Math.floor(i / TW)));
const BC1 = RAW.map((p) => p.slice());
for (let by = 0; by < TW; by += 4) for (let bx = 0; bx < TW; bx += 4) {
  const ids = [];
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) ids.push((by + y) * TW + bx + x);
  decodeBC1(encodeBC1(ids.map((i) => RAW[i]))).forEach((p, k) => { BC1[ids[k]] = p; });
}
const MESH = Array.from({ length: NV }, (_, i) => {
  const a = (i / NV) * Math.PI * 2, r = 40 + 6 * Math.sin(a * 7) + 3 * Math.sin(a * 13);
  return { x: 50 + Math.cos(a) * r, y: 50 + Math.sin(a) * r };
});
const QMESH = quantizeMesh(MESH, BITS);
const MESH_ERR = Math.max(...MESH.map((p, i) => Math.hypot(p.x - QMESH.points[i].x, p.y - QMESH.points[i].y)));
const SIZES = {
  raw: { tex: textureBytes(TW, TW, 'rgba8'), mesh: QMESH.rawBytes, rowBytes: TW * 4, rowPx: 1 },
  packed: { tex: textureBytes(TW, TW, 'bc1'), mesh: QMESH.bytes, rowBytes: (TW / 4) * 8, rowPx: 4 },
};
const images = {};
function image(key, px) {
  if (images[key]) return images[key];
  const c = new OffscreenCanvas(TW, TW);
  const id = c.getContext('2d').createImageData(TW, TW);
  px.forEach((p, i) => { id.data.set([...p, 255], i * 4); });
  c.getContext('2d').putImageData(id, 0, 0);
  return (images[key] = c);
}
const kb = (b) => `${(b / 1024).toFixed(1)}KB`;

export default {
  id: 'perf-compression',
  keys: [],
  frames: 176,
  variants: [
    { label: 'OFF', sub: '압축 없음: RGBA 4바이트/픽셀, 좌표 float32', params: { packed: false } },
    { label: 'ON', sub: '텍스처 BC1(1/8) · 메시 8비트(1/4)', params: { packed: true } },
  ],
  init: ({ params }) => ({ read: 0, doneAt: null, sz: params.packed ? SIZES.packed : SIZES.raw }),
  update(s, inp, { frame }) {
    const total = s.sz.tex + s.sz.mesh;
    s.read = Math.min(total, s.read + RATE);
    if (s.read >= total && s.doneAt === null) s.doneAt = frame + 1;
  },
  trace: (s) => ({ read: s.read, doneAt: s.doneAt }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#eef1f5'; ctx.fillRect(0, 0, 320, 180);
    const sz = s.sz, img = image(params.packed ? 'bc1' : 'raw', params.packed ? BC1 : RAW);
    // 텍스처: 읽은 줄까지만 보인다
    const rows = Math.min(TW, Math.floor(Math.min(s.read, sz.tex) / sz.rowBytes) * sz.rowPx);
    const S = 2, tx = 10, ty = 34;
    ctx.fillStyle = '#c9cfdb'; ctx.fillRect(tx, ty, TW * S, TW * S);
    ctx.imageSmoothingEnabled = false;
    if (rows > 0) ctx.drawImage(img, 0, 0, TW, rows, tx, ty, TW * S, rows * S);
    // 확대: 색 조각 무늬가 있는 오른쪽 아래 12×12
    const zx = 112, zy = 34, Z = 4;
    ctx.fillStyle = '#c9cfdb'; ctx.fillRect(zx, zy, 48, 48);
    if (rows >= TW) ctx.drawImage(img, 32, 32, 12, 12, zx, zy, 48, 48);
    ctx.imageSmoothingEnabled = true;
    ctx.strokeStyle = D.C.ink; ctx.strokeRect(tx + 32 * S + 0.5, ty + 32 * S + 0.5, 12 * S, 12 * S); ctx.strokeRect(zx + 0.5, zy + 0.5, 48, 48);
    D.text(ctx, `${Z}배 확대`, zx, zy + 56, { size: 8, color: MUTED });
    if (params.packed && rows >= TW) D.text(ctx, '초록이 회색으로 번짐', zx, zy + 68, { size: 8, weight: 900, color: D.C.off });
    // 메시: 텍스처 다음에 읽는다
    const meshRead = s.read >= sz.tex + sz.mesh;
    const mx = 186, my = 30;
    const pts = params.packed ? QMESH.points : MESH;
    if (meshRead) {
      ctx.fillStyle = '#8e4ec6'; ctx.strokeStyle = D.C.ink;
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(mx + p.x * 0.9, my + p.y * 0.9) : ctx.moveTo(mx + p.x * 0.9, my + p.y * 0.9))); ctx.closePath();
      ctx.fill(); ctx.stroke();
      D.text(ctx, params.packed ? `오차 최대 ${MESH_ERR.toFixed(2)}px: 안 보임` : '원본 좌표', mx + 45, my + 98, { size: 8, weight: 900, align: 'center', color: params.packed ? D.C.on : MUTED });
    } else {
      ctx.strokeStyle = '#9aa1ae'; ctx.setLineDash([3, 3]); ctx.strokeRect(mx + 8, my + 8, 90, 90); ctx.setLineDash([]);
      D.text(ctx, '메시 대기 중', mx + 53, my + 53, { size: 8, color: MUTED, align: 'center' });
    }
    // 읽기 진행
    const total = sz.tex + sz.mesh;
    card(ctx, 6, 148, 308, 28);
    D.text(ctx, `텍스처 ${kb(sz.tex)} + 메시 ${kb(sz.mesh)} = ${kb(total)}`, 12, 156, { size: 8, color: MUTED });
    D.bar(ctx, 12, 164, 150, 6, s.read / total, params.packed ? D.C.on : D.C.off);
    const t = s.doneAt !== null ? `불러오기 끝 ${(s.doneAt / 60).toFixed(2)}초` : `읽는 중 ${kb(s.read)}`;
    D.text(ctx, t, 170, 167, { size: 10, weight: 900, color: s.doneAt !== null ? (params.packed ? D.C.on : D.C.off) : D.C.ink });
    tag(ctx, `읽기 속도 ${RATE}B/프레임 가정 (시뮬레이션)`, 320, 140);
  },
};
