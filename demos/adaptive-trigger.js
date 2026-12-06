import * as D from '../src/engine/draw.js';

// 트리거 깊이(0~1)에 따른 저항(0~1)
const curves = {
  flat: () => 0.15,
  bow: (d) => 0.1 + 0.85 * d * d,
  gun: (d) => (d < 0.55 ? 0.12 : d < 0.62 ? 0.95 : 0.2),
};
const press = (f) => { const t = (f % 120) / 120; return t < 0.6 ? t / 0.6 : Math.max(0, 1 - (t - 0.6) / 0.15); };
export default {
  id: 'adaptive-trigger',
  keys: [],
  frames: 240,
  variants: [
    { label: 'OFF', sub: '어떤 무기든 같은 가벼운 트리거', params: { curve: (f) => 'flat' } },
    { label: 'ON', sub: '활은 점점 무겁게, 총은 끝에서 딱 걸림', params: { curve: (f) => (f < 120 ? 'bow' : 'gun') } },
  ],
  init: () => ({ f: 0 }),
  update(s, inp, { frame }) { s.f = frame; },
  draw(ctx, s, { params }) {
    D.background(ctx, { hills: false, pit: false });
    const name = params.curve(s.f);
    const weapon = s.f < 120 ? '활 시위 당기기' : '총 쏘기';
    const cf = curves[name];
    let d = press(s.f);
    if (name === 'gun' && d > 0.55 && d < 0.62) d = 0.56; // 저항 벽에서 잠깐 멈춤
    const force = cf(d);
    D.text(ctx, weapon, 160, 32, { size: 11, color: D.C.white, bg: D.C.ink, align: 'center' });
    // 트리거 그림
    ctx.save(); ctx.translate(70, 100);
    ctx.fillStyle = '#2c3340'; D.roundRect(ctx, -30, -40, 60, 30, 10); ctx.fill();
    ctx.rotate(d * 0.6);
    ctx.fillStyle = `rgb(${Math.round(90 + force * 165)},${Math.round(110 - force * 50)},${Math.round(130 - force * 80)})`;
    D.roundRect(ctx, -10, -12, 20, 44, 8); ctx.fill();
    ctx.restore();
    D.text(ctx, `저항 ${(force * 100).toFixed(0)}%`, 70, 150, { size: 10, color: D.C.white, bg: D.C.off, align: 'center' });
    // 저항 곡선
    const gx = 150, gy = 50, gw = 150, gh = 90;
    ctx.fillStyle = 'rgba(255,255,255,0.88)'; D.roundRect(ctx, gx - 8, gy - 6, gw + 16, gh + 28, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(27,31,39,0.3)'; ctx.strokeRect(gx, gy, gw, gh);
    ctx.strokeStyle = D.C.info; ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i <= 60; i++) { const t = i / 60; const x = gx + t * gw, y = gy + gh - cf(t) * gh; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke(); ctx.lineWidth = 1;
    ctx.fillStyle = D.C.off; ctx.beginPath(); ctx.arc(gx + d * gw, gy + gh - force * gh, 4, 0, 7); ctx.fill();
    D.text(ctx, '누른 깊이 →', gx + gw, gy + gh + 10, { size: 8, align: 'right' });
    D.text(ctx, '↑ 저항', gx, gy + gh + 10, { size: 8 });
    D.text(ctx, '시각화: 실제 촉감은 GIF로 전달되지 않음', 312, 168, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'right' });
  },
};
