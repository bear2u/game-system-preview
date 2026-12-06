import * as D from '../src/engine/draw.js';
import { tag } from '../src/engine/light-a-grid.js';
import { pbrShade, phongShade, linearToSrgb } from '../src/core/light-a.js';

const R = 30, CY = 86;
const MATS = [
  { name: '금속(구리)', x: 58, base: [0.95, 0.64, 0.54], metallic: 1, roughness: 0.38, shininess: 30, off: '흰 하이라이트: 플라스틱 같음', on: '하이라이트가 구리색' },
  { name: '거친 돌', x: 160, base: [0.42, 0.4, 0.37], metallic: 0, roughness: 0.92, shininess: 4, off: '거친데 넓게 번쩍', on: '넓고 어둡게 퍼짐' },
  { name: '매끈한 플라스틱', x: 262, base: [0.75, 0.06, 0.05], metallic: 0, roughness: 0.18, shininess: 60, off: '이 재질만 그럴듯함', on: '작고 흰 하이라이트' },
];
// 조명: 왼쪽 위 → 오른쪽 위로 다섯 자리를 옮겨 가며(자리마다 HOLD프레임 멈춤), 중간에 흰 햇빛 → 주황 전등으로 바뀐다
const HOLD = 26, SPOTS = [-0.9, -0.45, 0, 0.45, 0.9];
const lightAt = (f) => {
  const k = Math.floor(f / HOLD);
  const a = SPOTS[k % SPOTS.length];
  const l = { x: Math.sin(a), y: 0.55, z: Math.cos(a) };
  const len = Math.hypot(l.x, l.y, l.z);
  const warm = k >= SPOTS.length;
  return { dir: { x: l.x / len, y: l.y / len, z: l.z / len }, color: warm ? [1.5, 0.95, 0.45] : [1.3, 1.3, 1.3], name: warm ? '주황 전등' : '흰 햇빛' };
};
const toByte = (v) => Math.round(Math.round(linearToSrgb(Math.max(0, Math.min(1, v))) * 32) / 32 * 255);

let canvas = null;
function sphere(ctx, m, light, pbr) {
  const size = R * 2;
  canvas ||= new OffscreenCanvas(size, size);
  const c = canvas.getContext('2d');
  const img = c.createImageData(size, size);
  const v = { x: 0, y: 0, z: 1 };
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const dx = (px + 0.5 - R) / R, dy = -(py + 0.5 - R) / R;
    const rr = dx * dx + dy * dy;
    const o = (py * size + px) * 4;
    if (rr > 1) { img.data[o + 3] = 0; continue; }
    const n = { x: dx, y: dy, z: Math.sqrt(1 - rr) };
    const col = pbr
      ? pbrShade({ n, v, l: light.dir, base: m.base, metallic: m.metallic, roughness: m.roughness, light: light.color })
      : phongShade({ n, v, l: light.dir, base: m.base, shininess: m.shininess, light: light.color });
    img.data[o] = toByte(col[0]); img.data[o + 1] = toByte(col[1]); img.data[o + 2] = toByte(col[2]); img.data[o + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  ctx.drawImage(canvas, m.x - R, CY - R);
}

export default {
  id: 'light-pbr',
  keys: [],
  frames: HOLD * SPOTS.length * 2,
  variants: [
    { label: 'OFF', sub: '옛 방식: 재질마다 손으로 맞춘 하이라이트', params: { pbr: false } },
    { label: 'ON', sub: 'PBR: 금속도·거칠기 두 값으로', params: { pbr: true } },
  ],
  init: () => ({ light: lightAt(0) }),
  update(s, inp, { frame }) {
    s.light = lightAt(frame);
  },
  trace: (s) => ({ light: s.light.name, x: +s.light.dir.x.toFixed(2) }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#3a3f4b'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#2f333d'; ctx.fillRect(0, CY + R + 4, 320, 180);
    // 빛 방향 표시
    const lx = 160 + s.light.dir.x * 70;
    const col = s.light.name === '흰 햇빛' ? '#ffffff' : '#ffa94d';
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(lx, 34, 5, 0, 7); ctx.fill();
    D.text(ctx, `조명: ${s.light.name}`, 314, 30, { size: 9, color: D.C.ink, bg: col, align: 'right' });
    for (const m of MATS) {
      sphere(ctx, m, s.light, params.pbr);
      D.text(ctx, m.name, m.x, CY + R + 12, { size: 9, color: D.C.white, align: 'center' });
      const note = params.pbr ? m.on : m.off;
      if (note) D.text(ctx, note, m.x, CY + R + 26, { size: 8, color: D.C.white, align: 'center', bg: params.pbr ? D.C.on : D.C.off });
    }
    tag(ctx, params.pbr ? '개념 · 구리: 금속도 1 거칠기 0.38 / 돌: 0, 0.92' : '개념 · 지수 30 / 4 / 60을 손으로 정함', 172, 320);
  },
};
