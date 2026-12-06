import * as D from '../src/engine/draw.js';
import { tag, step, mix } from '../src/engine/light-c-ui.js';
import { causticFloor } from '../src/core/light-c.js';

const SURF = 62, FLOOR = 142, BINS = 80, RAYS = 1600;
const WATER = [40, 92, 150], LIT = [235, 250, 255];
// 수면 높이: 두 물결을 겹침. 진폭×파수² ≈ 0.04~0.06 → 바닥 깊이(80px) 근처에서 초점이 맺힌다
const wave = (x, t) => ({
  y: 5 * Math.sin(x * 0.09 - t * 0.05) + 2.5 * Math.sin(x * 0.15 + t * 0.035 + 1),
  slope: 5 * 0.09 * Math.cos(x * 0.09 - t * 0.05) + 2.5 * 0.15 * Math.cos(x * 0.15 + t * 0.035 + 1),
});

export default {
  id: 'light-caustics',
  keys: [],
  frames: 180,
  variants: [
    { label: 'OFF', sub: '굴절 없음: 빛이 곧게 내려감', params: { eta: 1 } },
    { label: 'ON', sub: '코스틱스: 물결에서 굴절해 모임', params: { eta: 1 / 1.33 } },
  ],
  init: ({ params }) => measure({ f: 0 }, params),
  // 물결은 4프레임마다 한 번 바뀐다 (GIF 용량)
  update(s, inp, { frame, params }) { s.f = Math.floor(frame / 4) * 4; measure(s, params); },
  trace: (s) => ({ peak: +s.r.peak.toFixed(2), min: Math.min(...s.r.bins) }),
  draw(ctx, s, { params }) {
    // 배경: 위는 공기, 아래는 물
    ctx.fillStyle = '#cfe9f7'; ctx.fillRect(0, 0, D.PANEL_W, D.PANEL_H);
    ctx.fillStyle = `rgb(${WATER.join(',')})`; ctx.fillRect(0, SURF - 8, D.PANEL_W, FLOOR - SURF + 8);
    // 해에서 곧게 내려오는 빛 (공기 중)
    ctx.strokeStyle = 'rgba(255,190,40,0.9)'; ctx.lineWidth = 1;
    for (let x = 10; x < D.PANEL_W; x += 20) {
      ctx.beginPath(); ctx.moveTo(x, 26); ctx.lineTo(x, SURF - 12); ctx.stroke();
    }
    // 수면 (물결 위쪽은 공기 색으로 덮는다)
    ctx.fillStyle = '#cfe9f7'; ctx.beginPath(); ctx.moveTo(0, SURF - 10);
    for (let x = 0; x <= D.PANEL_W; x += 4) ctx.lineTo(x, SURF + wave(x, s.f).y);
    ctx.lineTo(D.PANEL_W, SURF - 10); ctx.fill();
    ctx.strokeStyle = '#e8f7ff'; ctx.lineWidth = 2; ctx.beginPath();
    for (let x = 0; x <= D.PANEL_W; x += 4) (x ? ctx.lineTo : ctx.moveTo).call(ctx, x, SURF + wave(x, s.f).y);
    ctx.stroke(); ctx.lineWidth = 1;
    // 물속 광선 몇 개 (계산한 1600개 중 100개마다 하나)
    ctx.strokeStyle = '#ffd34d';
    for (let i = 50; i < s.r.hits.length; i += 100) {
      const h = s.r.hits[i];
      ctx.beginPath(); ctx.moveTo(h.x, SURF + h.y); ctx.lineTo(h.fx, FLOOR); ctx.stroke();
    }
    // 바닥: 칸마다 도착한 광선 수 (평균 = 1)
    const mean = RAYS / BINS, bw = D.PANEL_W / BINS;
    s.r.bins.forEach((c, i) => {
      ctx.fillStyle = mix([30, 60, 100], LIT, step(c / mean / 3, 6));
      ctx.fillRect(i * bw, FLOOR, bw + 0.5, 16);
    });
    ctx.fillStyle = '#20324a'; ctx.fillRect(0, FLOOR + 16, D.PANEL_W, D.PANEL_H - FLOOR - 16);
    const strong = s.r.peak > 1.5;
    D.text(ctx, `바닥 최대 밝기 = 평균의 ${s.r.peak.toFixed(1)}배`, 6, 169, { size: 10, color: D.C.white, bg: strong ? D.C.on : D.C.off });
    tag(ctx, '2D 단면 · 광선 1600개 (시뮬레이션)', 34);
  },
};

function measure(s, params) {
  s.r = causticFloor((x) => wave(x, s.f), { x0: 0, x1: D.PANEL_W, rays: RAYS, bins: BINS, floorDepth: FLOOR - SURF, eta: params.eta });
  return s;
}
