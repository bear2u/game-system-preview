import * as D from '../src/engine/draw.js';
import { panel, pixels, tag, card, arrow } from '../src/engine/mat-a-draw.js';
import { pomHit2, pomHit, normalFromHeight, dot, norm } from '../src/core/mat-a.js';

// 자갈길 바닥(평평한 사각형 한 장). 깊이 지도: 돌 윗면 0, 돌 사이 틈 1.
// 카메라가 좌우로 기울어진다. OFF: 노멀 매핑만 — 무늬가 제자리에 붙어 있다. ON: POM — 시선을 따라 깊이 지도를 파고들어
// 처음 닿는 자리를 그려서, 비스듬히 볼수록 앞 돌이 뒤 틈을 가린다.
const W = 64, H = 44, S = 2, X0 = 12, Y0 = 34, DEPTH = 5; // DEPTH: 깊이 1일 때 옆으로 밀리는 칸 수(기울기 45도 기준)
const SW = 16, SH = 11;
function stone(x, y) {
  const row = Math.floor(y / SH), sx = x + (row % 2) * (SW / 2);
  const col = Math.floor(sx / SW);
  const lx = ((sx % SW) + SW) % SW - SW / 2 + 0.5, ly = ((y % SH) + SH) % SH - SH / 2 + 0.5;
  const e = (lx / (SW / 2 - 1)) ** 2 + (ly / (SH / 2 - 1)) ** 2;
  return { e, id: col * 7 + row * 3 };
}
// 깊이 지도(실수 좌표, 칸 바깥은 감싸기)
const depthAt = (x, y) => { const e = stone(Math.floor(x), Math.floor(y)).e; return e < 0.45 ? 0.08 * e : e < 1 ? 0.04 + (e - 0.45) / 0.55 * 0.96 : 1; };
const HM = { w: W, h: H, at: (x, y) => 1 - depthAt(x, y) };
const LIGHT = norm([-0.5, 0.5, 0.7]);
function colorAt(x, y) {
  const d = depthAt(x, y), st = stone(Math.floor(x), Math.floor(y));
  const n = normalFromHeight(HM, ((Math.floor(x) % W) + W) % W, ((Math.floor(y) % H) + H) % H, 3);
  const k = Math.max(0, dot(n, LIGHT)) * 1.1 + 0.12;
  if (d > 0.9) return [0.12 * k, 0.08 * k, 0.05 * k]; // 틈의 흙
  const g = 0.42 + (st.id % 5) * 0.05;
  return [g * k, g * 0.97 * k, g * 0.92 * k];
}
const PERIOD = 200;
const angleAt = (f) => Math.sin((f / PERIOD) * Math.PI * 2) * 55; // 도
// 그린 칸 가운데 틈(깊이 0.9 넘는 자리)이 보이는 비율
function gapShare(deg, on) {
  const sx = Math.tan(deg * Math.PI / 180) * DEPTH, sy = DEPTH * 0.3;
  let k = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const [u, v] = on ? pomHit2(depthAt, x + 0.5, y + 0.5, sx, sy, 1, 24) : [x + 0.5, y + 0.5];
    if (depthAt(u, v) > 0.9) k++;
  }
  return k / (W * H);
}
// 단면(돌 한 줄, y=5)
const PROF_Y = 5;

export default {
  id: 'mat-pom',
  keys: [],
  frames: PERIOD,
  variants: [
    { label: 'OFF', sub: '노멀 매핑만: 무늬가 붙어 있음', params: { on: false } },
    { label: 'ON', sub: 'POM: 각도 따라 틈이 가려짐', params: { on: true } },
  ],
  init: ({ params }) => ({ deg: 0, gap: gapShare(0, params.on) }),
  update(s, inp, { frame, params }) { s.deg = angleAt(frame); s.gap = gapShare(s.deg, params.on); },
  trace: (s) => ({ deg: Math.round(s.deg), gap: Math.round(s.gap * 100) }),
  draw(ctx, s, { params }) {
    panel(ctx);
    const sx = Math.tan(s.deg * Math.PI / 180) * DEPTH, sy = DEPTH * 0.3;
    pixels(ctx, X0, Y0, W, H, S, (x, y) => {
      const [u, v] = params.on ? pomHit2(depthAt, x + 0.5, y + 0.5, sx, sy, 1, 24) : [x + 0.5, y + 0.5];
      return colorAt(u, v);
    }, 16);
    ctx.strokeStyle = '#8b93a7'; ctx.strokeRect(X0 - 0.5, Y0 - 0.5, W * S + 1, H * S + 1);
    D.text(ctx, `카메라 ${s.deg > 0 ? '오른쪽' : '왼쪽'} ${Math.abs(Math.round(s.deg))}도`, X0 + W, Y0 - 9, { size: 9, color: D.C.white, align: 'center' });
    card(ctx, `틈이 보이는 넓이 ${Math.round(s.gap * 100)}%`, X0 + W, Y0 + H * S + 14, params.on ? D.C.on : D.C.off);
    // 오른쪽: 단면. 위 점선 = 실제 바닥 면(평평), 아래 선 = 깊이 지도
    const gx = 166, gw = 146, top = 70, deep = 34, cell = gw / 40;
    ctx.strokeStyle = '#8b93a7'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(gx, top); ctx.lineTo(gx + gw, top); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#6b7080'; ctx.beginPath(); ctx.moveTo(gx, top + deep);
    for (let i = 0; i <= 80; i++) { const x = i / 2; ctx.lineTo(gx + x * cell, top + depthAt(x + 8, PROF_Y) * deep); }
    ctx.lineTo(gx + gw, top + deep + 8); ctx.lineTo(gx, top + deep + 8); ctx.fill();
    // 시선 세 줄
    const slope = Math.tan(s.deg * Math.PI / 180) * DEPTH; // 깊이 1당 칸
    for (const x0 of [8, 16, 24]) { // 틈 위, 돌 위, 틈 위
      const hit = params.on ? pomHit((x) => depthAt(x + 8, PROF_Y), x0, slope, 1, 48) : x0;
      const hy = params.on ? top + depthAt(hit + 8, PROF_Y) * deep : top;
      const ex = gx + x0 * cell - slope * cell * 0.9, ey = top - deep * 0.9;
      arrow(ctx, ex, ey, gx + hit * cell, hy, params.on ? '#5ee09a' : '#ff8a8d', 1.5);
      ctx.fillStyle = params.on ? D.C.on : D.C.off; ctx.beginPath(); ctx.arc(gx + hit * cell, hy, 3, 0, 7); ctx.fill();
      if (!params.on) { // 평평한 면에서 멈추고 바로 아래 무늬 색을 쓴다
        ctx.strokeStyle = '#ff8a8d'; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.moveTo(gx + hit * cell, hy); ctx.lineTo(gx + hit * cell, top + depthAt(hit + 8, PROF_Y) * deep); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    D.text(ctx, params.on ? '시선이 깊이 지도에 처음 닿는 곳' : '평평한 면에서 멈추고 바로 아래 색', gx + gw / 2, top + deep + 22, { size: 8, color: '#c9cfdb', align: 'center' });
    D.text(ctx, '단면', gx + 4, top - deep - 4, { size: 8, color: '#c9cfdb' });
    tag(ctx, '개념 · 바닥은 평평한 사각형 한 장', 320, 172);
  },
};
