import * as D from '../src/engine/draw.js';
import { cullAll, rayToWalls } from '../src/core/perf-b.js';
import { card, mapGround, cameraIcon, MUTED } from '../src/engine/perf-b-ui.js';

// 위에서 본 방(지도)과, 카메라가 실제로 보는 한 줄 화면(아래 띠).
// 컬링 ON은 판정을 통과한 물체만 화면 띠 렌더러에 넘긴다. 두 화면의 결과 그림은 같다.
const MAP_TOP = 24, MAP_BOT = 146;
const WALLS = [{ x1: 150, y1: 56, x2: 150, y2: 118 }, { x1: 214, y1: 120, x2: 292, y2: 120 }];
const COLS = 100;
// 한 열(픽셀)의 절반보다 작게 보이면 '너무 작음'
const VIEW = { fov: 1.25, far: 120, minSize: 1.25 / COLS / 2, walls: WALLS };
const SX = 10, SW = 300, SY = 152, SH = 20;
const REASON = {
  frustum: ['시야 밖', '#9aa1ae'], distance: ['너무 멂', D.C.info], small: ['너무 작음', D.C.accent], occluded: ['가려짐', '#8e4ec6'],
};
const HUES = ['#c0704a', '#3fae5a', '#d6a23a', '#4f86c6', '#b0558f'];

const rand = D.rng(11);
const objs = [];
while (objs.length < 34) {
  const small = objs.length % 5 === 4;
  const o = { x: 12 + rand() * 296, y: MAP_TOP + 10 + rand() * (MAP_BOT - MAP_TOP - 16), r: small ? 0.35 : 4 + rand() * 3 };
  if (o.x > 196 && o.y < 86) continue; // 숫자 카드 자리
  if (Math.hypot(o.x - 40, o.y - 92) < 24) continue; // 카메라 출발점
  const nearWall = WALLS.some((w) => o.x > Math.min(w.x1, w.x2) - 9 && o.x < Math.max(w.x1, w.x2) + 9 && o.y > Math.min(w.y1, w.y2) - 9 && o.y < Math.max(w.y1, w.y2) + 9);
  if (nearWall) continue;
  if (objs.every((p) => Math.hypot(p.x - o.x, p.y - o.y) > p.r + o.r + 8)) objs.push({ ...o, color: HUES[objs.length % HUES.length] });
}

// 화면 띠 렌더러: 넘겨받은 물체만 열(column)마다 깊이 검사해서 칠한다
function renderStrip(cam, list) {
  const z = new Float32Array(COLS).fill(Infinity);
  const color = Array(COLS).fill(null);
  let tests = 0;
  for (let c = 0; c < COLS; c++) {
    const a = cam.dir - VIEW.fov / 2 + ((c + 0.5) / COLS) * VIEW.fov;
    const t = rayToWalls(cam, a, WALLS);
    tests++;
    if (t < z[c] && t < VIEW.far) { z[c] = t; color[c] = ['#4a5163', t]; }
  }
  for (const i of list) {
    const o = objs[i];
    const dx = o.x - cam.x, dy = o.y - cam.y, d = Math.hypot(dx, dy);
    const half = Math.asin(Math.min(1, o.r / d));
    const rel = Math.atan2(Math.sin(Math.atan2(dy, dx) - cam.dir), Math.cos(Math.atan2(dy, dx) - cam.dir));
    const c0 = Math.max(0, Math.floor(((rel - half + VIEW.fov / 2) / VIEW.fov) * COLS));
    const c1 = Math.min(COLS - 1, Math.floor(((rel + half + VIEW.fov / 2) / VIEW.fov) * COLS));
    for (let c = c0; c <= c1; c++) {
      tests++;
      // 이 열의 광선이 원에 닿는 거리. 먼 평면(far) 너머와 깊이 검사에서 진 것은 버린다
      const a = cam.dir - VIEW.fov / 2 + ((c + 0.5) / COLS) * VIEW.fov;
      const tc = dx * Math.cos(a) + dy * Math.sin(a);
      const perp2 = d * d - tc * tc;
      if (tc <= 0 || perp2 > o.r * o.r) continue;
      const hit = tc - Math.sqrt(o.r * o.r - perp2);
      if (hit < z[c] && hit < VIEW.far) { z[c] = hit; color[c] = [o.color, hit]; }
    }
  }
  return { color, tests };
}

