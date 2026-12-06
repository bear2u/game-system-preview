import { runInventory } from '../src/core/net-b.js';
import * as D from '../src/engine/draw.js';
import { tag, chip } from '../src/engine/net-b-ui.js';

const GROUND = 140;
const BAG = ['포션', '활', null, null, null];
const WORK = 12; // OFF: 빈 칸을 읽고 0.2초 뒤에 쓴다
const HOLD = 30; // ON: 보낸 뒤 0.5초에 보낸 순서대로 적용
const ROUND = 76;
// 판마다 두 사람이 같은 순간 "넣기"를 누르고, 네트워크 지연만 다르다(프레임)
export const DELAYS = [[6, 9], [6, 24], [10, 5]];
const COLOR = { 포션: '#e54666', 활: '#30a46c', 검: '#5b6b8c', 방패: '#a0662e' };
const SX = (i) => 85 + i * 31;
const P = { A: { x: 34, img: 'hero', name: '용사', item: '검' }, B: { x: 286, img: 'npc', name: '주민', item: '방패' } };

const roundOf = (f) => Math.min(DELAYS.length - 1, Math.floor(f / ROUND));
const label = (slots) => {
  const has = ['검', '방패'].filter((x) => slots.includes(x));
  return has.length === 2 ? '검·방패 둘 다' : `${has[0]}만 남음`;
};

export default {
  id: 'net-race',
  keys: [],
  frames: ROUND * 3 + 14,
  variants: [
    { label: 'OFF', sub: '도착하는 대로 빈 칸 읽고 나중에 씀', params: { ordered: false } },
    { label: 'ON', sub: '보낸 순서대로 하나씩 적용', params: { ordered: true } },
  ],
  input: () => ({}),
  init: ({ params }) => ({
    rounds: DELAYS.map(([a, b], k) => {
      const start = k * ROUND + 6;
      const requests = [{ who: 'A', item: '검', sent: start, arrive: start + a }, { who: 'B', item: '방패', sent: start, arrive: start + b }];
      return { start, requests, ...runInventory({ slots: BAG, requests, ordered: params.ordered, work: WORK, hold: HOLD }) };
    }),
    results: [], f: 0, status: {},
  }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    const r = s.rounds[roundOf(frame)];
    if (frame === r.start) s.status = {};
    for (const e of r.events) {
      if (e.t !== frame) continue;
      if (e.kind === 'read') s.status[e.who] = { str: `읽음: ${e.slot + 1}번 빈 칸`, color: D.C.ink };
      else {
        s.status[e.who] = { str: `씀: ${e.slot + 1}번에 ${e.item}`, color: e.overwrote ? D.C.off : D.C.on };
        if (e.overwrote) D.popup(s, `${e.slot + 1}번 덮어씀: ${e.overwrote} 사라짐`, 160, 124, D.C.off, 40);
      }
    }
    const last = Math.max(...r.events.map((e) => e.t));
    if (frame === last + 4) s.results.push(r.slots);
  },
  trace: (s) => ({ f: s.f, results: s.results.map(label) }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    tag(ctx, '같은 순간 넣기, 지연만 다름 (시뮬레이션)', 30);
    const k = roundOf(s.f), r = s.rounds[k];
    // 공유 인벤토리 (이번 판에서 지금까지 쓴 내용)
    const slots = [...BAG];
    for (const e of r.events) if (e.kind === 'write' && e.t <= s.f) slots[e.slot] = e.item;
    D.text(ctx, `공유 인벤토리 · ${k + 1}판`, 160, 62, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.75)', align: 'center' });
    slots.forEach((it, i) => {
      chip(ctx, SX(i), 72, 28, 24, it ? COLOR[it] : 'rgba(255,255,255,0.75)', it, { size: 9, stroke: 'rgba(27,31,39,0.5)', lw: 1 });
      D.text(ctx, `${i + 1}`, SX(i) + 14, 102, { size: 8, color: D.C.ink, align: 'center' });
    });
    // 두 사람과 날아가는 요청
    for (const q of r.requests) {
      const p = P[q.who];
      D.sprite(ctx, assets[p.img], p.x, GROUND + 1, 36, { flip: q.who === 'B' });
      D.text(ctx, `${p.name}: ${p.item} 넣기`, p.x + (q.who === 'A' ? 4 : -4), GROUND + 12, { size: 8, color: D.C.white, bg: D.C.ink, align: q.who === 'A' ? 'left' : 'right' });
      const st = s.status[q.who];
      if (st) D.text(ctx, st.str, q.who === 'A' ? 50 : 270, 64, { size: 9, color: D.C.white, bg: st.color, align: 'center' });
      if (s.f >= q.sent && s.f < q.arrive) {
        const t = (s.f - q.sent) / (q.arrive - q.sent);
        const tx = q.who === 'A' ? SX(0) : SX(4) + 28;
        ctx.fillStyle = COLOR[p.item];
        ctx.beginPath(); ctx.arc(p.x + (tx - p.x) * t, 112 + (84 - 112) * t, 5, 0, Math.PI * 2); ctx.fill();
      }
    }
    // 판별 결과
    s.results.forEach((res, i) => {
      const ok = res.includes('검') && res.includes('방패');
      D.text(ctx, `${i + 1}판: ${label(res)}`, 8 + i * 104, 168, { size: 9, color: D.C.white, bg: ok ? D.C.on : D.C.off });
    });
    if (!s.results.length) D.text(ctx, params.ordered ? '적용은 보낸 뒤 0.5초' : '읽기와 쓰기 사이 0.2초', 8, 168, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.7)' });
    D.drawPopups(ctx, s);
  },
};
