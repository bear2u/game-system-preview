import * as D from '../src/engine/draw.js';
import { tag, lowres, rgb, q } from '../src/engine/sky-ui.js';
import { skyRadiance, sunColor, rayleighTau } from '../src/core/sky.js';

// 옆으로 둘러본 하늘: 가로 = 방위(-100°~+100°), 세로 = 고도(지평선 y=150 ~ 위 60°).
// 해는 방위 +50°에 있고 고도가 50°에서 -1°까지 내려간다(한낮 → 해질녘).
const HOR = 150;
const CELL = 8;
const GW = 40, GH = 19;
const SUN_AZ = 50;
const RAD = Math.PI / 180;
const azOf = (x) => -100 + (200 * x) / 320;
const evOf = (y) => (60 * (HOR - y)) / HOR;
const xOfAz = (a) => ((a + 100) / 200) * 320;
const yOfEv = (e) => HOR - (e / 60) * HOR;

// 해 고도: 4프레임마다 한 번 바뀐다(같은 프레임을 늘려 GIF를 작게)
function sunElev(frame) {
  const f = Math.floor(Math.min(frame, 216) / 4) * 4;
  const k = f / 216;
  return 50 - 51 * Math.sin((k * Math.PI) / 2);
}

function radianceGrid(es) {
  const out = [];
  let sum = 0;
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const ev = Math.max(0.5, evOf(j * CELL + CELL / 2)) * RAD;
    const az = (azOf(i * CELL + CELL / 2) - SUN_AZ) * RAD;
    const cos = Math.sin(ev) * Math.sin(es * RAD) + Math.cos(ev) * Math.cos(es * RAD) * Math.cos(az);
    const L = skyRadiance(ev, es * RAD, cos);
    out.push(L);
    sum += Math.max(...L);
  }
  return { out, mean: sum / out.length };
}

// 노출 자동: 하늘 평균 밝기 기준으로 밝기만 눌러 담고 색 비율은 그대로 둔다.
function toScreen(L, k) {
  const y = Math.max(...L, 1e-9);
  const y2 = 1 - Math.exp(-k * y);
  return L.map((v) => Math.round(q(Math.min(1, (v / y) * y2), 16) * 255));
}

const TAU = [680, 550, 440].map(rayleighTau);

export default {
  id: 'sky-scattering',
  keys: [],
  frames: 260,
  variants: [
    { label: 'OFF', sub: '고정 그라데이션: 시간이 가도 같은 색', params: { physical: false } },
    { label: 'ON', sub: '레일리 산란(+에어로졸) 계산', params: { physical: true } },
  ],
  init: () => ({ es: sunElev(0) }),
  update(s, inp, { frame }) { s.es = sunElev(frame); },
  draw(ctx, s, { params, index }) {
    const es = s.es;
    let sunCol = [1, 0.96, 0.8];
    if (params.physical) {
      const { out, mean } = radianceGrid(es);
      const k = 1.4 / mean;
      lowres(ctx, `scatter${index}`, GW, GH, (i, j) => toScreen(out[j * GW + i], k), { scale: CELL });
      const sc = sunColor(es * RAD);
      const m = Math.max(...sc);
      sunCol = sc.map((v) => v / m);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, HOR);
      g.addColorStop(0, D.C.skyTop); g.addColorStop(1, D.C.skyBottom);
      ctx.fillStyle = g; ctx.fillRect(0, 0, 320, HOR + 2);
    }
    // 해
    const sx = xOfAz(SUN_AZ), sy = yOfEv(es);
    ctx.fillStyle = rgb(sunCol.map((v) => 255 * (0.35 + 0.65 * v)));
    ctx.beginPath(); ctx.arc(sx, sy, 9, 0, 7); ctx.fill();
    // 땅 (햇빛 색을 받는다)
    const lit = params.physical ? sunColor(es * RAD).map((v) => 0.25 + 0.75 * v * Math.max(0, Math.min(1, es / 10))) : [1, 1, 1];
    ctx.fillStyle = rgb([70, 120, 60].map((v, i) => v * lit[i])); ctx.fillRect(0, HOR, 320, 30);
    ctx.fillStyle = rgb([50, 90, 45].map((v, i) => v * lit[i]));
    ctx.beginPath(); ctx.moveTo(0, HOR + 4);
    for (let x = 0; x <= 320; x += 20) ctx.lineTo(x, HOR - 6 + Math.sin(x * 0.05) * 5);
    ctx.lineTo(320, 180); ctx.lineTo(0, 180); ctx.fill();
    // 숫자
    D.text(ctx, `해 고도 ${Math.round(es)}°`, 8, 32, { size: 10, color: D.C.white, bg: 'rgba(27,31,39,0.75)' });
    if (params.physical) {
      D.text(ctx, '산란 세기 ∝ 파장⁻⁴', 8, 50, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.75)' });
      const cols = ['#ff5a5a', '#4cd97b', '#5b8cff'], names = ['빨강', '초록', '파랑'];
      for (let i = 0; i < 3; i++) {
        D.bar(ctx, 8, 60 + i * 9, 40, 5, TAU[i] / TAU[2], cols[i]);
        D.text(ctx, `${names[i]} ×${(TAU[i] / TAU[0]).toFixed(1)}`, 52, 63 + i * 9, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.6)', pad: 1 });
      }
      const sc = sunColor(es * RAD);
      D.text(ctx, `햇빛 남은 양 빨 ${Math.round(sc[0] * 100)}% · 파 ${Math.round(sc[2] * 100)}%`, 8, 96, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.75)' });
      tag(ctx, '(시뮬레이션) 노출 자동');
    } else {
      tag(ctx, '해만 움직임');
    }
  },
};
