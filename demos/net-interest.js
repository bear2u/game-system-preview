import { relevantTo, encodeSnapshot } from '../src/core/net-a.js';
import { createChannel } from '../src/core/net.js';
import * as D from '../src/engine/draw.js';
import { simTag } from '../src/engine/net-a-ui.js';

const EVERY = 6; // 10Hz
const RADIUS = 62;
const AREA = { x0: 14, x1: 306, y0: 44, y1: 140 };

const ENTITIES = (() => {
  const r = D.rng(8);
  return Array.from({ length: 48 }, (_, i) => ({ id: i + 1, x: Math.round(AREA.x0 + r() * (AREA.x1 - AREA.x0)), y: Math.round(AREA.y0 + r() * (AREA.y1 - AREA.y0)), hp: 100 }));
})();
const playerAt = (f) => ({ x: 40 + Math.min(240, f * 1.3), y: 92 + 26 * Math.sin(f * 0.04) });

export default {
  id: 'net-interest',
  keys: [],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '모든 엔티티를 모두에게 보냄', params: { interest: false } },
    { label: 'ON', sub: '내 주변 반경 안의 엔티티만 보냄', params: { interest: true } },
  ],
  input: () => ({}),
  init: () => ({ down: createChannel({ latency: 7 }), known: new Set(), lastBytes: 0, total: 0, sent: 0, f: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (frame % EVERY === 0) {
      const me = playerAt(frame);
      const list = params.interest ? relevantTo(ENTITIES, me, RADIUS) : ENTITIES;
      const bytes = encodeSnapshot(list);
      s.down.send({ ids: list.map((e) => e.id), size: bytes.length });
      s.total += bytes.length; s.sent++;
    }
    for (const m of s.down.tick()) { s.known = new Set(m.ids); s.lastBytes = m.size; }
  },
  trace: (s) => ({ known: s.known.size, last: s.lastBytes, avg: Math.round(s.total / Math.max(1, s.sent)) }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { hills: false, pit: false });
    ctx.fillStyle = 'rgba(108,192,74,0.35)';
    D.roundRect(ctx, AREA.x0 - 8, AREA.y0 - 8, AREA.x1 - AREA.x0 + 16, AREA.y1 - AREA.y0 + 16, 8); ctx.fill();
    simTag(ctx, '편도 100ms · 10Hz (시뮬레이션)', 30);
    D.text(ctx, '빈 원: 안 보낸 엔티티', 8, 30, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.65)' });
    const me = playerAt(s.f);
    if (params.interest) {
      ctx.strokeStyle = D.C.on; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(me.x, me.y, RADIUS, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
    }
    for (const e of ENTITIES) {
      const known = s.known.has(e.id);
      ctx.beginPath(); ctx.arc(e.x, e.y, 4, 0, Math.PI * 2);
      if (known) { ctx.fillStyle = params.interest ? D.C.on : D.C.off; ctx.fill(); }
      else { ctx.strokeStyle = 'rgba(27,31,39,0.35)'; ctx.stroke(); }
    }
    D.sprite(ctx, assets.hero, me.x, me.y + 10, 24);
    const perSec = (s.lastBytes * 10) / 1024;
    D.text(ctx, `받은 엔티티 ${s.known.size}/${ENTITIES.length}개 · 업데이트 ${s.lastBytes}B · 초당 ${perSec.toFixed(2)}KB`, 8, 168, { size: 10, color: D.C.white, bg: params.interest ? D.C.on : D.C.off });
  },
};
