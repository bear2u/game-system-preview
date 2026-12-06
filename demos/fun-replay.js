import { replayDiff } from '../src/core/fun-c.js';
import * as D from '../src/engine/draw.js';
import { card, dot } from '../src/engine/fun-c-ui.js';

const RUN = 90; // 한 판을 지나는 프레임
// 판마다 지나는 점 목록 (행 안의 상대 좌표)과 결과
const GAMES = {
  off: {
    map: { forks: false },
    runs: [
      { route: [[44, 0], [140, 0], [250, 0]], choices: [], ending: '엔딩 A', found: ['보석'] },
      { route: [[44, 0], [140, 0], [250, 0]], choices: [], ending: '엔딩 A', found: ['보석'] },
    ],
  },
  on: {
    map: { forks: true },
    runs: [
      { route: [[44, 0], [110, 0], [180, -11], [250, -11]], choices: ['위'], ending: '구출 엔딩', found: ['보석'] },
      { route: [[44, 0], [110, 0], [150, 11], [160, 20], [150, 11], [180, 11], [250, 11]], choices: ['아래'], ending: '탈출 엔딩', found: ['보석', '비밀 방'] },
    ],
  },
};
const ROWS = [58, 106];
const ITEMS = [['choice', '선택'], ['result', '결과'], ['discovery', '발견']];

function along(route, k) {
  const segs = [];
  let total = 0;
  for (let i = 1; i < route.length; i++) { const l = Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]); segs.push(l); total += l; }
  let d = k * total;
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i]) { const t = d / segs[i]; return [route[i][0] + (route[i + 1][0] - route[i][0]) * t, route[i][1] + (route[i + 1][1] - route[i][1]) * t]; }
    d -= segs[i];
  }
  return route.at(-1);
}

export default {
  id: 'fun-replay',
  keys: [],
  frames: 240,
  variants: [
    { label: '개념', color: D.C.off, sub: '외길 · 엔딩 1개: 다시 해도 같음', params: { game: 'off' } },
    { label: '개념', color: D.C.on, sub: '갈림길 · 엔딩 2개 · 숨은 방', params: { game: 'on' } },
  ],
  init: ({ params }) => ({ g: GAMES[params.game], f: 0 }),
  update(s, inp, { frame }) { s.f = frame; },
  trace: (s) => JSON.stringify(replayDiff(s.g.runs[0], s.g.runs[1])),
  draw(ctx, s, { assets }) {
    D.background(ctx, { hills: false, pit: false });
    const diff = replayDiff(s.g.runs[0], s.g.runs[1]);
    s.g.runs.forEach((run, i) => {
      const y = ROWS[i];
      card(ctx, 8, y - 22, 304, 44);
      D.text(ctx, `${i + 1}회차`, 14, y - 13, { size: 9, weight: 800 });
      ctx.lineCap = 'round';
      const line = (pts, w, c) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); pts.forEach(([x, dy], j) => (j ? ctx.lineTo(x, y + dy) : ctx.moveTo(x, y + dy))); ctx.stroke(); };
      if (s.g.map.forks) {
        line([[44, 0], [110, 0], [180, -11], [250, -11]], 4, '#d9c7a6');
        line([[110, 0], [180, 11], [250, 11]], 4, '#d9c7a6');
        line([[150, 11], [160, 20]], 3, '#d9c7a6');
        ctx.fillStyle = '#8a6d4a'; ctx.fillRect(156, y + 16, 9, 6);
      } else line([[44, 0], [250, 0]], 4, '#d9c7a6');
      ctx.lineWidth = 1;
      D.sprite(ctx, assets.gem, 76, y + 6, 12);
      // 이번 판 진행
      const k = Math.max(0, Math.min(1, (s.f - i * RUN) / RUN));
      if (k > 0) {
        const n = Math.max(2, Math.ceil(k * 40));
        const pts = Array.from({ length: n }, (_, j) => along(run.route, (j / (n - 1)) * k));
        line(pts, 3, i ? D.C.info : D.C.accent);
        ctx.lineWidth = 1;
        const [hx, hy] = along(run.route, k);
        dot(ctx, hx, y + hy, 4, D.C.ink);
      }
      if (k >= 1) {
        const ey = y + run.route.at(-1)[1];
        D.text(ctx, run.ending, 256, ey, { size: 9, color: D.C.white, bg: i ? D.C.info : '#b5701b' });
        if (run.found.includes('비밀 방')) D.text(ctx, '비밀 방 발견', 170, y + 12, { size: 8, color: D.C.white, bg: D.C.on });
      }
    });
    // 판단 기준: 선택, 결과, 발견
    const t = s.f - 2 * RUN;
    card(ctx, 8, 134, 304, 38);
    D.text(ctx, '다시 할 때 달라진 것', 14, 144, { size: 9, weight: 800 });
    ITEMS.forEach(([key, name], j) => {
      const x = 18 + j * 74;
      const shown = t > j * 10;
      const diffHere = diff[key];
      D.text(ctx, shown ? `${name} ${diffHere ? '다름' : '같음'}` : `${name} ?`, x, 161, { size: 10, color: shown ? D.C.white : '#5b616e', bg: shown ? (diffHere ? D.C.on : '#9aa1ae') : '#eceef2', weight: 800 });
    });
    if (t > 34) D.text(ctx, `${diff.count}/3`, 302, 161, { size: 13, weight: 800, align: 'right', color: diff.count ? D.C.on : D.C.off });
  },
};
