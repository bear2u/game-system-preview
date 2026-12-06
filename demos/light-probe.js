import * as D from '../src/engine/draw.js';
import { tag, css, step, tintedSprite } from '../src/engine/light-c-ui.js';
import { probeBlend } from '../src/core/light-c.js';

const GROUND = 150, SPEED = 1.6;
// 구역: 햇빛 초원 → 동굴 → 용암 방. 배경은 구역마다 단색(그림만, 계산 아님)
const ZONES = [
  { x0: 0, x1: 100, sky: '#9fd8ff', floor: '#6cc04a' },
  { x0: 100, x1: 220, sky: '#2b3550', floor: '#3c4150' },
  { x0: 220, x1: 320, sky: '#4a1f1c', floor: '#ff8a3d' },
];
// 프로브: 그 자리에서 미리 찍어 둔 주변광(c)과 반사용 위/아래 색
const PROBES = [
  { x: 40, name: 'P1', c: [1, 0.95, 0.78], up: [0.62, 0.85, 1], down: [0.42, 0.75, 0.3] },
  { x: 125, name: 'P2', c: [0.5, 0.55, 0.75], up: [0.3, 0.36, 0.5], down: [0.3, 0.32, 0.38] },
  { x: 195, name: 'P3', c: [0.3, 0.34, 0.55], up: [0.17, 0.2, 0.32], down: [0.22, 0.24, 0.3] },
  { x: 275, name: 'P4', c: [1, 0.5, 0.28], up: [0.35, 0.12, 0.1], down: [1, 0.55, 0.2] },
];
const GLOBAL = { c: [0.85, 0.85, 0.85], up: [0.62, 0.85, 1], down: [0.55, 0.55, 0.55] };
const mixArr = (a, b, t) => a.map((v, k) => v * (1 - t) + b[k] * t);

export default {
  id: 'light-probe',
  keys: ['right'],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '어디서나 같은 주변광 하나', params: { probes: false } },
    { label: 'ON', sub: '가까운 프로브 두 개를 섞어 씀', params: { probes: true } },
  ],
  input: (f) => ({ right: f >= 10 && f < 190 }),
  init: ({ params }) => sense({ x: 18 }, params),
  update(s, inp, { params }) {
    if (inp.right) s.x = Math.min(302, s.x + SPEED);
    sense(s, params);
  },
  trace: (s) => ({ x: Math.round(s.x), w: s.blend.weights.map((w) => `${PROBES[w.i].name}:${Math.round(w.w * 100)}`).join(' ') }),
  draw(ctx, s, { params, assets }) {
    for (const z of ZONES) {
      ctx.fillStyle = z.sky; ctx.fillRect(z.x0, 0, z.x1 - z.x0, GROUND);
      ctx.fillStyle = z.floor; ctx.fillRect(z.x0, GROUND, z.x1 - z.x0, D.PANEL_H - GROUND);
    }
    const hy = GROUND - 22;
    // 프로브와 연결선
    if (params.probes) {
      for (const w of s.blend.weights) {
        const p = PROBES[w.i];
        ctx.strokeStyle = D.C.on; ctx.lineWidth = w.w > 0.5 ? 3 : 1;
        ctx.beginPath(); ctx.moveTo(s.x, hy); ctx.lineTo(p.x, 62); ctx.stroke();
      }
      ctx.lineWidth = 1;
    }
    for (const p of PROBES) {
      orb(ctx, p.x, 62, 8, p.up, p.down, params.probes ? 1 : 0.35);
      D.text(ctx, p.name, p.x, 80, { size: 8, color: D.C.white, bg: params.probes ? 'rgba(27,31,39,0.8)' : 'rgba(27,31,39,0.35)', align: 'center', pad: 2 });
    }
    // 주인공(주변광으로 물들임)과 옆에 뜬 금속 구슬(반사)
    tintedSprite(ctx, assets.hero, s.x, GROUND + 1, 40, s.amb.map((v) => step(v, 10)));
    orb(ctx, s.x + 18, GROUND - 46, 7, s.up, s.down, 1);
    const msg = params.probes
      ? s.blend.weights.map((w) => `${PROBES[w.i].name} ${Math.round(w.w * 100)}%`).join(' + ')
      : '주변광 고정 85';
    const lx = Math.max(56, Math.min(D.PANEL_W - 56, s.x));
    D.text(ctx, msg, lx, GROUND - 66, { size: 9, color: D.C.white, bg: params.probes ? D.C.on : D.C.off, align: 'center' });
    tag(ctx, '개념 그림: 프로브 값은 예시', 36);
  },
};

// 위/아래 두 색으로 칠한 작은 반사 구슬
function orb(ctx, x, y, r, up, down, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  ctx.fillStyle = css(up.map((v) => v * 255)); ctx.fillRect(x - r, y - r, 2 * r, r);
  ctx.fillStyle = css(down.map((v) => v * 255)); ctx.fillRect(x - r, y, 2 * r, r);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(x - r * 0.5, y - r * 0.6, r * 0.35, r * 0.35);
  ctx.restore();
  ctx.strokeStyle = D.C.ink; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
}

function sense(s, params) {
  s.blend = probeBlend(PROBES, s.x);
  if (params.probes) {
    s.amb = s.blend.c;
    const [a, b] = s.blend.weights;
    const pa = PROBES[a.i], pb = b ? PROBES[b.i] : pa, t = b ? b.w : 0;
    s.up = mixArr(pa.up, pb.up, t); s.down = mixArr(pa.down, pb.down, t);
  } else {
    s.amb = GLOBAL.c; s.up = GLOBAL.up; s.down = GLOBAL.down;
  }
  return s;
}
