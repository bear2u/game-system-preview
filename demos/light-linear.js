import * as D from '../src/engine/draw.js';
import { mixSrgb, mixLinear } from '../src/core/light-a.js';

const X0 = 20, X1 = 300;
const BARS = [
  { name: '빨강→초록', a: [255, 0, 0], b: [0, 255, 0], y: 44 },
  { name: '파랑→노랑', a: [0, 0, 255], b: [255, 255, 0], y: 106 },
];
const BAR_H = 34;
// 탐침이 서는 자리(섞는 비율 t)와 머무는 프레임. 가운데(0.5)에서 오래 멈춘다.
const STOPS = [[0, 14], [0.125, 12], [0.25, 12], [0.375, 12], [0.5, 56], [0.625, 12], [0.75, 12], [0.875, 12], [1, 30]];
function tAt(f) {
  let acc = 0;
  for (const [t, d] of STOPS) { acc += d; if (f < acc) return t; }
  return 1;
}
const mixFor = (params) => (params.linear ? mixLinear : mixSrgb);
const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
const luma = (c) => Math.round(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]);

export default {
  id: 'light-linear',
  keys: [],
  frames: STOPS.reduce((a, s) => a + s[1], 0),
  variants: [
    { label: 'OFF', sub: 'sRGB 숫자를 그대로 섞음', params: { linear: false } },
    { label: 'ON', sub: '선형으로 바꿔 섞고 화면에서만 sRGB', params: { linear: true } },
  ],
  init: ({ params }) => ({ t: 0, vals: BARS.map((b) => mixFor(params)(b.a, b.b, 0)) }),
  update(s, inp, { frame, params }) {
    s.t = tAt(frame);
    s.vals = BARS.map((b) => mixFor(params)(b.a, b.b, s.t));
  },
  trace: (s) => ({ t: s.t, vals: s.vals.map((v) => v.join(',')) }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#2b2f38'; ctx.fillRect(0, 0, 320, 180);
    const mix = mixFor(params);
    for (const b of BARS) {
      for (let x = X0; x < X1; x++) {
        ctx.fillStyle = rgb(mix(b.a, b.b, (x - X0) / (X1 - X0 - 1)));
        ctx.fillRect(x, b.y, 1, BAR_H);
      }
      D.text(ctx, b.name, X0, b.y - 9, { size: 9, color: '#c9cfdb' });
      // 가운데 표시
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect((X0 + X1) / 2, b.y + BAR_H, 1, 4);
    }
    // 탐침 세로선과 그 자리 픽셀 값
    const px = Math.round(X0 + s.t * (X1 - X0 - 1));
    BARS.forEach((b, k) => {
      ctx.strokeStyle = D.C.white; ctx.lineWidth = 2;
      ctx.strokeRect(px - 3, b.y - 2, 6, BAR_H + 4);
      ctx.strokeStyle = D.C.ink; ctx.lineWidth = 1;
      ctx.strokeRect(px - 4.5, b.y - 3.5, 9, BAR_H + 7);
      const v = s.vals[k];
      const mid = s.t === 0.5;
      const lx = Math.max(X0 + 60, Math.min(X1 - 60, px));
      D.text(ctx, `${Math.round(s.t * 100)}% · R${v[0]} G${v[1]} B${v[2]} · 밝기 ${luma(v)}`, lx, b.y + BAR_H + 12, { size: 9, align: 'center', color: D.C.white, bg: mid ? (params.linear ? D.C.on : D.C.off) : 'rgba(0,0,0,0.6)' });
    });
    if (s.t === 0.5) {
      const msg = params.linear ? '중간도 양 끝 색만큼 밝게 이어진다' : '중간이 거뭇하게 꺼진다';
      D.text(ctx, msg, 160, 172, { size: 10, align: 'center', color: D.C.white, bg: params.linear ? D.C.on : D.C.off });
    }
  },
};
