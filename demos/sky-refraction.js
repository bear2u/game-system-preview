import * as D from '../src/engine/draw.js';
import { apparentPoint, refractAngle } from '../src/core/sky.js';

// 옆에서 본 연못: 수면 y=92. 비스듬히 꽂힌 막대를 왼쪽 위 눈이 본다.
const Y0 = 92;
const TOP = { x: 150, y: 40 };
const TIP = { x: 222, y: 166 };
const N = 1.33;
const DEG = 180 / Math.PI;

const along = (t) => ({ x: TOP.x + (TIP.x - TOP.x) * t, y: TOP.y + (TIP.y - TOP.y) * t });
const tSurf = (Y0 - TOP.y) / (TIP.y - TOP.y);

function eyeAt(frame) {
  const k = (1 - Math.cos((frame / 240) * Math.PI * 2)) / 2; // 0 → 1 → 0
  return { x: Math.round(40 + k * 70), y: 44 };
}

function drawEye(ctx, e) {
  ctx.fillStyle = D.C.white; ctx.strokeStyle = D.C.ink; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(e.x, e.y, 10, 6, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = D.C.ink; ctx.beginPath(); ctx.arc(e.x + 3, e.y, 3, 0, 7); ctx.fill();
  ctx.lineWidth = 1;
}

export default {
  id: 'sky-refraction',
  keys: [],
  frames: 240,
  variants: [
    { label: 'OFF', sub: '굴절 없음: 물속도 곧게 보임', params: { n: 1 } },
    { label: 'ON', sub: '스넬 법칙 n=1.33: 막대가 꺾여 보임', params: { n: N } },
  ],
  init: () => ({ eye: eyeAt(0) }),
  update(s, inp, { frame }) { s.eye = eyeAt(frame); },
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#cdeeff'; ctx.fillRect(0, 0, 320, Y0);
    ctx.fillStyle = '#9fd0ee'; ctx.fillRect(0, Y0, 320, 78);
    ctx.fillStyle = '#d9c08a'; ctx.fillRect(0, 170, 320, 10);
    const e = s.eye;
    const on = params.n > 1;
    // 막대: 물 위 부분
    const sp = along(tSurf);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#7a4a24'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(TOP.x, TOP.y); ctx.lineTo(sp.x, sp.y); ctx.stroke();
    // 물속 부분: OFF는 실제 위치 그대로, ON은 겉보기 위치(점마다 스넬 법칙)
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const p = along(tSurf + ((1 - tSurf) * i) / 16);
      pts.push(on ? apparentPoint(e, p, Y0, params.n) : p);
    }
    if (on) {
      ctx.strokeStyle = 'rgba(122,74,36,0.7)'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(sp.x, sp.y); ctx.lineTo(TIP.x, TIP.y); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.strokeStyle = '#6a3f22'; ctx.lineWidth = 6;
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
    ctx.lineCap = 'butt';
    // 물 (막대가 비치도록 옅게)
    ctx.fillStyle = 'rgba(62,140,210,0.25)'; ctx.fillRect(0, Y0, 320, 78);
    ctx.fillStyle = '#2f7fc4'; ctx.fillRect(0, Y0 - 1, 320, 2);
    // 눈 → 막대 끝 광선
    const tip = pts[pts.length - 1];
    if (on) {
      const a = apparentPoint(e, TIP, Y0, params.n);
      ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(a.sx, Y0); ctx.lineTo(TIP.x, TIP.y); ctx.stroke();
      ctx.setLineDash([3, 3]); ctx.strokeStyle = D.C.on;
      ctx.beginPath(); ctx.moveTo(a.sx, Y0); ctx.lineTo(tip.x, tip.y); ctx.stroke(); ctx.setLineDash([]);
      const t1 = Math.atan2(a.sx - e.x, Y0 - e.y);
      const t2 = refractAngle(t1, 1, params.n);
      D.text(ctx, `입사 ${Math.round(t1 * DEG)}° → 굴절 ${Math.round(t2 * DEG)}°`, 8, 146, { size: 10, color: D.C.white, bg: D.C.on });
      D.text(ctx, `실제 깊이 ${TIP.y - Y0}px → 보이는 깊이 ${Math.round(tip.y - Y0)}px`, 8, 162, { size: 10, color: D.C.white, bg: D.C.on });
      D.text(ctx, '실제 위치', TIP.x + 4, TIP.y - 6, { size: 9, color: D.C.ink, align: 'right' });
    } else {
      ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(TIP.x, TIP.y); ctx.stroke();
      D.text(ctx, '빛이 꺾이지 않음 → 막대가 곧게 보임', 8, 154, { size: 10, color: D.C.white, bg: D.C.off });
    }
    ctx.lineWidth = 1;
    drawEye(ctx, e);
    D.text(ctx, '수면', 300, Y0 - 8, { size: 9, align: 'right', color: '#1d4f80' });
  },
};
