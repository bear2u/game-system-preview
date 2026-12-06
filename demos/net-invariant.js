import { changeHp, checkHp } from '../src/core/net-c.js';
import * as D from '../src/engine/draw.js';
import { tag, card, mono } from '../src/engine/net-c-ui.js';

const MAX = 100;
// 두 패널에 같은 사건
const EVENTS = [
  { at: 26, d: +30, name: '회복 물약 +30' },
  { at: 66, d: -15, name: '독 -15' },
  { at: 106, d: -150, name: '보스 일격 -150' },
  { at: 150, d: +40, name: '부활 물약 +40' },
];
const BAR = { x: 64, y: 58, w: 118, h: 14 }; // 0~100 칸. 밖으로 넘치면 빨갛게
const px = (hp) => BAR.x + (hp / MAX) * BAR.w;

export default {
  id: 'net-invariant',
  keys: [],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '곳곳에서 hp += 값', params: { guarded: false } },
    { label: 'ON', sub: '한 함수에서만 바꾸고 0~최대로 자름', params: { guarded: true } },
  ],
  init: () => ({ hp: 90, checks: [], hit: 0, last: null }),
  update(s, inp, { frame, params }) {
    if (s.hit > 0) s.hit--;
    const e = EVENTS.find((x) => x.at === frame);
    if (!e) return;
    s.hp = changeHp(s.hp, e.d, { max: MAX, guarded: params.guarded });
    const c = checkHp(s.hp, MAX);
    s.checks.push({ name: e.name, ...c });
    s.hit = 10; s.last = e;
    D.popup(s, e.name, 150, 124, e.d > 0 ? D.C.on : D.C.ink, 36);
  },
  trace: (s) => ({ hp: s.hp, bad: s.checks.filter((c) => !c.ok).length }),
  draw(ctx, s, { assets }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: 150, w: D.PANEL_W, h: 30 }]);
    tag(ctx, '같은 사건 4번 · 사건마다 검사 (시뮬레이션)', 30);
    // 체력 막대: 0~100 칸 + 밖으로 넘친 부분
    card(ctx, 6, 40, 206, 44);
    D.text(ctx, `체력 ${s.hp}`, 12, 49, { size: 10, color: s.hp < 0 || s.hp > MAX ? D.C.off : D.C.ink });
    ctx.fillStyle = 'rgba(27,31,39,0.15)'; ctx.fillRect(BAR.x, BAR.y, BAR.w, BAR.h);
    const lo = Math.max(0, Math.min(s.hp, MAX)), inRange = px(lo) - BAR.x;
    ctx.fillStyle = D.C.on; ctx.fillRect(BAR.x, BAR.y, inRange, BAR.h);
    ctx.fillStyle = D.C.off;
    if (s.hp > MAX) ctx.fillRect(px(MAX), BAR.y, px(s.hp) - px(MAX), BAR.h);
    if (s.hp < 0) ctx.fillRect(px(s.hp), BAR.y, BAR.x - px(s.hp), BAR.h);
    ctx.fillStyle = D.C.ink;
    ctx.fillRect(BAR.x - 1, BAR.y - 3, 2, BAR.h + 6); ctx.fillRect(px(MAX) - 1, BAR.y - 3, 2, BAR.h + 6);
    D.text(ctx, '0', BAR.x, BAR.y + BAR.h + 7, { size: 8, align: 'center' });
    D.text(ctx, '최대', px(MAX), BAR.y + BAR.h + 7, { size: 8, align: 'center' });
    // 검사 기록
    const lx = 218, w = D.PANEL_W - lx - 4;
    card(ctx, lx, 40, w, 76);
    D.text(ctx, '불변 조건 검사', lx + 5, 49, { size: 9, color: D.C.info });
    s.checks.forEach((c, i) => mono(ctx, c.ok ? `${i + 1}. 통과` : `${i + 1}. 위반 ${c.msg.replace('최대 ', '')}`, lx + 5, 62 + i * 13, { size: 8, color: c.ok ? D.C.on : D.C.off }));
    const bad = s.checks.filter((c) => !c.ok).length;
    if (s.checks.length) D.text(ctx, `위반 ${bad} / ${s.checks.length}번`, lx + 5, 128, { size: 10, color: D.C.white, bg: bad ? D.C.off : D.C.on });
    // 주인공: 체력이 0 이하이면 쓰러짐
    const dead = s.hp <= 0;
    D.sprite(ctx, assets.hero, 60, 151, 42, { rot: dead ? -1.4 : 0, flash: s.hit > 5 ? 0.6 : 0 });
    if (s.last === EVENTS[3] && s.hp <= 0) D.text(ctx, '부활했는데 체력 ' + s.hp, 70, 96, { size: 9, color: D.C.white, bg: D.C.off, align: 'center' });
    D.drawPopups(ctx, s);
  },
};
