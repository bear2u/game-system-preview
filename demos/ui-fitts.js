import { fittsTime } from '../src/core/ui-a.js';
import * as D from '../src/engine/draw.js';
import { card, simTag, button, cursor, minJerk, ring } from '../src/engine/ui-a-ui.js';

const KEY = '확인 누르기';
const K = { a: 100, b: 150 }; // 가정한 상수 (ms)
const GO = [16, 100, 184];
const HOME = { x: 296, y: 162 };
const SMALL = { x: 24, y: 62, w: 36, h: 18 };
const BIG = { x: 206, y: 112, w: 84, h: 40 };
const RETURN = 14;
const toF = (ms) => Math.round((ms * 60) / 1000);

export default {
  id: 'ui-fitts',
  keys: [KEY],
  frames: 260,
  variants: [
    { label: 'OFF', sub: '확인 버튼이 작고 엄지에서 멀다', params: { confirm: SMALL, del: BIG } },
    { label: 'ON', sub: '확인 버튼이 크고 엄지 바로 옆', params: { confirm: BIG, del: SMALL } },
  ],
  input: (f) => ({ [KEY]: GO.some((g) => f >= g && f < g + 6) }),
  init: ({ params }) => {
    const b = params.confirm;
    const to = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    const dist = Math.round(Math.hypot(to.x - HOME.x, to.y - HOME.y));
    const w = Math.min(b.w, b.h);
    return { prev: false, pos: { ...HOME }, move: null, back: null, clickAt: -99, done: [], total: 0, to, dist, w, ms: fittsTime(dist, w, K), f: 0 };
  },
  update(s, inp, { frame }) {
    s.f = frame;
    const pressed = inp[KEY] && !s.prev;
    s.prev = inp[KEY];
    if (pressed) s.move = { at: frame, dur: toF(s.ms) };
    if (s.move) {
      const k = minJerk((frame - s.move.at) / s.move.dur);
      s.pos = { x: HOME.x + (s.to.x - HOME.x) * k, y: HOME.y + (s.to.y - HOME.y) * k };
      if (frame - s.move.at === s.move.dur) {
        s.done.push(Math.round(s.ms));
        s.total += Math.round(s.ms);
        s.clickAt = frame;
        const small = s.w < 30;
        D.popup(s, `${Math.round(s.ms)}ms에 눌림`, small ? s.to.x + 64 : s.to.x, small ? s.to.y + 6 : s.to.y - 30, s.ms > 400 ? D.C.off : D.C.on, 40);
        s.move = null;
        s.back = { at: frame + 8 };
      }
    } else if (s.back) {
      const k = minJerk((frame - s.back.at) / RETURN);
      s.pos = { x: s.to.x + (HOME.x - s.to.x) * k, y: s.to.y + (HOME.y - s.to.y) * k };
      if (frame - s.back.at >= RETURN) s.back = null;
    }
  },
  trace: (s) => `${s.done.join('+')}=${s.total}`,
  draw(ctx, s, { params }) {
    D.background(ctx, { hills: false, pit: false });
    simTag(ctx, 320, '가상 플레이어 커서 (시뮬레이션)');
    D.text(ctx, `a=${K.a} b=${K.b}ms 가정`, 8, 30, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)' });
    card(ctx, 8, 40, 304, 134);
    D.text(ctx, '가방 정리: 이 장비를 어떻게 할까요?', 16, 51, { size: 9, color: '#5b616e' });
    const pressedNow = s.f - s.clickAt < 8;
    const c = params.confirm, d = params.del;
    button(ctx, d.x, d.y, d.w, d.h, '삭제', { fill: '#c9cfdb', color: D.C.ink, size: c === BIG ? 9 : 12 });
    button(ctx, c.x, c.y, c.w, c.h, '확인', { fill: D.C.info, size: c === BIG ? 12 : 9, pressed: pressedNow });
    // 엄지 시작 자리와 이동 거리
    ctx.fillStyle = 'rgba(62,99,221,0.18)';
    ctx.beginPath(); ctx.arc(HOME.x, HOME.y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(27,31,39,0.35)'; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(HOME.x, HOME.y); ctx.lineTo(s.to.x, s.to.y); ctx.stroke(); ctx.setLineDash([]);
    // 계산 카드
    const col = s.ms > 400 ? D.C.off : D.C.on;
    const ix = c === BIG ? 16 : 70;
    D.text(ctx, `거리 D=${s.dist}px  짧은 변 W=${s.w}px`, ix, 98, { size: 9 });
    D.text(ctx, `${K.a}+${K.b}·log2(${Math.round(s.dist)}/${s.w}+1)`, ix, 113, { size: 9, color: '#5b616e' });
    D.text(ctx, `= ${Math.round(s.ms)}ms`, ix, 130, { size: 14, color: col, weight: 800 });
    D.text(ctx, `${s.done.length}번 누름 · 합계 ${s.total}ms`, ix, 152, { size: 10, color: D.C.white, bg: col });
    ring(ctx, s.to.x, s.to.y, s.f - s.clickAt);
    cursor(ctx, s.pos.x, s.pos.y);
    D.drawPopups(ctx, s);
  },
};
