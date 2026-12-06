import { allocate, createPipe } from '../src/core/net-b.js';
import * as D from '../src/engine/draw.js';
import { tag, ms, sec } from '../src/engine/net-b-ui.js';

const TICK = 6; // 10Hz
const BUDGET = 80; // 틱당 80바이트 = 초당 800바이트 (회선도 같은 양만 흘려보냄)
const GROUND = 86;
const KCOL = { pos: '#3e63dd', chat: '#8e4ec6', inv: '#f76b15' };
const KNAME = { pos: '위치', chat: '채팅', inv: '인벤토리' };
export const BW = { tick: TICK, budget: BUDGET, invTick: 6, invBytes: 600, posBytes: 48, chatTicks: [3, 22], chatBytes: 30 };
const heroX = (f) => 160 + 110 * Math.sin(f * 0.035);

// 틱 t에 새로 생기는 메시지
function fresh(t) {
  const out = [{ id: `pos${t}`, kind: 'pos', prio: 3, bytes: BW.posBytes, at: t, x: heroX(t * TICK) }];
  if (BW.chatTicks.includes(t)) out.push({ id: `chat${t}`, kind: 'chat', prio: 2, bytes: BW.chatBytes, at: t });
  if (t === BW.invTick) out.push({ id: 'inv', kind: 'inv', prio: 1, bytes: BW.invBytes, at: t });
  return out;
}

export default {
  id: 'net-bandwidth-budget',
  keys: [],
  frames: 222,
  variants: [
    { label: 'OFF', sub: '생기는 대로 전부 보냄', params: { budget: false } },
    { label: 'ON', sub: '틱당 80B 예산, 위치 먼저', params: { budget: true } },
  ],
  input: () => ({}),
  init: () => ({ pipe: createPipe(BUDGET), outbox: [], hist: [], shown: { x: heroX(0), at: 0 }, delay: 0, maxDelay: 0, over: 0, invDone: null, f: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (frame % TICK !== 0) return;
    const t = frame / TICK;
    let send;
    if (params.budget) {
      const r = allocate([...s.outbox, ...fresh(t)], BUDGET);
      send = r.sent; s.outbox = r.queue;
    } else send = fresh(t).map((m) => ({ ...m, last: true }));
    for (const m of send) s.pipe.push(m);
    const bytes = { pos: 0, chat: 0, inv: 0 };
    for (const m of send) bytes[m.kind] += m.bytes;
    const total = bytes.pos + bytes.chat + bytes.inv;
    if (total > BUDGET) s.over++;
    s.hist.push({ ...bytes, total });
    for (const m of s.pipe.tick()) {
      if (m.kind === 'pos' && m.at >= s.shown.at) s.shown = { x: m.x, at: m.at };
      if (m.kind === 'inv' && m.last && s.invDone === null) {
        s.invDone = t;
      }
    }
    s.delay = (t - s.shown.at + 1) * TICK; // 회선 한 틱 포함
    s.maxDelay = Math.max(s.maxDelay, s.delay);
  },
  trace: (s) => ({ f: s.f, delay: ms(s.delay), max: ms(s.maxDelay), over: s.over, backlog: s.pipe.backlog, inv: s.invDone }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { hills: false, pit: false });
    tag(ctx, '회선 초당 800B (시뮬레이션)', 30);
    // 받는 쪽 화면: 실제 위치(흐림)와 받은 위치
    ctx.fillStyle = D.C.grass; ctx.fillRect(0, GROUND, 320, 3);
    D.sprite(ctx, assets.hero, heroX(s.f), GROUND, 30, { alpha: 0.3 });
    D.sprite(ctx, assets.hero, s.shown.x, GROUND, 30);
    D.text(ctx, '받는 쪽 화면 (흐린 그림 = 실제 위치)', 8, 46, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.6)' });
    // 틱마다 보낸 양
    const base = 146, scale = 30 / BUDGET, x0 = 14, bw = 8;
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(x0 - 4, base - 46, 300, 50);
    s.hist.forEach((h, i) => {
      let y = base;
      for (const k of ['pos', 'chat', 'inv']) {
        const hgt = Math.min(h[k] * scale, y - (base - 42));
        if (hgt <= 0) continue;
        ctx.fillStyle = KCOL[k]; ctx.fillRect(x0 + i * bw, y - hgt, bw - 1, hgt); y -= hgt;
      }
      if (h.total > BUDGET * 1.4) D.text(ctx, `${h.total}B`, x0 + i * bw + 4, base - 38, { size: 8, color: D.C.white, bg: D.C.off, align: 'left' });
    });
    ctx.strokeStyle = D.C.off; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x0 - 4, base - BUDGET * scale); ctx.lineTo(x0 + 296, base - BUDGET * scale); ctx.stroke(); ctx.setLineDash([]);
    D.text(ctx, '예산 80B', 306, base - BUDGET * scale - 6, { size: 8, color: D.C.off, align: 'right' });
    ['pos', 'chat', 'inv'].forEach((k, i) => {
      ctx.fillStyle = KCOL[k]; ctx.fillRect(14 + i * 52, 152, 8, 8);
      D.text(ctx, KNAME[k], 25 + i * 52, 156, { size: 8, color: D.C.ink });
    });
    const bad = s.delay > 2 * TICK;
    D.text(ctx, `위치 지연 ${ms(s.delay)}ms · 최대 ${ms(s.maxDelay)}ms`, 8, 171, { size: 10, color: D.C.white, bg: bad ? D.C.off : s.maxDelay > 2 * TICK ? D.C.ink : D.C.on });
    if (s.invDone !== null) {
      D.text(ctx, `인벤토리 도착 ${sec((s.invDone - BW.invTick) * TICK)}초`, 312, 171, { size: 9, color: D.C.white, bg: KCOL.inv, align: 'right' });
    } else if (params.budget && s.outbox.some((m) => m.kind === 'inv')) {
      const left = s.outbox.find((m) => m.kind === 'inv').bytes;
      D.text(ctx, `인벤토리 남은 ${left}B`, 312, 171, { size: 9, color: D.C.white, bg: KCOL.inv, align: 'right' });
    } else if (!params.budget && s.pipe.backlog > 0) {
      D.text(ctx, `회선에 밀린 ${s.pipe.backlog}B`, 312, 171, { size: 9, color: D.C.white, bg: D.C.off, align: 'right' });
    }
    D.drawPopups(ctx, s);
  },
};
