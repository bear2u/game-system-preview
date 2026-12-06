import { createOptimisticList } from '../src/core/resp.js';
import * as D from '../src/engine/draw.js';
import { card, simTag, spinner } from '../src/engine/resp-ui.js';

const KEY = '클릭';
const LAT = 30; // 서버 왕복 0.5초 (시뮬레이션)
const SHOP = [
  { id: 'gem', name: '보석', price: 50 },
  { id: 'crate', name: '상자', price: 80 },
  { id: 'tree', name: '묘목', price: 120, soldOut: true }, // 다른 플레이어가 먼저 사 감
];
const BUYS = [{ f: 20, i: 0 }, { f: 75, i: 1 }, { f: 130, i: 2 }];
const START_GOLD = 300;
const row = (i) => 66 + i * 36;
const slot = (i) => ({ x: 176 + (i % 2) * 66, y: 60 + Math.floor(i / 2) * 46 });

export default {
  id: 'resp-optimistic',
  keys: [KEY],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '서버 답을 받은 뒤 인벤토리에 표시', params: { optimistic: false } },
    { label: 'ON', sub: '누르자마자 표시, 거절되면 되돌림', params: { optimistic: true } },
  ],
  input: (f) => ({ [KEY]: BUYS.some((b) => f >= b.f && f < b.f + 6) }),
  init: ({ params }) => ({ list: createOptimisticList(params), gold: START_GOLD, server: START_GOLD, inflight: [], prev: false, cursor: 0, f: 0, shownAt: {} }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    const pressed = inp[KEY] && !s.prev;
    s.prev = inp[KEY];
    const buy = BUYS.find((b) => frame >= b.f - 14 && frame <= b.f);
    if (buy) s.cursor = buy.i;
    if (pressed) {
      const item = SHOP[s.cursor];
      s.list.request(item.id);
      s.inflight.push({ item, at: frame });
      if (params.optimistic) s.gold -= item.price;
    }
    for (const r of s.inflight.filter((r) => frame - r.at === LAT)) {
      const ok = !r.item.soldOut && s.server >= r.item.price;
      if (ok) s.server -= r.item.price;
      s.list.resolve(r.item.id, ok);
      s.gold = s.server;
      if (!ok) D.popup(s, params.optimistic ? '서버: 품절 → 조용히 되돌림' : '구매 실패: 품절', 238, 162, D.C.off, 60);
    }
    s.inflight = s.inflight.filter((r) => frame - r.at < LAT);
    for (const it of s.list.items) {
      if (s.shownAt[it.id] === undefined) {
        const r = s.inflight.find((x) => x.item.id === it.id);
        const wait = r ? frame - r.at : LAT;
        s.shownAt[it.id] = wait;
        D.popup(s, `누른 뒤 ${Math.round((wait * 1000) / 60)}ms에 보임`, 238, 162, wait ? D.C.off : D.C.on, 28);
      }
    }
  },
  trace: (s) => s.list.items.map((i) => `${i.id}:${i.status}`).join(' '),
  draw(ctx, s, { assets }) {
    D.background(ctx, { hills: false, pit: false });
    simTag(ctx, `서버 응답 ${LAT * 1000 / 60}ms (시뮬레이션)`);
    // 상점
    card(ctx, 8, 40, 148, 132);
    D.text(ctx, `상점 · 골드 ${s.gold}`, 16, 52, { size: 10, weight: 800 });
    const busy = s.inflight.length > 0;
    SHOP.forEach((it, i) => {
      const y = row(i);
      D.sprite(ctx, assets[it.id], 28, y + 12, 24);
      D.text(ctx, `${it.name} ${it.price}`, 46, y, { size: 10 });
      const waitingHere = busy && s.inflight.some((r) => r.item === it);
      ctx.fillStyle = waitingHere ? '#c9cfdb' : D.C.accent;
      D.roundRect(ctx, 104, y - 9, 44, 20, 5); ctx.fill();
      if (waitingHere && !s.list.items.some((x) => x.id === it.id)) spinner(ctx, 126, y + 1, s.f, 5, '#5b616e');
      else D.text(ctx, '구매', 126, y + 1, { size: 10, align: 'center' });
    });
    const cy = row(s.cursor);
    ctx.fillStyle = D.C.white; ctx.strokeStyle = D.C.ink;
    ctx.beginPath(); ctx.moveTo(136, cy + 2); ctx.lineTo(136, cy + 16); ctx.lineTo(140, cy + 12); ctx.lineTo(146, cy + 18); ctx.lineTo(148, cy + 16); ctx.lineTo(143, cy + 10); ctx.lineTo(148, cy + 10); ctx.closePath(); ctx.fill(); ctx.stroke();
    // 인벤토리
    card(ctx, 164, 40, 148, 132);
    D.text(ctx, '인벤토리', 172, 52, { size: 10, weight: 800 });
    for (let i = 0; i < 4; i++) {
      const p = slot(i);
      ctx.strokeStyle = '#d9dde4'; D.roundRect(ctx, p.x, p.y, 60, 40, 6); ctx.stroke();
    }
    s.list.items.forEach((it, i) => {
      const p = slot(i);
      const pending = it.status === 'pending';
      D.sprite(ctx, assets[it.id], p.x + 30, p.y + 36, 26, { alpha: pending ? 0.55 : 1 });
      if (pending) D.text(ctx, '확인 중', p.x + 46, p.y + 8, { size: 8, color: D.C.white, bg: '#5b616e', align: 'center' });
    });
    D.drawPopups(ctx, s);
  },
};
