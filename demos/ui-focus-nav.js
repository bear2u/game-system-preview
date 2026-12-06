import { spatialNext, listNext } from '../src/core/ui-b.js';
import * as D from '../src/engine/draw.js';
import { button, stat } from '../src/engine/ui-b-draw.js';

const BUTTONS = [
  { label: '이어하기', x: 50, y: 46, w: 100, h: 22 },
  { label: '새 게임', x: 170, y: 46, w: 100, h: 22 },
  { label: '설정', x: 50, y: 76, w: 100, h: 22 },
  { label: '도감', x: 170, y: 76, w: 100, h: 22 },
  { label: '나가기', x: 50, y: 106, w: 220, h: 22 },
];
// 할 일 두 개: 도감 열기(↓ → 확인), 나가기(↓ 확인). 두 화면에 같은 입력이 들어간다.
const TASKS = [
  { goal: '도감', keys: '↓ → 확인', from: 0 },
  { goal: '나가기', keys: '↓ 확인', from: 110 },
];
const PRESSES = [[20, 'down'], [44, 'right'], [70, '확인'], [130, 'down'], [156, '확인']];

export default {
  id: 'ui-focus-nav',
  keys: ['down', 'right', '확인'],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '포커스 안 보임, 목록 순서로 이동', params: { spatial: false, ring: false } },
    { label: 'ON', sub: '테두리 표시, 누른 방향으로 이동', params: { spatial: true, ring: true } },
  ],
  input: (f) => {
    const out = {};
    for (const [at, k] of PRESSES) if (f >= at && f < at + 6) out[k] = true;
    return out;
  },
  init: () => ({ focus: 0, prevOk: false, log: [], moved: 0, task: 0 }),
  update(s, inp, { frame, params }) {
    s.task = frame >= TASKS[1].from ? 1 : 0;
    for (const dir of ['down', 'right']) {
      if (!inp[`${dir}Pressed`]) continue;
      s.focus = params.spatial ? spatialNext(BUTTONS, s.focus, dir) : listNext(BUTTONS.length, s.focus, dir);
      s.moved = 8;
    }
    const ok = !!inp['확인'];
    if (ok && !s.prevOk) {
      const opened = BUTTONS[s.focus].label;
      const goal = TASKS[s.task].goal;
      s.log.push({ goal, opened, good: opened === goal });
      const b = BUTTONS[s.focus];
      D.popup(s, opened === goal ? `${opened} 실행` : `${opened} 실행됨 (원한 것: ${goal})`, 160, b.y - 4, opened === goal ? D.C.on : D.C.off, 60);
    }
    s.prevOk = ok;
    if (s.moved > 0) s.moved--;
  },
  trace: (s) => ({ focus: BUTTONS[s.focus].label, log: s.log.map((l) => l.opened) }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#1e2430'; ctx.fillRect(0, 0, 320, 180);
    const t = TASKS[s.task];
    D.text(ctx, `할 일: ${t.goal} 열기 (${t.keys})`, 160, 32, { size: 10, color: D.C.ink, bg: D.C.accent, align: 'center' });
    BUTTONS.forEach((b, i) => {
      const f = i === s.focus && params.ring;
      button(ctx, b, { focus: f, fill: f ? '#4a5568' : '#2c3340', size: 11 });
    });
    if (!params.ring) D.text(ctx, '지금 선택: 알 수 없음', 160, 140, { size: 9, color: '#c9cfdb', align: 'center' });
    else D.text(ctx, `지금 선택: ${BUTTONS[s.focus].label}`, 160, 140, { size: 9, color: D.C.accent, align: 'center' });
    const good = s.log.filter((l) => l.good).length;
    if (s.log.length) {
      const str = s.log.map((l) => `${l.goal}→${l.opened}`).join(' · ');
      stat(ctx, `원한 대로 ${good}/${s.log.length}: ${str}`, 160, 164, good === s.log.length, 'center');
    }
    D.drawPopups(ctx, s);
  },
};
