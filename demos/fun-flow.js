import * as D from '../src/engine/draw.js';
import { flowZone, FLOW_BAND } from '../src/core/fun-a.js';
import { card } from '../src/engine/fun-a-ui.js';

// 실력(가로)·난이도(세로) 0~10 그래프
const X0 = 40, Y0 = 162, W = 190, H = 122;
const px = (v) => X0 + (v / 10) * W;
const py = (v) => Y0 - (v / 10) * H;
const skillAt = (f) => 1 + 7.5 * (1 - Math.exp(-f / 110));
const ZONE_COLOR = { 몰입: D.C.on, 불안: D.C.off, 지루함: D.C.info };

export default {
  id: 'fun-flow',
  keys: [],
  frames: 290,
  variants: [
    { label: '개념', color: D.C.off, sub: '난이도 4로 고정', params: { adapt: false } },
    { label: '개념', color: D.C.on, sub: '난이도가 실력을 따라 오름', params: { adapt: true } },
  ],
  init: () => ({ skill: skillAt(0), ch: 4, zone: '불안', hist: [], flow: 0 }),
  update(s, inp, { frame, params }) {
    s.skill = skillAt(frame);
    s.ch = params.adapt ? s.skill + 0.6 : 4;
    s.zone = flowZone(s.skill, s.ch);
    if (frame % 4 === 0) s.hist.push({ x: s.skill, y: s.ch });
    if (s.zone === '몰입') s.flow++;
    s.n = frame + 1;
  },
  trace: (s) => ({ skill: +s.skill.toFixed(1), zone: s.zone }),
  draw(ctx, s, { params }) {
    D.background(ctx, { hills: false, pit: false });
    card(ctx, 6, 26, 308, 150);
    // 구역 칠하기: 위는 불안, 띠는 몰입, 아래는 지루함
    ctx.save(); ctx.beginPath(); ctx.rect(X0, py(10), W, H); ctx.clip();
    const band = (off, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(px(0), py(off)); ctx.lineTo(px(10), py(10 + off)); ctx.lineTo(px(10), py(-20)); ctx.lineTo(px(0), py(-20)); ctx.fill(); };
    ctx.fillStyle = '#f8d7d8'; ctx.fillRect(X0, py(10), W, H);
    band(FLOW_BAND, '#cbead8');
    band(-FLOW_BAND, '#d6def7');
    ctx.restore();
    D.text(ctx, '불안', px(1.6), py(8.4), { size: 10, color: D.C.off });
    D.text(ctx, '몰입', px(3.8), py(2.4), { size: 10, color: D.C.on, align: 'center' });
    D.text(ctx, '지루함', px(8.2), py(1.2), { size: 10, color: D.C.info, align: 'center' });
    ctx.fillStyle = D.C.ink; ctx.fillRect(X0, Y0, W, 1); ctx.fillRect(X0, py(10), 1, H);
    D.text(ctx, '실력 →', X0 + W, Y0 + 7, { size: 8, align: 'right' });
    D.text(ctx, '난이도', X0 - 4, py(10) + 4, { size: 8, align: 'right' });
    // 지나온 길과 지금 위치
    ctx.fillStyle = 'rgba(27,31,39,0.45)';
    for (const h of s.hist) { ctx.beginPath(); ctx.arc(px(h.x), py(h.y), 1.6, 0, 7); ctx.fill(); }
    ctx.fillStyle = ZONE_COLOR[s.zone]; ctx.strokeStyle = D.C.white; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px(s.skill), py(s.ch), 6, 0, 7); ctx.fill(); ctx.stroke(); ctx.lineWidth = 1;
    // 오른쪽 숫자
    const rx = 240;
    D.text(ctx, '지금', rx, 40, { size: 9, color: '#6b7280' });
    D.text(ctx, s.zone, rx, 58, { size: 14, color: D.C.white, bg: ZONE_COLOR[s.zone], weight: 900 });
    D.text(ctx, `실력 ${s.skill.toFixed(1)}`, rx, 82, { size: 9 });
    D.text(ctx, `난이도 ${s.ch.toFixed(1)}`, rx, 96, { size: 9 });
    D.text(ctx, '몰입에 머문 시간', rx, 120, { size: 8, color: '#6b7280' });
    D.text(ctx, `${Math.round((100 * s.flow) / (s.n || 1))}%`, rx, 138, { size: 14, color: params.adapt ? D.C.on : D.C.off, weight: 900 });
    D.text(ctx, '가상의 플레이어', rx, 162, { size: 8, color: '#6b7280' });
  },
};
