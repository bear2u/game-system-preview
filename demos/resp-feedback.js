import { pressFeedback } from '../src/core/resp.js';
import * as D from '../src/engine/draw.js';
import { card, MUTED } from '../src/engine/resp-ui.js';

const KEY = '클릭';
const PRESSES = [24, 110];
const RESULT = 24; // 결과는 두 화면 모두 0.4초 뒤
const ms = (f) => Math.round((f * 1000) / 60);
const BTN = { x: 160, y: 140, w: 120, h: 30 };

function speaker(ctx, x, y, k) {
  ctx.fillStyle = D.C.accent;
  ctx.fillRect(x, y - 4, 6, 8);
  ctx.beginPath(); ctx.moveTo(x + 6, y - 4); ctx.lineTo(x + 12, y - 9); ctx.lineTo(x + 12, y + 9); ctx.lineTo(x + 6, y + 4); ctx.fill();
  ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2;
  for (let i = 1; i <= 2; i++) { ctx.globalAlpha = k; ctx.beginPath(); ctx.arc(x + 12, y, 3 + i * 5, -0.8, 0.8); ctx.stroke(); }
  ctx.globalAlpha = 1; ctx.lineWidth = 1;
}

function cursor(ctx, x, y) {
  ctx.fillStyle = D.C.white; ctx.strokeStyle = D.C.ink; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 16); ctx.lineTo(x + 4, y + 12); ctx.lineTo(x + 8, y + 19); ctx.lineTo(x + 10, y + 18); ctx.lineTo(x + 7, y + 11); ctx.lineTo(x + 12, y + 11); ctx.closePath();
  ctx.fill(); ctx.stroke(); ctx.lineWidth = 1;
}

export default {
  id: 'resp-feedback',
  keys: [KEY],
  frames: 190,
  variants: [
    { label: 'OFF', sub: '결과가 나올 때까지 아무 반응 없음', params: { immediate: false } },
    { label: 'ON', sub: '누른 순간 눌림·소리·번쩍임', params: { immediate: true } },
  ],
  input: (f) => ({ [KEY]: PRESSES.some((p) => f >= p && f < p + 6) }),
  init: () => ({ prev: false, pressAt: null, since: 999, parts: [], rand: D.rng(7), f: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    const pressed = inp[KEY] && !s.prev;
    s.prev = inp[KEY];
    s.since++;
    if (pressed) {
      s.since = 0;
      if (params.immediate) D.burst(s.parts, BTN.x, BTN.y - 12, 10, s.rand, { color: D.C.accent, speed: 2.5, life: 18, r: 2.5 });
    }
    if (s.since === RESULT) D.burst(s.parts, 160, 70, 12, s.rand, { color: '#fff6c2', speed: 3, life: 22, r: 3 });
    s.parts = D.tickParticles(s.parts, 0.12);
  },
  trace: (s) => ({ since: s.since }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { hills: false, pit: false });
    const fb = pressFeedback(s.since, { immediate: params.immediate, resultDelay: RESULT });
    const acking = fb.ack && !fb.result;
    // 상자와 결과
    const open = fb.result && s.since < 80;
    D.sprite(ctx, assets.crate, 160, 100, 40, { sy: open ? 0.8 : 1 });
    if (open) {
      const k = Math.min(1, (s.since - RESULT) / 10);
      D.sprite(ctx, assets.gem, 160, 70 - k * 14, 22);
      D.text(ctx, '보석 획득', 214, 56, { size: 10, color: D.C.white, bg: D.C.info, align: 'center' });
    }
    // 버튼
    const down = acking ? 3 : 0;
    ctx.fillStyle = 'rgba(27,31,39,0.35)'; D.roundRect(ctx, BTN.x - BTN.w / 2, BTN.y - BTN.h / 2 + 3, BTN.w, BTN.h, 8); ctx.fill();
    ctx.fillStyle = acking ? '#c47f00' : D.C.accent; D.roundRect(ctx, BTN.x - BTN.w / 2, BTN.y - BTN.h / 2 + down, BTN.w, BTN.h, 8); ctx.fill();
    D.text(ctx, '상자 열기', BTN.x, BTN.y + down, { size: 12, color: D.C.ink, align: 'center', weight: 800 });
    cursor(ctx, BTN.x + 30, BTN.y + 2 + (s.since < 6 ? 2 : 0));
    D.particles(ctx, s.parts);
    if (acking) {
      speaker(ctx, 234, 132, 1 - s.since / 12);
      D.text(ctx, '딸깍', 262, 132, { size: 10, color: D.C.ink });
    }
    // 기다리는 동안
    const waiting = s.since < RESULT;
    if (waiting && !params.immediate) D.text(ctx, '눌린 건가?', 52, 140, { size: 10, color: D.C.white, bg: MUTED, align: 'center' });
    // 수치
    card(ctx, 8, 26, 116, 36);
    const firstMs = params.immediate ? 0 : ms(RESULT);
    D.text(ctx, `첫 반응 ${firstMs}ms`, 14, 37, { size: 10, color: params.immediate ? D.C.on : D.C.off });
    D.text(ctx, `결과 ${ms(RESULT)}ms`, 14, 52, { size: 10, color: D.C.ink });
    if (s.since < RESULT + 40) D.text(ctx, `누른 뒤 ${ms(Math.min(s.since, RESULT))}ms`, 312, 30, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'right' });
    D.text(ctx, 'GIF는 소리를 담을 수 없어 아이콘으로 표시', 312, 172, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'right' });
  },
};
