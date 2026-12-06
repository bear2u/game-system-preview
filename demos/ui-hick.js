import { hickTime, fittsTime } from '../src/core/ui-a.js';
import * as D from '../src/engine/draw.js';
import { card, simTag, button, cursor, minJerk, ring } from '../src/engine/ui-a-ui.js';

const KEY = '선택 시작';
const HICK = { a: 200, b: 150 }; // 가정한 상수 (ms)
const FITTS = { a: 100, b: 150 };
const SKILLS = ['회복', '화염', '방어', '질주', '번개', '얼음', '해독', '도약', '은신', '도발', '부활', '소환'];
const TASKS = [
  { at: 10, need: '회복', why: '체력이 낮다' },
  { at: 100, need: '방어', why: '큰 공격이 온다' },
  { at: 190, need: '화염', why: '적이 몰려온다' },
];
const HOME = { x: 262, y: 156 };
const cell = (i) => ({ x: 18 + (i % 4) * 72, y: 58 + Math.floor(i / 4) * 26, w: 64, h: 21 });
const toF = (ms) => Math.round((ms * 60) / 1000);
const center = (c) => ({ x: c.x + c.w / 2, y: c.y + c.h / 2 });
// 화면에 보이는 버튼 목록 (이름, 칸 번호)
const layout = (few) => few
  ? [...SKILLS.slice(0, 4).map((n, i) => ({ n, i })), { n: '더보기 ▶', i: 4 }]
  : SKILLS.map((n, i) => ({ n, i }));

export default {
  id: 'ui-hick',
  keys: [KEY],
  frames: 285,
  variants: [
    { label: 'OFF', sub: '기술 12개를 한 화면에 모두', params: { few: false } },
    { label: 'ON', sub: '자주 쓰는 4개 + 더보기 = 5개', params: { few: true } },
  ],
  input: (f) => ({ [KEY]: TASKS.some((t) => f >= t.at && f < t.at + 6) }),
  init: ({ params }) => {
    const items = layout(params.few);
    return { prev: false, items, n: items.length, rt: hickTime(items.length, HICK), task: null, phase: 'idle', t0: 0, pos: { ...HOME }, to: HOME, mt: 0, clickAt: -99, done: [], total: 0, f: 0 };
  },
  update(s, inp, { frame }) {
    s.f = frame;
    const pressed = inp[KEY] && !s.prev;
    s.prev = inp[KEY];
    if (pressed) {
      s.task = TASKS.find((t) => t.at === frame) || TASKS[s.done.length];
      const target = s.items.find((it) => it.n === s.task.need);
      const c = cell(target.i);
      s.to = center(c);
      s.mt = fittsTime(Math.hypot(s.to.x - HOME.x, s.to.y - HOME.y), c.h, FITTS);
      s.phase = 'think'; s.t0 = frame; s.pos = { ...HOME };
    }
    if (s.phase === 'think' && frame - s.t0 >= toF(s.rt)) {
      s.phase = 'move'; s.t0 = frame;
      D.popup(s, `결정 ${Math.round(s.rt)}ms`, s.to.x, s.to.y - 18, s.rt > 650 ? D.C.off : D.C.on, 40);
    }
    if (s.phase === 'move') {
      const dur = toF(s.mt);
      const k = minJerk((frame - s.t0) / dur);
      s.pos = { x: HOME.x + (s.to.x - HOME.x) * k, y: HOME.y + (s.to.y - HOME.y) * k };
      if (frame - s.t0 >= dur) {
        s.phase = 'idle'; s.clickAt = frame;
        s.done.push(Math.round(s.rt)); s.total += Math.round(s.rt);
      }
    }
  },
  trace: (s) => `${s.phase} ${s.done.join('+')}=${s.total}`,
  draw(ctx, s, { params }) {
    D.background(ctx, { hills: false, pit: false });
    simTag(ctx, 320, '가상 플레이어 (시뮬레이션)');
    D.text(ctx, `a=${HICK.a} b=${HICK.b}ms 가정`, 8, 30, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)' });
    card(ctx, 8, 40, 304, 134);
    const t = s.task;
    D.text(ctx, t ? `${t.why} → "${t.need}" 고르기` : '기술 고르기', 16, 50, { size: 9, color: '#5b616e' });
    const picked = s.f - s.clickAt < 20;
    for (const it of s.items) {
      const c = cell(it.i);
      const isTarget = t && it.n === t.need;
      const hot = isTarget && (s.phase === 'move' || picked);
      const more = it.n.startsWith('더보기');
      button(ctx, c.x, c.y, c.w, c.h, it.n, { fill: hot ? D.C.on : more ? '#c9cfdb' : '#5b6b8c', color: more ? D.C.ink : D.C.white, size: 9, pressed: isTarget && picked && s.f - s.clickAt < 6 });
    }
    // 고민 중 표시: 결정 시간만큼 막대가 찬다
    if (s.phase === 'think') {
      const ms = Math.min(s.rt, ((s.f - s.t0) * 1000) / 60);
      D.text(ctx, `고민 중 ${Math.round(ms)}ms`, HOME.x - 10, HOME.y + 1, { size: 10, color: D.C.white, bg: D.C.ink, align: 'right' });
    }
    const col = s.rt > 650 ? D.C.off : D.C.on;
    D.text(ctx, `선택지 n=${s.n}: ${HICK.a}+${HICK.b}·log2(${s.n}+1) = ${Math.round(s.rt)}ms`, 16, 143, { size: 9, color: col, weight: 800 });
    D.text(ctx, `결정 ${s.done.length}번 · 합계 ${s.total}ms`, 16, 161, { size: 10, color: D.C.white, bg: col });
    if (params.few) D.text(ctx, `(더보기 속 7개: +${Math.round(hickTime(7, HICK))}ms)`, 304, 125, { size: 8, color: '#5b616e', align: 'right' });
    ring(ctx, s.to.x, s.to.y, s.f - s.clickAt);
    cursor(ctx, s.pos.x, s.pos.y);
    D.drawPopups(ctx, s);
  },
};
