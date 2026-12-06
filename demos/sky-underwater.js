import * as D from '../src/engine/draw.js';
import { rgb } from '../src/engine/sky-ui.js';
import { underwater, transmittance } from '../src/core/sky.js';

// 옆에서 본 바닷속. 수면 y=26, 1m = 7px (20m까지).
const SURF = 26;
const PX_PER_M = 7;
const SIGMA = [0.25, 0.06, 0.025]; // 1m당 흡수: 빨강 > 초록 > 파랑
const VIEW = 1; // 물체에서 눈까지 1m 더 지나온다
const SUN = [150, 200, 230];
const DEEP = [6, 24, 44];
const CARD = [[225, 50, 50], [240, 200, 40], [60, 180, 80], [60, 100, 230]];
const FISH_DEPTHS = [3, 7, 11, 15, 19];
const FISH = [230, 70, 50];

const yOf = (d) => SURF + d * PX_PER_M;
const bgAt = (d, on) => (on ? underwater(SUN, d, SIGMA, DEEP) : [120, 190, 230]);
const seen = (c, d, on) => (on ? underwater(c, d + VIEW, SIGMA, bgAt(d, true)) : c);
const depthAt = (f) => { const k = Math.min(1, f / 220); return 1 + 18 * (k * k * (3 - 2 * k)); };

function fish(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, 11, 6, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + 9, y); ctx.lineTo(x + 18, y - 6); ctx.lineTo(x + 18, y + 6); ctx.fill();
  ctx.fillStyle = '#111'; ctx.fillRect(x - 6, y - 2, 2, 2);
}

export default {
  id: 'sky-underwater',
  keys: [],
  frames: 240,
  variants: [
    { label: 'OFF', sub: '흡수 없음: 깊어도 색 그대로', params: { on: false } },
    { label: 'ON', sub: 'Beer-Lambert: 빨강이 먼저 사라짐', params: { on: true } },
  ],
  init: () => ({ d: depthAt(0) }),
  update(s, inp, { frame }) { s.d = depthAt(frame); },
  draw(ctx, s, { params }) {
    const on = params.on;
    ctx.fillStyle = '#cdeeff'; ctx.fillRect(0, 0, 320, SURF);
    // 물 배경: 깊이 1m 띠마다 계산한 색
    for (let d = 0; d < 22; d++) {
      ctx.fillStyle = rgb(bgAt(d + 0.5, on));
      ctx.fillRect(0, yOf(d), 320, PX_PER_M + 1);
    }
    ctx.fillStyle = '#2f7fc4'; ctx.fillRect(0, SURF - 1, 320, 2);
    // 깊이 눈금
    for (let d = 0; d <= 20; d += 5) {
      const y = yOf(d);
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(0, y, 6, 1);
      D.text(ctx, `${d}m`, 9, y, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.6)', pad: 2 });
    }
    // 오른쪽: 깊이별 빨간 물고기 (고정)
    for (const d of FISH_DEPTHS) fish(ctx, 266, yOf(d), rgb(seen(FISH, d, on)));
    D.text(ctx, '빨간 물고기', 274, SURF + 6, { size: 8, color: D.C.ink, align: 'center' });
    // 가운데: 내려가는 색 카드 (빨강·노랑·초록·파랑)
    const y = yOf(s.d);
    ctx.fillStyle = rgb(seen([235, 235, 235], s.d, on)); ctx.fillRect(86, y - 10, 66, 20);
    CARD.forEach((c, i) => { ctx.fillStyle = rgb(seen(c, s.d, on)); ctx.fillRect(89 + i * 16, y - 7, 14, 14); });
    ctx.strokeStyle = '#555'; ctx.beginPath(); ctx.moveTo(119, SURF); ctx.lineTo(119, y - 10); ctx.stroke();
    // 카드 옆: 눈까지 남은 빛 (빨강/초록/파랑)
    const t = on ? transmittance(SIGMA, s.d + VIEW) : [1, 1, 1];
    const names = ['빨강', '초록', '파랑'];
    const cols = ['#ff5a5a', '#4cd97b', '#5b8cff'];
    D.text(ctx, `깊이 ${s.d.toFixed(0)}m`, 160, y - 16, { size: 9, color: D.C.white, bg: on ? D.C.on : D.C.off });
    for (let i = 0; i < 3; i++) {
      D.bar(ctx, 160, y - 6 + i * 8, 34, 5, t[i], cols[i]);
      D.text(ctx, `${names[i]} ${Math.round(t[i] * 100)}%`, 198, y - 3 + i * 8, { size: 8, color: D.C.white });
    }
  },
};
