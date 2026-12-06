import * as D from '../src/engine/draw.js';
import { card, tag } from '../src/engine/nature-ui.js';
import { leafShade, poissonDisk } from '../src/core/nature.js';

// 옆에서 본 나무의 잎 덩어리(반지름 50) 안 잎 87장. 해가 카메라 뒤(앞에서 비춤)에서 나무 뒤(역광)로 돈다.
// 3D 빛 계산을 잎 한 장마다 하는 2D 시뮬레이션: 잎 법선은 보는 쪽을 향하고 조금씩 기울어 있다.
const C0 = { x: 160, y: 78 }, R = 50;
const LEAVES = (() => {
  const r = D.rng(14);
  return poissonDisk(2 * R, 2 * R, 7, D.rng(9))
    .map((p) => ({ x: Math.round(C0.x - R + p.x), y: Math.round(C0.y - R + p.y) }))
    .filter((p) => Math.hypot(p.x - C0.x, p.y - C0.y) < R - 2)
    .map((p) => {
      const tx = (r() - 0.5) * 1.4, ty = (r() - 0.5) * 1.4, m = Math.hypot(tx, ty, 1);
      const d = Math.hypot(p.x - C0.x, p.y - C0.y);
      return { ...p, n: [tx / m, ty / m, 1 / m], thick: Math.sqrt(R * R - d * d) };
    });
})();
const PHI = (f) => 15 + 160 * Math.min(1, Math.max(0, (f - 50) / 130)); // 해 각도(도): 0 = 카메라 뒤, 180 = 나무 뒤
const sunDir = (phi) => { const a = (phi * Math.PI) / 180, v = [0.3, -0.35, Math.cos(a)], m = Math.hypot(...v); return v.map((x) => x / m); };
const q16 = (v) => Math.min(255, Math.round(v / 16) * 16);

function shadeAll(phi, translucency) {
  const L = sunDir(phi);
  return LEAVES.map((l) => {
    const ndotl = l.n[0] * L[0] + l.n[1] * L[1] + l.n[2] * L[2];
    const { diffuse, transmit } = leafShade({ ndotl, vdotl: L[2], thickness: l.thick }, { translucency, sigma: 0.03 });
    const k = 0.22 + 0.9 * diffuse;
    return [55 * k + 380 * transmit, 120 * k + 400 * transmit, 45 * k + 120 * transmit].map(q16);
  });
}

export default {
  id: 'nature-leaf-translucency',
  keys: [],
  frames: 260,
  variants: [
    { label: 'OFF', sub: '잎이 빛을 통과시키지 않음', params: { translucency: 0 } },
    { label: 'ON', sub: '반투명 0.8: 역광이 잎을 비춰 나옴', params: { translucency: 0.8 } },
  ],
  init: ({ params }) => ({ phi: PHI(0), cols: shadeAll(PHI(0), params.translucency) }),
  update(s, inp, { frame, params }) {
    s.phi = PHI(frame);
    s.cols = shadeAll(s.phi, params.translucency);
  },
  draw(ctx, s) {
    const back = s.phi > 90;
    ctx.fillStyle = '#bfe3f5'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#86b866'; ctx.fillRect(0, 150, 320, 30);
    // 해: 나무 뒤로 오면 잎 덩어리 오른쪽 위 뒤에 보인다
    if (back) {
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(C0.x + 44, C0.y - 40, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.arc(C0.x + 44, C0.y - 40, 13, 0, Math.PI * 2); ctx.fill();
    } else {
      D.text(ctx, '해: 카메라 뒤에서 비춤', 312, 32, { size: 9, align: 'right', color: D.C.ink, bg: '#ffd84a' });
    }
    ctx.fillStyle = '#5a3d27'; ctx.fillRect(C0.x - 5, C0.y + 30, 10, 150 - C0.y - 30);
    LEAVES.forEach((l, i) => {
      const c = s.cols[i];
      ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
      ctx.fillRect(l.x - 5, l.y - 4, 10, 8);
    });
    const lum = s.cols.reduce((a, c) => a + (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255, 0) / s.cols.length;
    card(ctx, `해 ${Math.round(s.phi)}° (${back ? '역광' : '앞에서 비춤'}) · 잎 평균 밝기 ${Math.round(lum * 100)}%`, 8, 166, back ? 'rgba(27,31,39,0.85)' : 'rgba(62,99,221,0.9)', 10);
    tag(ctx, '(시뮬레이션)', 46);
  },
};
