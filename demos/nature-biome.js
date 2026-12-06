import * as D from '../src/engine/draw.js';
import { card, lowres, rgb, mix } from '../src/engine/nature-ui.js';
import { fbm, biomeAt, poissonDisk } from '../src/core/nature.js';

// 위에서 내려다본 지도 80×34칸(1칸 4px). 높이·습도는 값 노이즈, 식물 자리는 포아송 디스크(7px).
const W = 80, H = 34, CELL = 4, TOP = 22;
const hN = fbm(D.rng(12), 3), mN = fbm(D.rng(77), 2);
const raw = (f) => { const v = []; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) v.push(f(i / W, j / H)); return v; };
const norm = (v) => { const lo = Math.min(...v), hi = Math.max(...v); return v.map((x) => (x - lo) / (hi - lo)); };
const HT = norm(raw(hN)), MO = norm(raw(mN));
const BIO = HT.map((h, k) => biomeAt(h, MO[k]));
const at = (x, y) => Math.min(W - 1, Math.max(0, Math.floor(x / CELL))) + Math.min(H - 1, Math.max(0, Math.floor((y - TOP) / CELL))) * W;

const PLANTS = ['나무', '풀', '선인장', '침엽수'];
const SPOTS = (() => {
  const r = D.rng(6);
  return poissonDisk(W * CELL, H * CELL, 7, D.rng(2)).map((p) => ({ x: Math.round(p.x), y: Math.round(p.y + TOP), roll: r(), pick: PLANTS[Math.floor(r() * 4)] }));
})();
// ON: 그 칸의 생물군계 묶음(식물 종류, 밀도). OFF: 규칙 없이 땅이면 50% 확률로 아무 종류나.
const PLANTED = {
  on: SPOTS.filter((s) => s.roll < BIO[at(s.x, s.y)].density).map((s) => ({ ...s, kind: BIO[at(s.x, s.y)].plant })),
  off: SPOTS.filter((s) => HT[at(s.x, s.y)] >= 0.35 && s.roll < 0.5).map((s) => ({ ...s, kind: s.pick })),
};

// 탐침이 들를 자리: 생물군계마다 그 군계 칸들의 중심에 가장 가까운 칸
const ORDER = ['물', '모래톱', '사막', '초원', '숲', '설원'];
const STOPS = ORDER.map((name) => {
  const cells = BIO.map((b, k) => (b.name === name ? k : -1)).filter((k) => k >= 0);
  const cx = cells.reduce((a, k) => a + (k % W), 0) / cells.length, cy = cells.reduce((a, k) => a + Math.floor(k / W), 0) / cells.length;
  const k = cells.reduce((best, k) => (Math.hypot((k % W) - cx, Math.floor(k / W) - cy) < Math.hypot((best % W) - cx, Math.floor(best / W) - cy) ? k : best), cells[0]);
  return { x: (k % W) * CELL + CELL / 2, y: Math.floor(k / W) * CELL + CELL / 2 + TOP };
});
const LEG = 42;
function probeAt(frame) {
  const i = Math.min(STOPS.length - 1, Math.floor(frame / LEG)), t = Math.min(1, (frame % LEG) / 24);
  const a = STOPS[Math.max(0, i - 1)], b = STOPS[i], e = i === 0 ? 1 : t * t * (3 - 2 * t);
  return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e };
}

function drawPlant(ctx, p) {
  const { x, y } = p;
  if (p.kind === '나무') { ctx.fillStyle = '#245a26'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = '#3f8f35'; ctx.fillRect(x - 2, y - 3, 3, 3); }
  else if (p.kind === '풀') { ctx.fillStyle = '#4f9a32'; ctx.fillRect(x - 2, y, 1, 3); ctx.fillRect(x, y - 1, 1, 4); ctx.fillRect(x + 2, y, 1, 3); }
  else if (p.kind === '선인장') { ctx.fillStyle = '#3d7a34'; ctx.fillRect(x, y - 4, 2, 7); ctx.fillRect(x - 2, y - 2, 2, 1); ctx.fillRect(x - 2, y - 3, 1, 2); ctx.fillRect(x + 2, y - 1, 2, 1); ctx.fillRect(x + 3, y - 2, 1, 2); }
  else if (p.kind === '침엽수') { ctx.fillStyle = '#1f4a3a'; ctx.fillRect(x, y - 4, 1, 1); ctx.fillRect(x - 1, y - 3, 3, 2); ctx.fillRect(x - 2, y - 1, 5, 2); ctx.fillRect(x, y + 1, 1, 2); }
}

export default {
  id: 'nature-biome',
  keys: [],
  frames: 280,
  variants: [
    { label: 'OFF', sub: '규칙 없음: 지면 한 색 + 식물 무작위', params: { rules: false } },
    { label: 'ON', sub: '높이·습도 규칙 → 지면·식물 한 묶음', params: { rules: true } },
  ],
  init: () => ({ probe: probeAt(0) }),
  update(s, inp, { frame }) { s.probe = probeAt(frame); },
  draw(ctx, s, { params, index }) {
    ctx.fillStyle = '#1b1f27'; ctx.fillRect(0, 0, 320, 180);
    lowres(ctx, `biome-${index}`, W, H, (i, j) => {
      const k = j * W + i, h = HT[k];
      if (params.rules) return BIO[k].ground;
      if (h < 0.35) return BIO[k].ground; // 물은 지형이라 두 화면 같다
      return mix([150, 190, 110], [110, 150, 90], Math.round((h - 0.35) * 8) / 5);
    }, { y: TOP, scale: CELL });
    for (const p of PLANTED[params.rules ? 'on' : 'off']) drawPlant(ctx, p);
    const pr = s.probe, k = at(pr.x, pr.y), b = BIO[k];
    ctx.strokeStyle = D.C.white; ctx.lineWidth = 3; ctx.strokeRect(Math.round(pr.x) - 7, Math.round(pr.y) - 7, 14, 14);
    ctx.strokeStyle = D.C.ink; ctx.lineWidth = 1; ctx.strokeRect(Math.round(pr.x) - 7, Math.round(pr.y) - 7, 14, 14);
    const hm = `높이 ${HT[k].toFixed(2)} · 습도 ${MO[k].toFixed(2)}`;
    if (params.rules) card(ctx, `${hm} → ${b.name}: ${b.plant ? `${b.plant} ${Math.round(b.density * 100)}%` : '식물 없음'}`, 6, 168, D.C.on, 10);
    else card(ctx, `${hm} → 규칙 없음: 4종 아무거나 50%`, 6, 168, D.C.off, 10);
  },
};
