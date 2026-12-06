import { overdrawMap, overdrawStats } from '../src/core/perf-c.js';
import * as D from '../src/engine/draw.js';
import { HEAT } from '../src/engine/perf-c-ui.js';

const W = 152, H = 120, TOP = 24, LX = 4, RX = 164; // 왼쪽: 화면, 오른쪽: 열지도
const FIRE_X = 76, FIRE_Y = 112, LIFE = 96, TICK = 4;
const bucket = (v) => (v === 0 ? 0 : v === 1 ? 1 : v === 2 ? 2 : v <= 4 ? 3 : v <= 7 ? 4 : v <= 11 ? 5 : 6);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const HEAT_RGB = HEAT.map(hex);
// 화면 쪽 연기 색: 겹친 정도(불투명도)를 4단계로 나눈다 (GIF 디더링을 줄인다)
const SMOKE_RGB = ['#3b4456', '#596374', '#7c8696', '#a3abb8', '#cdd2da'].map(hex);

// 연기 입자: 불에서 올라가며 커진다. 4프레임마다 움직여 GIF 용량을 줄인다
function smoke(n, frame) {
  const f = Math.floor(frame / TICK) * TICK;
  return Array.from({ length: n }, (_, i) => {
    const t = ((f + (i * LIFE) / n) % LIFE) / LIFE;
    return { t, x: FIRE_X + Math.sin(i * 1.7 + t * 4) * (4 + t * 14), y: FIRE_Y - 8 - t * 96, size: 8 + t * 14 };
  });
}

// init과 update가 같이 쓰는 진행 함수 (draw보다 먼저 상태를 채운다)
function advance(s, frame, { n, tight, alpha }) {
  const parts = smoke(n, frame);
  // 실제로 칠하는 판: OFF는 투명한 모서리까지 네모 판 전체, ON은 원 모양 판이라 안쪽만
  const quads = parts.map((p) => (tight
    ? { x: p.x, y: p.y, r: p.size * 0.95 }
    : { x: p.x - p.size, y: p.y - p.size, w: p.size * 2, h: p.size * 2 }));
  s.map = overdrawMap(W, H, quads);
  s.st = overdrawStats(s.map);
  // 눈에 보이는 연기(원 안쪽)가 겹친 횟수 → 불투명도
  const visible = overdrawMap(W, H, parts.map((p) => ({ x: p.x, y: p.y, r: p.size * (tight ? 0.95 : 0.8) })));
  s.shade = visible.map((v) => Math.min(4, Math.round((1 - (1 - alpha) ** v) * 5)));
}

function blit(ctx, buf, cells, colors, x) {
  const c = buf.getContext('2d');
  const img = c.createImageData(W, H);
  for (let i = 0; i < cells.length; i++) {
    const rgb = colors(cells[i], i);
    img.data[i * 4] = rgb[0]; img.data[i * 4 + 1] = rgb[1]; img.data[i * 4 + 2] = rgb[2]; img.data[i * 4 + 3] = 255;
  }
  c.putImageData(img, 0, 0); // putImageData는 변환을 무시하므로 버퍼에 넣고 drawImage로 옮긴다
  ctx.drawImage(buf, x, TOP);
}

let buf = null;

export default {
  id: 'perf-overdraw',
  keys: [],
  frames: 192,
  variants: [
    { label: 'OFF', sub: '연기 40장, 네모 판 그대로', params: { n: 40, tight: false, alpha: 0.16 } },
    { label: 'ON', sub: '12장, 모양에 딱 맞는 판', params: { n: 12, tight: true, alpha: 0.38 } },
  ],
  init: ({ params }) => { const s = {}; advance(s, 0, params); return s; },
  update(s, inp, { frame, params }) { advance(s, frame, params); },
  trace: (s) => ({ max: s.st.max, avg: +s.st.avg.toFixed(2), painted: s.st.painted }),
  draw(ctx, s) {
    ctx.fillStyle = '#2a3140'; ctx.fillRect(0, 0, 320, 180);
    buf ||= new OffscreenCanvas(W, H);
    const ground = hex('#5a4a3a');
    blit(ctx, buf, s.shade, (v, i) => (Math.floor(i / W) >= FIRE_Y && v === 0 ? ground : SMOKE_RGB[v]), LX);
    ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.moveTo(LX + FIRE_X - 10, TOP + FIRE_Y); ctx.lineTo(LX + FIRE_X, TOP + FIRE_Y - 20); ctx.lineTo(LX + FIRE_X + 10, TOP + FIRE_Y); ctx.fill();
    blit(ctx, buf, s.map, (v) => HEAT_RGB[bucket(v)], RX);
    D.text(ctx, '화면', LX + 4, TOP + 9, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)' });
    D.text(ctx, '덧칠 횟수 (실제로 셈)', RX + 4, TOP + 9, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)' });
    // 범례 한 줄
    const legend = [['1', 1], ['2', 2], ['3~4', 3], ['5~7', 4], ['8~11', 5], ['12+', 6]];
    let x = RX;
    for (const [str, b] of legend) {
      ctx.fillStyle = HEAT[b]; ctx.fillRect(x, TOP + H + 5, 7, 7);
      D.text(ctx, str, x + 9, TOP + H + 9, { size: 8, color: D.C.white });
      x += 12 + str.length * 5;
    }
    const bad = s.st.max > 7;
    D.text(ctx, `칠한 픽셀 ${s.st.painted.toLocaleString('en-US')} · 평균 ${s.st.avg.toFixed(1)}번 · 최대 ${s.st.max}번`, 160, 168, { size: 10, color: D.C.white, bg: bad ? D.C.off : D.C.on, align: 'center' });
  },
};
