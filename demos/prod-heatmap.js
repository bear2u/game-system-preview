import { LAVA_ROOM as R, createWalker, stepWalker, walkerRng, createHeatmap, addEvent, hottest } from '../src/core/prod.js';
import * as D from '../src/engine/draw.js';
import { plainBg, tag, card, MUTED } from '../src/engine/prod-ui.js';

// 가상의 플레이어 40명이 규칙대로(70%는 다리 지름길, 걸음마다 옆으로 흔들림) 용암 방을 건넌다.
const N = 40, SEED = 7, SPAWN_EVERY = 2, SUBSTEPS = 2, TRACK_EVERY = 4;
const MX = 10, MY = 42; // 지도(300×110)를 패널에 놓는 위치
export const HEAT = { N, SEED };

export default {
  id: 'prod-heatmap',
  keys: [],
  frames: 300,
  variants: [
    { label: 'OFF', sub: '기록 없음: 결과 숫자만 받음', params: { telemetry: false } },
    { label: 'ON', sub: '위치·사망 기록 → 격자 히트맵', params: { telemetry: true } },
  ],
  init: () => ({ walkers: [], spawned: 0, arrived: 0, dead: 0, f: 0, path: createHeatmap(R.heat), deaths: createHeatmap(R.heat), marks: [], hot: null }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (frame % SPAWN_EVERY === 0 && s.spawned < N) {
      const rand = walkerRng(SEED, s.spawned);
      s.walkers.push({ w: createWalker(R, rand, s.spawned), rand, age: 0 });
      s.spawned += 1;
    }
    for (const p of s.walkers) {
      for (let k = 0; k < SUBSTEPS && p.w.state === 'walk'; k++) stepWalker(p.w, R, p.rand);
      p.age += 1;
      if (params.telemetry && p.w.state === 'walk' && p.age % TRACK_EVERY === 0) addEvent(s.path, p.w.x, p.w.y);
      if (p.w.state === 'dead') { s.dead += 1; if (params.telemetry) { addEvent(s.deaths, p.w.x, p.w.y); s.marks.push([p.w.x, p.w.y]); } }
      if (p.w.state === 'arrived') s.arrived += 1;
    }
    s.walkers = s.walkers.filter((p) => p.w.state === 'walk');
    if (params.telemetry && s.deaths.total) {
      const h = hottest(s.deaths);
      if (h.count >= 5) {
        if (!s.hot) D.popup(s, '여기서 다들 죽는다', MX + (h.cx + 0.5) * 10, MY + h.cy * 10 - 30, D.C.off, 70);
        s.hot = h;
      }
    }
  },
  trace: (s) => ({ spawned: s.spawned, arrived: s.arrived, dead: s.dead, hot: s.hot && `${s.hot.cx},${s.hot.cy}:${s.hot.count}`, pathTotal: s.path.total }),
  draw(ctx, s, { params }) {
    plainBg(ctx);
    tag(ctx, '가상 플레이어 40명 · 규칙으로 이동 (시뮬레이션)', 30);
    // 지도
    ctx.fillStyle = '#d9d2c3'; ctx.fillRect(MX, MY, 300, 110);
    const L = R.lava;
    ctx.fillStyle = '#f0703a'; ctx.fillRect(MX + L.x0, MY + L.y0, L.x1 - L.x0, L.y1 - L.y0);
    ctx.fillStyle = '#8a5a3b';
    ctx.fillRect(MX + L.x0, MY + R.bridgeY - R.bridgeHalf, R.narrow.x0 - L.x0, R.bridgeHalf * 2);
    ctx.fillRect(MX + R.narrow.x0, MY + R.bridgeY - R.narrow.half, R.narrow.x1 - R.narrow.x0, R.narrow.half * 2);
    ctx.fillRect(MX + R.narrow.x1, MY + R.bridgeY - R.bridgeHalf, L.x1 - R.narrow.x1, R.bridgeHalf * 2);
    D.text(ctx, '시작', MX + 4, MY + 104, { size: 8, color: MUTED });
    D.text(ctx, '출구', MX + 296, MY + 18, { size: 8, color: MUTED, align: 'right' });
    if (params.telemetry) {
      // 이동 기록(파랑)과 사망 기록(빨강)을 칸마다 센 히트맵
      const pmax = Math.max(1, ...s.path.counts);
      s.path.counts.forEach((c, i) => {
        if (!c) return;
        ctx.fillStyle = `rgba(62,99,221,${(0.12 + 0.5 * Math.min(1, c / pmax)).toFixed(2)})`;
        ctx.fillRect(MX + (i % s.path.cols) * 10, MY + Math.floor(i / s.path.cols) * 10, 10, 10);
      });
      s.deaths.counts.forEach((c, i) => {
        if (!c) return;
        const x = MX + (i % s.deaths.cols) * 10, y = MY + Math.floor(i / s.deaths.cols) * 10;
        ctx.fillStyle = `rgba(200,20,40,${Math.min(0.95, 0.35 + c * 0.06).toFixed(2)})`;
        ctx.fillRect(x, y, 10, 10);
        if (c >= 3) D.text(ctx, `${c}`, x + 5, y + 5, { size: 8, color: D.C.white, align: 'center' });
      });
    }
    // 걷는 중인 플레이어(같은 게임 화면)
    ctx.fillStyle = D.C.ink;
    for (const p of s.walkers) ctx.fillRect(MX + p.w.x - 1, MY + p.w.y - 1, 3, 3);
    // 숫자
    card(ctx, 6, 154, D.PANEL_W - 12, 22);
    const finished = s.arrived + s.dead === N;
    if (params.telemetry) {
      const h = s.hot;
      const msg = h ? `사망 ${s.dead}명 중 ${h.count}명이 다리 좁은 곳 한 칸에서` : `기록 중: 이동 ${s.path.total}건 · 사망 ${s.dead}건`;
      D.text(ctx, msg, D.PANEL_W / 2, 165, { size: 10, align: 'center', color: h ? D.C.off : D.C.ink });
    } else {
      D.text(ctx, `도착 ${s.arrived} · 실패 ${s.dead}${finished ? ' → 어디서 죽는지는 모름' : ''}`, D.PANEL_W / 2, 165, { size: 10, align: 'center', color: finished ? D.C.off : D.C.ink });
    }
    D.drawPopups(ctx, s);
  },
};
