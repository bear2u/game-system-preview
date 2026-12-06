import { createStrand, stepCloth } from '../src/core/geo.js';
import * as D from '../src/engine/draw.js';
import { tag, card, arrow } from '../src/engine/geo-ui.js';

const R = 22; // 머리 반지름
const N = 11; // 가닥 수
const SEG = 8, LEN = 6;
const gust = (f) => Math.max(0, Math.sin(f * 0.04 - 1.2)) * 0.22;
// 뿌리 각도: 이마 위(-100°)에서 뒤통수(+10°, 화면 왼쪽)까지. 0°=오른쪽, 각도는 화면 기준.
const rootAngle = (k) => (-80 - (k / (N - 1)) * 110) * (Math.PI / 180);
const roots = (h) => Array.from({ length: N }, (_, k) => {
  const a = rootAngle(k);
  // 뿌리 방향: 바깥쪽 조금 + 뒤(왼쪽)·아래로 흘러내리게
  return { x: h.x + Math.cos(a) * R, y: h.y + Math.sin(a) * R, dx: Math.cos(a) * 0.5 - 0.8, dy: Math.sin(a) * 0.5 + 0.2 };
});
const pinsOf = (r) => [{ i: 0, x: r.x, y: r.y }, { i: 1, x: r.x + r.dx * LEN, y: r.y + r.dy * LEN }];

export default {
  id: 'geo-hair',
  keys: ['left', 'right'],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '머리카락 덩어리 1개(고정 모양)', params: { strands: false } },
    { label: 'ON', sub: `가닥 ${N}개 x 마디 ${SEG}개 사슬`, params: { strands: true } },
  ],
  input: (f) => ({ right: f >= 25 && f < 65, left: f >= 120 && f < 160 }),
  init() {
    const head = { x: 140, y: 92, vx: 0 };
    const strands = roots(head).map((r) => createStrand({ x: r.x, y: r.y, dx: r.dx, dy: r.dy, segments: SEG, len: LEN, bend: 0.015 }));
    const s = { head, strands, wind: 0, tipShift: 0, rest: null };
    for (let k = 0; k < 150; k++) s.strands.forEach((st, i) => stepCloth(st, { pins: pinsOf(roots(head)[i]), gravity: 0.3 }));
    s.rest = s.strands.map((st) => ({ x: st.pts.at(-1).x - head.x, y: st.pts.at(-1).y - head.y }));
    return s;
  },
  update(s, inp, { frame }) {
    const h = s.head;
    const target = (inp.right ? 1.5 : 0) - (inp.left ? 1.5 : 0);
    h.vx += (target - h.vx) * 0.2;
    h.x += h.vx;
    s.wind = gust(frame);
    const rs = roots(h);
    s.strands.forEach((st, i) => stepCloth(st, { pins: pinsOf(rs[i]), gravity: 0.3, wind: { x: s.wind - h.vx * 0.1, y: 0 } }));
    s.tipShift = s.strands.reduce((a, st, i) => a + Math.hypot(st.pts.at(-1).x - h.x - s.rest[i].x, st.pts.at(-1).y - h.y - s.rest[i].y), 0) / N;
  },
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#dde9f2'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#b7c4cf'; ctx.fillRect(0, 160, 320, 20);
    const h = s.head;
    arrow(ctx, 230, 34, 230 + s.wind * 300 + 2, 34, 'rgba(27,31,39,0.75)', 3);
    D.text(ctx, `바람 ${s.wind.toFixed(2)}`, 226, 34, { size: 9, align: 'right' });
    // 몸통과 목
    ctx.fillStyle = '#3e63dd';
    D.roundRect(ctx, h.x - 26, h.y + 30, 52, 50, 12); ctx.fill();
    ctx.fillStyle = '#f2c9a0'; ctx.fillRect(h.x - 6, h.y + 16, 12, 18);
    // 얼굴
    ctx.fillStyle = '#f6d2ae'; ctx.beginPath(); ctx.arc(h.x, h.y, R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = D.C.ink; ctx.beginPath(); ctx.arc(h.x + 11, h.y - 2, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b5543c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(h.x + 12, h.y + 8, 4, 0.2, 1.6); ctx.stroke(); ctx.lineWidth = 1;
    if (!params.strands) {
      // 덩어리: 머리 위를 덮는 고정 모양
      ctx.fillStyle = '#6b3d1f';
      ctx.beginPath();
      ctx.arc(h.x, h.y, R + 4, Math.PI * 0.95, Math.PI * 1.95);
      ctx.lineTo(h.x + R * 0.6, h.y - R * 0.55);
      ctx.quadraticCurveTo(h.x - 4, h.y - 6, h.x - R - 6, h.y + 26);
      ctx.lineTo(h.x - R - 10, h.y + 8);
      ctx.closePath(); ctx.fill();
    } else {
      s.strands.forEach((st, i) => {
        ctx.strokeStyle = '#6b3d1f'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(st.pts[0].x, st.pts[0].y);
        for (const p of st.pts) ctx.lineTo(p.x, p.y);
        ctx.stroke();
      });
      ctx.lineWidth = 1;
    }
    const shift = params.strands ? s.tipShift : 0;
    card(ctx, `가닥 끝이 움직인 거리 평균 ${shift.toFixed(0)}px`, 8, 150, params.strands);
    card(ctx, params.strands ? `점 ${N * (SEG + 1)}개를 매 프레임 계산` : '머리와 함께 통째로 움직임', 8, 166, params.strands);
    tag(ctx, '2D 가닥 시뮬레이션', 320, 172);
  },
};
