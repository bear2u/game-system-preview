import * as D from '../src/engine/draw.js';
import { panel, tag, card, arrow } from '../src/engine/mat-a-draw.js';
import { fresnel } from '../src/core/mat-a.js';

// 연못 단면. 눈이 머리 위(0도)에서 수면을 스치는 자리(85도)로 내려간다.
// 수면에 닿은 시선 중 반사(하늘이 보임) 몫과 투과(물속 돌이 보임) 몫을 화살표 굵기로. 물의 정면 반사율 F0 = 2%.
const F0 = 0.02, PX = 120, WY = 112;
const HOLD = 24, DEGS = [0, 30, 50, 65, 75, 82, 87, 75, 50];
const degAt = (f) => DEGS[Math.floor(f / HOLD) % DEGS.length];
const reflectance = (deg, on) => (on ? fresnel(Math.cos(deg * Math.PI / 180), F0) : F0);
const SKY = [150, 200, 240], BOTTOM = [60, 80, 50];
const mix = (f) => SKY.map((c, i) => Math.round(c * f + BOTTOM[i] * (1 - f)));

export default {
  id: 'mat-fresnel',
  keys: [],
  frames: HOLD * DEGS.length,
  variants: [
    { label: 'OFF', sub: '반사율 고정 2%', params: { on: false } },
    { label: 'ON', sub: '프레넬: 비스듬할수록 반사가 강해짐', params: { on: true } },
  ],
  init: ({ params }) => ({ deg: degAt(0), F: reflectance(degAt(0), params.on) }),
  update(s, inp, { frame, params }) { s.deg = degAt(frame); s.F = reflectance(s.deg, params.on); },
  trace: (s) => ({ deg: s.deg, F: Math.round(s.F * 100) }),
  draw(ctx, s, { params }) {
    panel(ctx, 320, '#cfe6f7');
    // 물과 바닥
    ctx.fillStyle = '#3f7fa8'; ctx.fillRect(0, WY, 230, 180 - WY);
    ctx.fillStyle = '#5a6b3c'; ctx.fillRect(0, 160, 230, 20);
    for (const x of [30, 70, 150, 190]) { ctx.fillStyle = '#8a8f80'; ctx.beginPath(); ctx.ellipse(x, 160, 12, 6, 0, 0, 7); ctx.fill(); }
    // 눈과 시선
    const a = s.deg * Math.PI / 180, L = 86;
    const ex = PX - Math.sin(a) * L, ey = WY - Math.cos(a) * L;
    ctx.fillStyle = D.C.ink; ctx.beginPath(); ctx.ellipse(ex, ey, 7, 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + 1, ey, 2.5, 0, 7); ctx.fill();
    arrow(ctx, ex, ey, PX, WY, D.C.ink, 2);
    // 반사(하늘 쪽)와 투과(물속) 화살표 — 굵기 = 몫
    const rw = 1 + s.F * 12, tw = 1 + (1 - s.F) * 12;
    arrow(ctx, PX, WY, PX + Math.sin(a) * 70, WY - Math.cos(a) * 70, '#ffffff', rw);
    const at = Math.asin(Math.sin(a) / 1.33);
    arrow(ctx, PX, WY, PX + Math.sin(at) * 44, WY + Math.cos(at) * 44, '#1d3d55', tw);
    D.text(ctx, `${s.deg}도`, ex, ey - 12, { size: 9, color: D.C.white, bg: D.C.ink, align: 'center' });
    // 오른쪽: 눈에 보이는 수면 색 = 하늘 × 반사 + 물속 × (1 - 반사)
    const c = mix(s.F);
    ctx.fillStyle = '#2f333d'; ctx.fillRect(230, 0, 90, 180);
    ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; ctx.fillRect(240, 52, 70, 50);
    ctx.strokeStyle = '#fff'; ctx.strokeRect(240, 52, 70, 50);
    D.text(ctx, '눈에 보이는 수면', 275, 42, { size: 8, color: D.C.white, align: 'center' });
    card(ctx, `반사 ${Math.round(s.F * 100)}%`, 275, 116, params.on ? D.C.on : D.C.off, 10);
    D.text(ctx, s.F > 0.3 ? '거울처럼 하늘' : '물속이 보임', 275, 134, { size: 8, color: D.C.white, align: 'center' });
    tag(ctx, '개념 · 흰 화살표 굵기 = 반사 몫', 320, 172);
  },
};
