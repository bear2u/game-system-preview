import { runSchedule, serialOutcomes, serialMatch } from '../src/core/net-b.js';
import * as D from '../src/engine/draw.js';
import { plain, chip } from '../src/engine/net-b-ui.js';

const BANK = { vault: 100, A: 0, B: 0 };
const W = (tx, who, amt) => [
  { tx, kind: 'read', key: 'vault', label: '금고 읽기' },
  { tx, kind: 'write', key: 'vault', amt, label: `금고 -${amt}` },
  { tx, kind: 'give', key: who, amt, label: `${who} +${amt}` },
];
const T1 = W('T1', 'A', 30), T2 = W('T2', 'B', 50);
// OFF: 둘 다 금고를 먼저 읽고 나서 씀. ON: B는 A가 금고에 쓴 뒤에 읽음(나머지 단계는 여전히 섞임)
export const SCHEDULES = {
  mixed: [T1[0], T2[0], T1[1], T2[1], T1[2], T2[2]],
  guarded: [T1[0], T1[1], T2[0], T1[2], T2[1], T2[2]],
};
const STEP = 18;
const X0 = 70, CW = 39;
const COL = { T1: '#3e63dd', T2: '#8e4ec6' };
const ROW_Y = { T1: 46, T2: 66 };
const TX_NAME = { T1: 'A 출금 30', T2: 'B 출금 50' };
const fmt = (st) => `금고 ${st.vault} · A ${st.A} · B ${st.B} · 합계 ${st.vault + st.A + st.B}`;

export default {
  id: 'net-serializable',
  keys: [],
  frames: 200,
  variants: [
    { label: '개념', color: D.C.off, sub: '둘 다 금고를 먼저 읽고 각자 씀', params: { schedule: 'mixed' } },
    { label: '개념', color: D.C.on, sub: 'B는 A가 금고에 쓴 뒤에 읽음', params: { schedule: 'guarded' } },
  ],
  input: () => ({}),
  init: ({ params }) => {
    const sch = SCHEDULES[params.schedule];
    return { sch, serial: serialOutcomes([T1, T2], BANK), match: serialMatch(sch, [T1, T2], BANK), f: 0 };
  },
  update(s, inp, { frame }) { s.f = frame; },
  trace: (s) => ({ f: s.f, end: runSchedule(s.sch, BANK), match: s.match }),
  draw(ctx, s) {
    plain(ctx);
    D.text(ctx, '길드 금고 100골드에서 두 출금이 동시에', 8, 30, { size: 9, color: D.C.white, bg: D.C.ink });
    const n = Math.max(0, Math.min(s.sch.length, Math.floor((s.f - 8) / STEP) + 1));
    for (const tx of ['T1', 'T2']) D.text(ctx, TX_NAME[tx], 8, ROW_Y[tx] + 8, { size: 9, color: COL[tx] });
    s.sch.forEach((st, i) => {
      const run = i < n;
      chip(ctx, X0 + i * CW, ROW_Y[st.tx], CW - 3, 16, run ? COL[st.tx] : 'rgba(27,31,39,0.12)', st.label, { size: 8, r: 3, color: run ? D.C.white : '#5b6170' });
    });
    if (n > 0 && n <= s.sch.length) { ctx.fillStyle = D.C.ink; ctx.fillRect(X0 + n * CW - 2, 42, 1.5, 44); }
    const cur = runSchedule(s.sch.slice(0, n), BANK);
    D.text(ctx, `지금: ${fmt(cur)}`, 8, 98, { size: 10, color: D.C.ink });
    // 한 줄 순서로 차례로 했을 때의 결과
    s.serial.forEach((o, k) => {
      const hit = n === s.sch.length && s.match && s.match.join() === o.order.join();
      const name = o.order.map((t) => (t === 'T1' ? 'A' : 'B')).join(' 다음 ');
      D.text(ctx, `차례로 ${name}: 금고 ${o.state.vault} · 합계 ${o.state.vault + o.state.A + o.state.B}`, 8, 118 + k * 16, { size: 9, color: hit ? D.C.white : '#3b4150', bg: hit ? D.C.on : 'rgba(27,31,39,0.08)' });
    });
    if (n < s.sch.length) return;
    if (s.match) D.text(ctx, '섞어 돌린 결과 = 차례로 한 결과 하나 · 직렬화 가능', 8, 166, { size: 10, color: D.C.white, bg: D.C.on });
    else D.text(ctx, `금고 ${cur.vault}: 어떤 차례와도 다름 · 30골드 생김`, 8, 166, { size: 10, color: D.C.white, bg: D.C.off });
  },
};
