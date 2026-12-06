import { bevelShade, edgeWearMask } from '../src/core/geo.js';
import * as D from '../src/engine/draw.js';
import { card, tag, blitRGB, arrow } from '../src/engine/geo-ui.js';

const BOX = { x: 26, y: 40, s: 100 };
const BEV = 7; // 모따기 폭(px)
const PAINT = [0.2, 0.55, 0.62], METAL = [0.86, 0.82, 0.74];
const R2 = Math.SQRT1_2;
const N = { front: [0, 0, 1], top: [0, -R2, R2], bottom: [0, R2, R2], left: [-R2, 0, R2], right: [R2, 0, R2] };
const lightAt = (f) => { const a = (-160 + 140 * (0.5 - 0.5 * Math.cos(f * 0.026))) * Math.PI / 180; return [Math.cos(a), Math.sin(a), 0.9]; };

function face(x, y, bevel) {
  const s = BOX.s, d = Math.min(x, y, s - 1 - x, s - 1 - y);
  if (!bevel || d >= BEV) return 'front';
  if (d === y) return 'top';
  if (d === s - 1 - y) return 'bottom';
  if (d === x) return 'left';
  return 'right';
}

export default {
  id: 'geo-bevel',
  frames: 240,
  variants: [
    { label: '개념', color: D.C.off, sub: '날카로운 모서리 · 새것 같은 칠', params: { bevel: false } },
    { label: '개념', color: D.C.on, sub: `모따기 ${BEV}px + 엣지 마모`, params: { bevel: true } },
  ],
  init: () => ({ wear: edgeWearMask(BOX.s, BOX.s, { width: 8, seed: 7 }) }),
  update() {},
  draw(ctx, s, { frame, params }) {
    ctx.fillStyle = '#2b303b'; ctx.fillRect(0, 0, 320, 180);
    const l = lightAt(frame);
    const shade = Object.fromEntries(Object.entries(N).map(([k, n]) => [k, bevelShade(n, l)]));
    const S = BOX.s, buf = new Float32Array(S * S * 3);
    let worn = 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const f = face(x, y, params.bevel);
      const w = params.bevel && s.wear[y * S + x];
      if (w) worn++;
      const base = w ? METAL : PAINT;
      const brace = Math.abs(x - y) < 4 || Math.abs(x + y - S) < 4 ? 0.82 : 1; // X자 보강대
      const k = (0.25 + 0.75 * shade[f]) * (f === 'front' ? brace : 1);
      buf.set(base.map((v) => Math.min(1, v * k)), (y * S + x) * 3);
    }
    blitRGB(ctx, buf, S, S, BOX.x, BOX.y, 1);
    // 빛 방향(해)
    const cx = BOX.x + S / 2, cy = BOX.y + S / 2, len = Math.hypot(l[0], l[1]);
    const sx = cx + (l[0] / len) * 66, sy = cy + (l[1] / len) * 60;
    ctx.fillStyle = D.C.accent; ctx.beginPath(); ctx.arc(sx, sy, 7, 0, Math.PI * 2); ctx.fill();
    arrow(ctx, sx - (l[0] / len) * 10, sy - (l[1] / len) * 10, sx - (l[0] / len) * 26, sy - (l[1] / len) * 26, D.C.accent, 2);
    // 오른쪽: 모서리 단면
    const RX = 196, RY = 46;
    D.text(ctx, '모서리 단면', RX, 32, { size: 9, color: '#c9cfdb' });
    ctx.fillStyle = '#5b6474';
    ctx.beginPath(); ctx.moveTo(RX, RY + 50); ctx.lineTo(RX, RY);
    if (params.bevel) { ctx.lineTo(RX + 40, RY); ctx.lineTo(RX + 56, RY + 16); } else ctx.lineTo(RX + 56, RY);
    ctx.lineTo(RX + 56, RY + 50); ctx.closePath(); ctx.fill();
    if (params.bevel) {
      ctx.strokeStyle = `rgb(${METAL.map((v) => Math.round(255 * v * (0.25 + 0.75 * shade.right))).join(',')})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(RX + 40, RY); ctx.lineTo(RX + 56, RY + 16); ctx.stroke(); ctx.lineWidth = 1;
      arrow(ctx, RX + 48, RY + 8, RX + 62, RY - 6, '#c9cfdb', 1.5);
    } else {
      D.text(ctx, '모서리 폭 0', RX + 62, RY + 2, { size: 8, color: '#c9cfdb' });
    }
    const best = Math.max(shade.top, shade.right, shade.left, shade.bottom);
    if (params.bevel) {
      card(ctx, `빛 받은 모따기 ${best.toFixed(2)} · 정면 ${shade.front.toFixed(2)}`, RX - 12, 120, best > shade.front + 0.1);
      card(ctx, `벗겨진 칠 ${Math.round((worn / (S * S)) * 100)}% (가장자리만)`, RX - 12, 138, true);
    } else {
      card(ctx, `정면 ${shade.front.toFixed(2)} · 밝은 모서리 없음`, RX - 12, 120, false);
      card(ctx, '벗겨진 칠 0% (공장 새것)', RX - 12, 138, false);
    }
    tag(ctx, '개념 · 숫자 = 면 밝기(법선·빛)', 320, 172);
  },
};