function compute(s, params) {
  const cam = { x: s.x, y: s.y, dir: s.dir };
  s.cull = cullAll(objs, cam, VIEW, params.cull);
  s.strip = renderStrip(cam, s.cull.drawn);
}

export default {
  id: 'perf-culling',
  keys: ['up', 'left', 'right'],
  frames: 230,
  variants: [
    { label: 'OFF', sub: '34개 전부 그리기 목록에', params: { cull: false } },
    { label: 'ON', sub: '시야·거리·크기·가림 판정 후 넘김', params: { cull: true } },
  ],
  input: (f) => ({ up: (f >= 8 && f < 66) || (f >= 106 && f < 124) || (f >= 200 && f < 222), right: f >= 66 && f < 106, left: f >= 128 && f < 196 }),
  init({ params }) {
    const s = { x: 40, y: 92, dir: -0.15 };
    compute(s, params);
    return s;
  },
  update(s, inp, { params }) {
    if (inp.left) s.dir -= 0.024;
    if (inp.right) s.dir += 0.024;
    if (inp.up) { s.x += Math.cos(s.dir) * 1.1; s.y += Math.sin(s.dir) * 1.1; }
    compute(s, params);
  },
  trace: (s) => ({ cam: [Math.round(s.x), Math.round(s.y)], drawn: s.cull.drawn.length, ...s.cull.counts, tests: s.strip.tests }),
  draw(ctx, s, { params }) {
    mapGround(ctx, 0, 0, 320, MAP_BOT + 2);
    // 시야 부채꼴
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.moveTo(s.x, s.y);
    ctx.arc(s.x, s.y, VIEW.far, s.dir - VIEW.fov / 2, s.dir + VIEW.fov / 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4a5163'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const w of WALLS) { ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.stroke(); }
    ctx.lineWidth = 1; ctx.lineCap = 'butt';
    objs.forEach((o, i) => {
      const r = s.cull.reasons[i];
      ctx.fillStyle = r ? REASON[r][1] : D.C.on;
      ctx.beginPath(); ctx.arc(o.x, o.y, Math.max(o.r, 1.8), 0, 7); ctx.fill();
    });
    cameraIcon(ctx, s.x, s.y, s.dir);
    // 카메라가 본 한 줄 화면
    ctx.fillStyle = D.C.ink; ctx.fillRect(0, MAP_BOT + 2, 320, 180 - MAP_BOT - 2);
    D.text(ctx, '카메라 화면', SX, SY - 1, { size: 7, color: '#c9cfdb' });
    const cw = SW / COLS;
    s.strip.color.forEach((c, i) => {
      ctx.fillStyle = c ? c[0] : '#cfe3f2';
      ctx.fillRect(SX + i * cw, SY + 5, Math.ceil(cw), SH - 4);
    });
    // 숫자 카드
    card(ctx, 202, 26, 112, 60);
    D.text(ctx, '그리기 목록에 넘긴 물체', 208, 34, { size: 8, color: MUTED });
    D.text(ctx, `${s.cull.drawn.length}개`, 208, 48, { size: 13, weight: 900, color: params.cull ? D.C.on : D.C.off });
    D.text(ctx, `/ ${objs.length} · 깊이검사 ${s.strip.tests}`, 244, 49, { size: 7, color: MUTED });
    Object.entries(REASON).forEach(([k, [name, col]], i) => {
      D.text(ctx, `${name} ${s.cull.counts[k]}`, 208 + (i % 2) * 54, 63 + Math.floor(i / 2) * 12, { size: 8, weight: 900, color: col });
    });
  },
};
