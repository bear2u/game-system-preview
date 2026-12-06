import * as D from '../src/engine/draw.js';
import { rgb } from '../src/engine/sky-ui.js';
import { updateWetness, sandColor } from '../src/core/sky.js';

// 바닷가 옆모습: 왼쪽이 바다, 모래 경사면이 오른쪽으로 오른다. 모래는 4px 칸 80개.
const sandY = (x) => 168 - x * 0.3;
const XS = Array.from({ length: 80 }, (_, i) => i * 4 + 2);
const DRY = [226, 200, 150];
const DRY_RATE = 0.006; // 프레임마다 0.6%씩 마른다
const PROBE = 4 * 45 + 2; // 지켜볼 모래 한 칸 (x=182)

// 밀려오는 파도: 90프레임 주기, 세 번째 파도가 가장 크다.
function waterLevel(f) {
  const ph = (f % 90) / 90;
  const amp = [0.55, 0.75, 1, 0.6][Math.floor(f / 90) % 4];
  const push = Math.max(0, Math.sin(ph * Math.PI * 2 - 0.3));
  return 132 - 28 * amp * push;
}
const edgeOf = (level) => (168 - level) / 0.3;

export default {
  id: 'sky-shore-wet',
  keys: [],
  frames: 300,
  variants: [
    { label: 'OFF', sub: '모래 색이 늘 같음', params: { wet: false } },
    { label: 'ON', sub: '물에 닿은 모래가 어둡게 젖었다 마름', params: { wet: true } },
  ],
  init: () => ({ level: waterLevel(0), wet: XS.map(() => 0) }),
  update(s, inp, { frame }) {
    s.level = waterLevel(frame);
    updateWetness(s.wet, XS, edgeOf(s.level), DRY_RATE);
  },
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#cfeaf8'; ctx.fillRect(0, 0, 320, 180);
    // 모래 칸 (경사면 아래로 채움)
    for (let i = 0; i < XS.length; i++) {
      const x = XS[i] - 2;
      const w = params.wet ? Math.round(s.wet[i] * 8) / 8 : 0;
      ctx.fillStyle = rgb(sandColor(DRY, w));
      const top = Math.floor(sandY(x + 4));
      ctx.fillRect(x, top, 4, 180 - top);
      if (w > 0.5) { ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(x, top, 4, 1); } // 젖은 면의 반짝임
    }
    // 바다: 수면 높이 level에서 모래면까지, 물 끝(edge)까지
    const edge = edgeOf(s.level);
    ctx.fillStyle = 'rgba(46,120,180,0.85)';
    ctx.beginPath(); ctx.moveTo(0, s.level); ctx.lineTo(edge, s.level);
    for (let x = Math.floor(edge); x >= 0; x -= 4) ctx.lineTo(x, Math.floor(sandY(x + 4)));
    ctx.lineTo(0, 180); ctx.fill();
    ctx.fillStyle = '#eaf6ff'; ctx.fillRect(0, Math.round(s.level), Math.max(0, edge - 2), 2);
    // 지켜보는 모래 칸
    const i = XS.indexOf(PROBE);
    const py = sandY(PROBE);
    ctx.fillStyle = D.C.ink; ctx.beginPath(); ctx.moveTo(PROBE, py - 3); ctx.lineTo(PROBE - 4, py - 10); ctx.lineTo(PROBE + 4, py - 10); ctx.fill();
    const w = params.wet ? s.wet[i] : 0;
    const under = PROBE < edge;
    const msg = params.wet ? (under ? '이 모래: 물에 잠김 → 젖음 100%' : `이 모래: 물 빠진 뒤 젖음 ${Math.round(w * 100)}%`) : (under ? '이 모래: 물에 잠김' : '이 모래: 물이 빠지자마자 마른 색');
    D.text(ctx, msg, 8, 32, { size: 10, color: D.C.white, bg: params.wet ? D.C.on : D.C.off });
    if (params.wet) D.text(ctx, `마르기: 프레임마다 -${DRY_RATE * 100}%`, 8, 48, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.7)' });
  },
};
