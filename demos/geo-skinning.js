import { skinArm, armMetrics, blendShape } from '../src/core/geo.js';
import * as D from '../src/engine/draw.js';
import { tag, card } from '../src/engine/geo-ui.js';

const ARM = { L1: 70, L2: 70, T: 13, n: 15 };
const SH = { x: 46, y: 128 }; // 어깨 자리
const MAX = 135;
const FACE = { x: 266, y: 70, r: 24 };
// 입 모양 5점: 무표정(일자) / 웃음(양 끝이 올라감)
const NEUTRAL = [-12, -6, 0, 6, 12].map((x) => ({ x, y: 8 }));
const SMILE = [{ x: -13, y: 2 }, { x: -7, y: 9 }, { x: 0, y: 11 }, { x: 7, y: 9 }, { x: 13, y: 2 }];

export default {
  id: 'geo-skinning',
  keys: ['up', 'down'],
  frames: 264,
  variants: [
    { label: 'OFF', sub: '관절 무게 0/1 · 표정 통째 교체', params: { mode: 'rigid' } },
    { label: 'ON', sub: '부드러운 무게 · 표정 섞기', params: { mode: 'smooth' } },
  ],
  input: (f) => ({ up: f >= 20 && f < 110, down: f >= 165 && f < 255 }),
  init: () => ({ deg: 0 }),
  update(s, inp) {
    if (inp.up) s.deg = Math.min(MAX, s.deg + 1.5);
    if (inp.down) s.deg = Math.max(0, s.deg - 1.5);
  },
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#e9eef3'; ctx.fillRect(0, 0, 320, 180);
    const angle = (-s.deg * Math.PI) / 180;
    const mesh = skinArm({ ...ARM, angle, mode: params.mode, blend: 22 });
    const m = armMetrics(mesh, ARM);
    const P = (p) => ({ x: SH.x + p.x, y: SH.y + p.y });
    const rest = (ARM.L1 + ARM.L2) / (ARM.n - 1);
    // 몸통(어깨)
    ctx.fillStyle = '#3e63dd'; D.roundRect(ctx, SH.x - 40, SH.y - 30, 40, 70, 10); ctx.fill();
    // 팔 칸(사각형)마다 칠한다. 원래보다 1.5배 넘게 늘어난 칸은 빨강.
    for (let i = 0; i + 1 < ARM.n; i++) {
      const a = P(mesh.top[i]), b = P(mesh.top[i + 1]), c = P(mesh.bottom[i + 1]), d = P(mesh.bottom[i]);
      const st = Math.max(Math.hypot(b.x - a.x, b.y - a.y), Math.hypot(c.x - d.x, c.y - d.y)) / rest;
      ctx.fillStyle = st > 1.5 ? D.C.off : '#f0c09a';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#8a5a3b'; ctx.lineWidth = 1; ctx.stroke();
    }
    // 뼈
    const e = P(mesh.elbow), hand = P({ x: ARM.L1 + Math.cos(angle) * ARM.L2, y: Math.sin(angle) * ARM.L2 });
    ctx.strokeStyle = D.C.ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(SH.x, SH.y); ctx.lineTo(e.x, e.y); ctx.lineTo(hand.x, hand.y); ctx.stroke(); ctx.lineWidth = 1;
    for (const j of [SH, e]) { ctx.fillStyle = D.C.white; ctx.beginPath(); ctx.arc(j.x, j.y, 3, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = D.C.ink; ctx.stroke(); }
    // 얼굴(블렌드 셰이프)
    const w = s.deg / MAX;
    const mouth = params.mode === 'rigid' ? (w < 0.5 ? NEUTRAL : SMILE) : blendShape(NEUTRAL, SMILE, w);
    ctx.fillStyle = '#f6d2ae'; ctx.beginPath(); ctx.arc(FACE.x, FACE.y, FACE.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = D.C.ink;
    for (const dx of [-8, 8]) { ctx.beginPath(); ctx.arc(FACE.x + dx, FACE.y - 6, 2.4, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = '#b5543c'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); mouth.forEach((p, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, FACE.x + p.x, FACE.y + p.y)); ctx.stroke(); ctx.lineWidth = 1;
    D.text(ctx, `웃음 무게 ${w.toFixed(2)}`, FACE.x, FACE.y + 36, { size: 9, align: 'center', color: D.C.white, bg: 'rgba(27,31,39,0.78)' });
    D.text(ctx, params.mode === 'rigid' ? '0.5에서 툭 교체' : '두 모양을 섞음', FACE.x, FACE.y + 51, { size: 9, align: 'center', color: D.C.white, bg: params.mode === 'rigid' ? D.C.off : D.C.on });
    // 숫자
    card(ctx, `팔꿈치 ${Math.round(s.deg)}°`, 8, 30);
    card(ctx, `겉면 최대 늘어남 x${m.stretch.toFixed(2)}`, 8, 46, m.stretch < 1.5);
    card(ctx, `가장 얇은 곳 ${Math.round(m.thickness * 100)}%`, 8, 62, m.thickness > 0.75);
    tag(ctx, '2D 시뮬레이션 · 선형 블렌드 스키닝', 320, 172);
  },
};
