import { createShop, handlePurchase } from '../src/core/net-c.js';
import * as D from '../src/engine/draw.js';
import { tag, card, mono } from '../src/engine/net-c-ui.js';

// 같은 네트워크 사건표를 두 패널에 똑같이 쓴다
const LAT = 18; // 편도 18프레임(300ms)
const TIMEOUT = 54; // 응답이 이만큼 안 오면 다시 보낸다
export const IDEM = { firstSend: 24, tries: 3, lostReplies: [0, 1] }; // 1·2번째 응답은 도중에 사라짐
const CLIENT_X = 52, SERVER_X = 262, LANE_Y = 92;

export default {
  id: 'net-idempotent',
  keys: ['구매'],
  frames: 230,
  variants: [
    { label: 'OFF', sub: '서버가 요청 번호를 보지 않음', params: { idempotent: false } },
    { label: 'ON', sub: '같은 요청 번호면 처음 결과를 다시 보냄', params: { idempotent: true } },
  ],
  input: (f) => ({ 구매: f >= IDEM.firstSend && f < IDEM.firstSend + 6 }),
  init: ({ params }) => ({
    shop: createShop({ gold: 500, price: 100, idempotent: params.idempotent }),
    packets: [], tries: 0, nextSend: IDEM.firstSend, waiting: false, sentAt: 0,
    log: [], done: false, prev: false,
  }),
  update(s, inp, { frame }) {
    const pressed = inp.구매 && !s.prev;
    s.prev = !!inp.구매;
    const send = () => {
      const n = s.tries++;
      s.packets.push({ kind: 'req', n, t0: frame, t1: frame + LAT });
      s.waiting = true; s.sentAt = frame;
      if (n > 0) D.popup(s, `응답 없음 → 재시도 ${n}`, CLIENT_X + 50, LANE_Y - 16, D.C.accent, 40);
    };
    if (pressed) send();
    if (s.waiting && !s.done && frame - s.sentAt >= TIMEOUT && s.tries < IDEM.tries) send();
    for (const p of s.packets) {
      if (p.arrived || frame < p.t1) continue;
      p.arrived = true;
      if (p.kind === 'req') {
        const res = handlePurchase(s.shop, { key: '구매#7' });
        s.log.push(res.replayed ? '이미 처리함 → 저장된 결과' : `차감 -100 → ${res.gold}`);
        const lost = IDEM.lostReplies.includes(p.n);
        s.packets.push({ kind: 'res', n: p.n, t0: frame, t1: frame + LAT, lost, res });
      } else if (!p.lost) {
        s.done = true; s.waiting = false;
        D.popup(s, `구매 완료 · 금화 ${p.res.gold}`, CLIENT_X + 50, LANE_Y - 16, p.res.gold === 400 ? D.C.on : D.C.off, 80);
      }
    }
  },
  trace: (s) => ({ gold: s.shop.gold, items: s.shop.items, tries: s.tries, log: s.log.length }),
  draw(ctx, s, { assets, frame }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: 140, w: D.PANEL_W, h: 40 }]);
    tag(ctx, '응답 2번 분실 · 자동 재시도 (시뮬레이션)', 30);
    D.sprite(ctx, assets.hero, CLIENT_X - 18, 141, 40);
    D.text(ctx, '내 게임', CLIENT_X - 18, 152, { size: 9, color: D.C.white, bg: D.C.ink, align: 'center' });
    D.sprite(ctx, assets.tower, SERVER_X + 22, 141, 64);
    D.text(ctx, '서버', SERVER_X + 22, 152, { size: 9, color: D.C.white, bg: D.C.info, align: 'center' });
    // 선로
    ctx.strokeStyle = 'rgba(27,31,39,0.25)'; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(CLIENT_X, LANE_Y); ctx.lineTo(SERVER_X, LANE_Y); ctx.stroke(); ctx.setLineDash([]);
    for (const p of s.packets) {
      if (frame < p.t0) continue;
      const k = Math.min(1, (frame - p.t0) / (p.t1 - p.t0));
      const [from, to] = p.kind === 'req' ? [CLIENT_X, SERVER_X] : [SERVER_X, CLIENT_X];
      const y = LANE_Y + (p.kind === 'req' ? -7 : 7);
      if (p.lost && k >= 0.5) {
        const mx = (from + to) / 2;
        if (frame - p.t0 < LAT + 30) { D.text(ctx, 'X 응답 분실', mx, y + 8, { size: 8, color: D.C.white, bg: D.C.off, align: 'center' }); }
        continue;
      }
      if (k >= 1) continue;
      const x = from + (to - from) * k;
      D.text(ctx, p.kind === 'req' ? `구매#7` : '결과', x, y, { size: 8, color: D.C.white, bg: p.kind === 'req' ? D.C.info : D.C.ink, align: 'center' });
    }
    // 서버 장부
    const cx = 168, cy = 36;
    card(ctx, cx, cy, 148, 40);
    D.text(ctx, `서버 장부: 금화 ${s.shop.gold} · 보석 ${s.shop.items}개`, cx + 5, cy + 9, { size: 9, color: s.shop.items > 1 ? D.C.off : D.C.ink });
    s.log.slice(-2).forEach((l, i) => mono(ctx, `${s.log.length - Math.min(2, s.log.length) + i + 1}. ${l}`, cx + 5, cy + 22 + i * 11, { size: 8, color: l.startsWith('이미') ? D.C.on : D.C.ink }));
    // 내 화면의 금화
    card(ctx, 4, 36, 104, 22);
    D.text(ctx, `보낸 요청 ${s.tries}번 (같은 #7)`, 9, 47, { size: 9 });
    if (s.done) D.text(ctx, s.shop.items > 1 ? `한 번 눌렀는데 ${s.shop.items}번 결제` : '한 번 눌러 한 번 결제', D.PANEL_W / 2, 124, { size: 10, color: D.C.white, bg: s.shop.items > 1 ? D.C.off : D.C.on, align: 'center' });
    D.drawPopups(ctx, s);
  },
};
