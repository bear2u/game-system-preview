import * as D from '../src/engine/draw.js';
import { panelBg, gridCanvas, blit, shadeCell, tone, tag, dot, LAMP } from '../src/engine/light-b-ui.js';
import { twoRooms, lampDirect, surfaceRadiance, createProbes, updateProbes, sampleProbes, cellPoint } from '../src/core/light-b.js';

// 2D 방 단면(80×45칸)에 프로브 50개(8칸 간격). 전등이 왼쪽 방 → 오른쪽 방 → 왼쪽 방으로 옮겨 간다.
// OFF: 처음 자리에서 한 번 구운 프로브를 그대로 씀. ON(DDGI): 프로브가 2프레임마다 광선 16개씩 새로 재서 섞는다.
const CELL = 4, SPACING = 8, RAYS = 16, HYST = 0.85, GAIN = 3;
const room = twoRooms();
const SPOTS = [{ f: 0, x: 15, y: 14 }, { f: 50, x: 60, y: 14 }, { f: 135, x: 15, y: 14 }];
const lampAt = (f) => [...SPOTS].reverse().find((s) => f >= s.f);
const lightCache = new Map();
function lightFor(spot) {
  const key = `${spot.x},${spot.y}`;
  if (!lightCache.has(key)) {
    const E = lampDirect(room, { x: spot.x, y: spot.y, power: 6 });
    lightCache.set(key, { E, L: surfaceRadiance(room, E) });
  }
  return lightCache.get(key);
}
// 왼쪽/오른쪽 방 공기 칸 (간접광 평균을 잴 곳)
const LEFT = [], RIGHT = [];
for (let y = 4; y < 40; y += 2) for (let x = 4; x < 76; x += 2) {
  const i = room.idx(x, y);
  if (room.solid[i]) continue;
  if (x < 38) LEFT.push(i); else if (x > 41) RIGHT.push(i);
}

export default {
  id: 'light-ddgi',
  keys: [],
  frames: 210,
  variants: [
    { label: 'OFF', sub: '처음 자리에서 구운 프로브 그대로', params: { live: false } },
    { label: 'ON', sub: 'DDGI: 프로브가 계속 다시 잼', params: { live: true } },
  ],
  init: ({ params }) => {
    const probes = createProbes(room, SPACING);
    const first = lightFor(SPOTS[0]);
    for (let k = 0; k < 40; k++) updateProbes(room, probes, first.L, RAYS, HYST, k); // 처음 자리로 미리 수렴
    const s = { probes, spot: SPOTS[0], version: 0, rays: 0, upd: 40 };
    refresh(s);
    return s;
  },
  update(s, inp, { frame, params }) {
    const spot = lampAt(frame);
    let changed = spot !== s.spot;
    s.spot = spot;
    s.rays = 0;
    if (params.live && frame % 2 === 1) {
      s.rays = updateProbes(room, s.probes, lightFor(spot).L, RAYS, HYST, s.upd++);
      changed = true;
    }
    if (changed) refresh(s);
  },
  trace: (s) => ({ lamp: `${s.spot.x},${s.spot.y}`, left: (s.left * 100).toFixed(1), right: (s.right * 100).toFixed(1), rays: s.rays }),
  draw(ctx, s, { params }) {
    panelBg(ctx);
    // 화면은 간접광만 GAIN배로 밝혀 그린다(직접광은 두 패널이 같아서 뺌)
    const cv = gridCanvas(s, room.w, room.h, s.version, (i) => {
      const ind = s.ind[i];
      return shadeCell(room, i, [ind[0] * GAIN, ind[1] * GAIN, ind[2] * GAIN], 40, 10);
    });
    blit(ctx, cv, 0, 0, CELL);
    // 칸막이 (천장에서 내려와 아래가 트임)
    ctx.fillStyle = '#4a5060'; ctx.fillRect(39 * CELL, 3 * CELL, 2 * CELL, 26 * CELL);
    ctx.strokeStyle = D.C.ink; ctx.strokeRect(39 * CELL + 0.5, 3 * CELL, 2 * CELL - 1, 26 * CELL - 0.5);
    // 프로브: 잰 빛의 밝기로 칠한 작은 원
    for (const p of s.probes.list) {
      if (!p.on) continue;
      const g = tone((p.E[0] + p.E[1] + p.E[2]) / 3);
      dot(ctx, p.x * CELL, p.y * CELL, 3.2, `rgb(${g},${g},${Math.round(g * 0.85)})`, D.C.ink);
    }
    // 전등
    dot(ctx, s.spot.x * CELL, s.spot.y * CELL, 9, 'rgba(255,211,77,0.35)');
    dot(ctx, s.spot.x * CELL, s.spot.y * CELL, 5, LAMP, D.C.ink);
    const col = params.live ? D.C.on : D.C.off;
    D.text(ctx, `간접광  왼쪽 방 ${(s.left * 100).toFixed(1)} · 오른쪽 방 ${(s.right * 100).toFixed(1)}`, 8, 166, { size: 10, color: D.C.white, bg: col });
    D.text(ctx, params.live ? `프로브 ${s.probes.list.filter((p) => p.on).length}개 × 광선 ${RAYS} (2프레임마다)` : '프로브 갱신 없음', 314, 30, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.8)', align: 'right' });
    tag(ctx, `2D 개념 그림 · 화면은 간접광만 ×${GAIN}`, 320, 150);
  },
};

// 칸마다 프로브 4개를 보간한 간접광(벽에 가린 프로브는 뺌)과 방별 평균
function refresh(s) {
  s.ind = new Array(room.w * room.h);
  for (let i = 0; i < room.w * room.h; i++) {
    if (room.solid[i] && !room.normal[i]) { s.ind[i] = [0, 0, 0]; continue; }
    const p = cellPoint(room, i);
    s.ind[i] = sampleProbes(room, s.probes, p.x, p.y);
  }
  const avg = (list) => list.reduce((a, i) => a + (s.ind[i][0] + s.ind[i][1] + s.ind[i][2]) / 3, 0) / list.length;
  s.left = avg(LEFT); s.right = avg(RIGHT);
  s.version++;
}
