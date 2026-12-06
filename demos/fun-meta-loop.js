import * as D from '../src/engine/draw.js';
import { playRuns, areaOf, ARMOR_HP } from '../src/core/fun-a.js';
import { card, tag } from '../src/engine/fun-a-ui.js';

const FLOOR = 14, DOWN = 14, CAMP = 36, RUNS = 3;
const AREA_COLOR = { 숲: '#5fae4e', 동굴: '#8a6f55', 성: '#7c5cff' };
const LANE_Y = 62, BOX = 34, GAP = 6, LX = 16;

// playRuns 결과를 프레임 일정표로 펼친다: 층 이동 → 쓰러짐 → 캠프
function schedule(runs) {
  const ev = [];
  let f = 6;
  for (const r of runs) {
    for (let fl = 1; fl <= r.depth; fl++) { ev.push({ f, type: 'floor', run: r, floor: fl }); f += FLOOR; }
    ev.push({ f, type: 'down', run: r }); f += DOWN;
    ev.push({ f, type: 'camp', run: r }); f += CAMP;
  }
  return ev;
}

export default {
  id: 'fun-meta-loop',
  keys: [],
  frames: 290,
  variants: [
    { label: 'OFF', sub: '판이 끝나면 맨손으로 처음부터', params: { meta: false } },
    { label: 'ON', sub: '판 사이 캠프: 장비를 사고 다음 지역 고르기', params: { meta: true } },
  ],
  init: ({ params }) => {
    const runs = playRuns({ meta: params.meta, runs: RUNS });
    return { runs, ev: schedule(runs), cur: null, floor: 0, hp: runs[0].maxHp, done: [], mode: 'start', t: 0, target: '숲', popups: [] };
  },
  update(s, inp, { frame, params }) {
    s.t++;
    for (const e of s.ev.filter((x) => x.f === frame)) {
      s.cur = e.run; s.mode = e.type; s.t = 0;
      if (e.type === 'floor') {
        if (e.floor === 1) s.hp = e.run.maxHp;
        s.floor = e.floor; s.hp = Math.max(0, s.hp - e.floor);
      }
      if (e.type === 'down') { s.done.push(e.run.depth); D.popup(s, `${e.run.run}판: ${e.run.depth}층에서 쓰러짐`, 100, 100, D.C.ink, DOWN); }
      if (e.type === 'camp' && params.meta) { s.target = e.run.nextArea; D.popup(s, `보석 ${e.run.coins}개 → 갑옷 +${e.run.bought}`, 100, 100, D.C.on, 34); }
    }
  },
  trace: (s) => ({ mode: s.mode, floor: s.floor, hp: s.hp, done: s.done }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { hills: false, pit: false });
    tag(ctx, 320, '(시뮬레이션) 층마다 층 번호만큼 피해');
    const r = s.cur || s.runs[0];
    // 판 안: 층 6칸
    for (let i = 0; i < 6; i++) {
      const fl = i + 1;
      const x = LX + i * (BOX + GAP);
      const reached = s.mode !== 'camp' && fl <= s.floor;
      ctx.fillStyle = reached ? AREA_COLOR[areaOf(fl)] : 'rgba(27,31,39,0.18)';
      D.roundRect(ctx, x, LANE_Y, BOX, 24, 4); ctx.fill();
      D.text(ctx, `${fl}층`, x + BOX / 2, LANE_Y + 12, { size: 9, align: 'center', color: reached ? D.C.white : 'rgba(27,31,39,0.6)' });
    }
    if (s.mode === 'floor' || s.mode === 'down') {
      const x = LX + (s.floor - 1) * (BOX + GAP) + BOX / 2;
      D.sprite(ctx, assets.hero, x, LANE_Y + 1, 26, { rot: s.mode === 'down' ? 1.4 : 0, alpha: s.mode === 'down' ? 0.7 : 1 });
      D.bar(ctx, LX, LANE_Y + 32, 120, 6, s.hp / r.maxHp, s.hp > 0 ? D.C.on : D.C.off);
      D.text(ctx, `체력 ${s.hp}/${r.maxHp}`, LX + 126, LANE_Y + 35, { size: 9 });
    }
    D.text(ctx, `${r.run}판째 (한 판 = 코어 루프)`, 312, LANE_Y + 35, { size: 9, align: 'right', color: '#4b5563' });
    // 판 바깥: 캠프
    const camp = s.mode === 'camp';
    card(ctx, 8, 108, 170, 64, camp ? 'rgba(255,248,225,0.97)' : 'rgba(255,255,255,0.85)');
    D.text(ctx, params.meta ? '캠프 (판과 판 사이)' : '판과 판 사이', 16, 118, { size: 9, color: camp ? D.C.ink : '#6b7280' });
    if (params.meta) {
      const armor = camp ? r.armorAfter : r.armor;
      D.sprite(ctx, assets.crate, 26, 160, 22);
      D.text(ctx, `갑옷 +${armor} → 최대 체력 ${6 + armor * ARMOR_HP}`, 42, 140, { size: 10 });
      D.text(ctx, `목표 지역: ${s.target}`, 42, 158, { size: 10, color: D.C.white, bg: AREA_COLOR[s.target] });
    } else {
      D.text(ctx, '남는 것 없음', 16, 140, { size: 10, color: D.C.off });
      D.text(ctx, '최대 체력 6으로 다시 시작', 16, 158, { size: 10 });
    }
    // 판별 도달 층
    card(ctx, 186, 108, 126, 64);
    D.text(ctx, '판별 도달 층', 194, 118, { size: 9 });
    s.done.forEach((d, i) => {
      const h = d * 7;
      const x = 200 + i * 36;
      ctx.fillStyle = params.meta ? D.C.on : D.C.off;
      ctx.fillRect(x, 166 - h, 22, h);
      D.text(ctx, `${d}층`, x + 11, 166 - h - 7, { size: 9, align: 'center' });
    });
    D.drawPopups(ctx, s);
  },
};
