import { createContextHints } from '../src/core/ui-b.js';
import * as D from '../src/engine/draw.js';
import { card, stat } from '../src/engine/ui-b-draw.js';

const GROUND = 132;
const POOL = { x0: 110, x1: 200 };
const LADDER_X = 262;
const TOP = 70; // 사다리 위 발판
const SPEED = 1.3;
const HINTS = { water: '수영: 점프 연타', ladder: '사다리: ↑ 길게 누르기' };
const TUTORIAL = ['이동: ← →', '점프: 점프', '수영: 점프 연타', '사다리: ↑ 길게', '공격: 공격'];
const TUTORIAL_FRAMES = 56;
const SWIM_TAPS = [74, 90, 106, 122];

export default {
  id: 'ui-contextual-hint',
  keys: ['right', 'jump', 'up'],
  frames: 250,
  variants: [
    { label: 'OFF', sub: '시작할 때 조작법 5줄을 한 번에', params: { contextual: false } },
    { label: 'ON', sub: '그 상황이 처음 올 때 한 줄씩', params: { contextual: true } },
  ],
  input: (f) => ({
    right: f >= 6 && f < 186,
    jump: SWIM_TAPS.some((t) => f >= t && f < t + 4),
    up: f >= 186 && f < 236,
  }),
  init: () => ({ x: 30, y: GROUND, bob: 0, ctxName: 'ground', hints: createContextHints(HINTS, { duration: 70 }), hint: null, helped: 0, needed: 0, seen: new Set(), f: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (inp.right && s.x < LADDER_X) s.x = Math.min(LADDER_X, s.x + SPEED);
    const inWater = s.x > POOL.x0 + 6 && s.x < POOL.x1 - 6;
    if (inWater) {
      if (inp.jumpPressed) s.bob = -8;
      s.bob = Math.min(0, s.bob + 0.5);
      s.y = GROUND + 20 + s.bob;
    } else if (s.x >= LADDER_X - 4) {
      if (inp.up) s.y = Math.max(TOP, s.y - 1.3);
    } else s.y = GROUND;
    s.ctxName = inWater ? 'water' : s.x >= LADDER_X - 14 ? 'ladder' : 'ground';
    s.hint = params.contextual ? s.hints.step(s.ctxName) : null;
    // 새 상황에 처음 들어간 순간, 그 조작법이 화면에 보였나?
    if (HINTS[s.ctxName] && !s.seen.has(s.ctxName)) {
      s.seen.add(s.ctxName);
      s.needed++;
      const visible = params.contextual ? s.hint === HINTS[s.ctxName] : frame < TUTORIAL_FRAMES;
      if (visible) s.helped++;
      if (!visible) D.popup(s, '어떻게 하지?', Math.min(270, Math.max(60, s.x)), s.y - 60, D.C.off, 50);
    }
  },
  trace: (s) => ({ x: Math.round(s.x), ctx: s.ctxName, hint: s.hint, helped: `${s.helped}/${s.needed}` }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { hills: false, pit: false });
    // 땅, 웅덩이, 사다리
    ctx.fillStyle = D.C.dirt; ctx.fillRect(0, GROUND, 320, 48);
    ctx.fillStyle = D.C.grass; ctx.fillRect(0, GROUND, 320, 5);
    ctx.fillStyle = '#4a8fd6'; ctx.fillRect(POOL.x0, GROUND, POOL.x1 - POOL.x0, 40);
    ctx.fillStyle = '#7fb6ea'; ctx.fillRect(POOL.x0, GROUND, POOL.x1 - POOL.x0, 4);
    ctx.fillStyle = D.C.dirt; ctx.fillRect(240, TOP, 80, 8);
    ctx.fillStyle = D.C.grass; ctx.fillRect(240, TOP, 80, 3);
    ctx.strokeStyle = '#8a5a3b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(LADDER_X - 8, TOP); ctx.lineTo(LADDER_X - 8, GROUND); ctx.moveTo(LADDER_X + 8, TOP); ctx.lineTo(LADDER_X + 8, GROUND); ctx.stroke();
    ctx.lineWidth = 2;
    for (let y = TOP + 8; y < GROUND; y += 10) { ctx.beginPath(); ctx.moveTo(LADDER_X - 8, y); ctx.lineTo(LADDER_X + 8, y); ctx.stroke(); }
    ctx.lineWidth = 1;
    D.sprite(ctx, assets.hero, s.x, s.y + 1, 36);
    if (s.ctxName === 'water') { ctx.fillStyle = 'rgba(74,143,214,0.6)'; ctx.fillRect(POOL.x0, GROUND + 4, POOL.x1 - POOL.x0, 36); }
    // OFF: 시작할 때 조작법을 한꺼번에
    if (!params.contextual && s.f < TUTORIAL_FRAMES) {
      card(ctx, 70, 26, 180, 82, 'rgba(27,31,39,0.85)');
      TUTORIAL.forEach((t, i) => D.text(ctx, t, 160, 36 + i * 15, { size: 10, color: D.C.white, align: 'center' }));
    }
    // ON: 지금 상황에 필요한 한 줄
    if (s.hint) {
      const hx = Math.max(70, Math.min(250, s.x));
      D.text(ctx, s.hint, hx, Math.max(34, s.y - 60), { size: 11, color: D.C.ink, bg: D.C.accent, align: 'center' });
    }
    if (s.needed) stat(ctx, `필요한 순간 보인 안내 ${s.helped}/${s.needed}`, 8, 170, s.helped === s.needed);
    D.drawPopups(ctx, s);
  },
};
