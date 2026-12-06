import * as D from '../src/engine/draw.js';
import { tag, step, css } from '../src/engine/light-c-ui.js';
import { meterEV, exposeLux } from '../src/core/light-c.js';

// 각 영역이 받는 빛(조도). ON은 자연의 대략적인 자릿수(예시), OFF는 엔진에서 흔히 고르는 임의 값
const LUX = {
  phys: { sky: 30000, ground: 100000, house: 100000, room: 300, corner: 80 },
  art: { sky: 2.5, ground: 3, house: 3, room: 2, corner: 1.5 },
};
const ALBEDO = { sky: [0.55, 0.75, 1], ground: [0.35, 0.6, 0.25], house: [0.6, 0.55, 0.5], room: [0.75, 0.65, 0.5], corner: [0.55, 0.45, 0.35] };
// 노출계 상자: 바깥 땅 → 실내 벽 → 바깥
const BOX = { out: { x: 30, y: 112, w: 80, h: 28 }, in: { x: 200, y: 84, w: 80, h: 40 } };
const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));
const where = (f) => (f < 40 ? 0 : f < 90 ? ease((f - 40) / 50) : f < 170 ? 1 : f < 220 ? 1 - ease((f - 170) / 50) : 0);
const toSrgb = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

export default {
  id: 'light-sun-sky',
  keys: [],
  frames: 240,
  variants: [
    { label: 'OFF', sub: '임의 값: 해 3, 실내 등 2', params: { lux: 'art' } },
    { label: 'ON', sub: '물리 기반: 해 약 10만 lx, 실내 약 300 lx', params: { lux: 'phys' } },
  ],
  init: ({ params }) => sense({ f: 0 }, params),
  update(s, inp, { frame, params }) { s.f = frame; sense(s, params); },
  trace: (s) => ({ ev: +s.ev.toFixed(1), ground: +s.v.ground.toFixed(2), room: +s.v.room.toFixed(2) }),
  draw(ctx, s, { params }) {
    const col = (k) => css(ALBEDO[k].map((a) => Math.round(step(toSrgb(Math.min(1, a * s.v[k])), 16) * 255)));
    ctx.fillStyle = '#1b1f27'; ctx.fillRect(0, 0, D.PANEL_W, D.PANEL_H);
    // 바깥: 하늘, 해, 땅
    ctx.fillStyle = col('sky'); ctx.fillRect(0, 20, 150, 120);
    ctx.fillStyle = col('ground'); ctx.fillRect(0, 140, 150, 40);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(30, 44, 10, 0, 7); ctx.fill();
    // 집: 외벽(햇빛), 지붕, 실내(등 하나)
    ctx.fillStyle = col('house'); ctx.fillRect(150, 34, 170, 14); ctx.fillRect(150, 48, 10, 132);
    ctx.fillStyle = col('room'); ctx.fillRect(160, 48, 160, 92);
    ctx.fillStyle = col('corner'); ctx.fillRect(160, 140, 160, 40);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(232, 48, 16, 5);
    // 노출계 상자
    const b = s.box;
    ctx.setLineDash([4, 3]); ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2;
    ctx.strokeRect(b.x, b.y, b.w, b.h); ctx.setLineDash([]); ctx.lineWidth = 1;
    D.text(ctx, `자동 노출 EV ${s.ev.toFixed(1)}`, b.x + b.w / 2, b.y - 9, { size: 9, color: D.C.ink, bg: D.C.accent, align: 'center' });
    const L = LUX[params.lux];
    const fmt = (n) => n.toLocaleString('en-US');
    D.text(ctx, `바깥 ${fmt(L.ground)}`, 8, 160, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.8)' });
    D.text(ctx, `실내 ${fmt(L.room)}`, 168, 160, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.8)' });
    const ratio = L.ground / L.room;
    D.text(ctx, `바깥:실내 = ${ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)} : 1`, D.PANEL_W - 6, 30, { size: 10, color: D.C.white, bg: ratio > 20 ? D.C.on : D.C.off, align: 'right' });
    tag(ctx, params.lux === 'phys' ? '개념 그림 · lx 값은 대략의 예시' : '개념 그림 · 단위 없는 임의 값', 174);
  },
};

function sense(s, params) {
  const L = LUX[params.lux];
  const t = where(s.f);
  // 노출계는 상자가 가리키는 곳의 조도로 EV를 고른다 (이동 중에는 로그로 이어 붙임)
  s.ev = meterEV(L.ground) * (1 - t) + meterEV(L.room) * t;
  const lerp = (k) => BOX.out[k] + (BOX.in[k] - BOX.out[k]) * t;
  s.box = { x: lerp('x'), y: lerp('y'), w: lerp('w'), h: lerp('h') };
  // 화면 값 = 반사율 × (노출한 조도 ÷ 0.18): 노출계로 잰 곳은 반사율 그대로, 1을 넘으면 하얗게 날아감
  s.v = Object.fromEntries(Object.keys(L).map((k) => [k, exposeLux(L[k], s.ev) / 0.18]));
  return s;
}
