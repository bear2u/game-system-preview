import { listView } from '../src/core/resp.js';
import * as D from '../src/engine/draw.js';
import { card, spinner } from '../src/engine/resp-ui.js';

const ARRIVE = [30, 50, 70, 90]; // 상품마다 서버에서 도착하는 프레임 (0.5~1.5초)
const ITEMS = [['gem', '푸른 보석', '120'], ['crate', '나무 상자', '40'], ['tree', '묘목', '75'], ['npc', '용병 고용', '300']];
const GREY = '#d9dde4', SHINE = '#eceff3';
const sec = (f) => (f / 60).toFixed(1);
const cell = (i) => ({ x: 16 + (i % 2) * 148, y: 46 + Math.floor(i / 2) * 56, w: 140, h: 50 });

export default {
  id: 'resp-skeleton',
  keys: [],
  frames: 140,
  variants: [
    { label: 'OFF', sub: '다 올 때까지 빈 화면 + 로딩 표시', params: { skeleton: false } },
    { label: 'ON', sub: '상품 카드 모양의 회색 틀을 먼저', params: { skeleton: true } },
  ],
  init: ({ params }) => ({ f: 0, view: listView(ARRIVE.map(() => false), params), frameShown: params.skeleton ? 0 : null, firstItem: null }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    s.view = listView(ARRIVE.map((a) => frame >= a), params);
    if (s.frameShown === null && s.view.slots.some((v) => v !== 'hidden')) s.frameShown = frame;
    if (s.firstItem === null && s.view.slots.includes('content')) s.firstItem = frame;
  },
  trace: (s) => s.view.slots.join(','),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { hills: false, pit: false });
    card(ctx, 8, 26, 304, 148);
    D.text(ctx, '상점', 20, 38, { size: 11, weight: 800 });
    D.text(ctx, `연 지 ${sec(s.f)}초`, 304, 38, { size: 9, color: '#5b616e', align: 'right' });
    if (s.view.spinner) {
      spinner(ctx, 160, 104, s.f, 10, '#5b616e');
      D.text(ctx, '불러오는 중...', 160, 128, { size: 10, color: '#5b616e', align: 'center' });
    }
    s.view.slots.forEach((v, i) => {
      const c = cell(i);
      if (v === 'hidden') return;
      ctx.strokeStyle = '#e3e6eb'; D.roundRect(ctx, c.x, c.y, c.w, c.h, 6); ctx.stroke();
      if (v === 'skeleton') {
        ctx.fillStyle = GREY;
        D.roundRect(ctx, c.x + 6, c.y + 6, 40, 40, 5); ctx.fill();
        D.roundRect(ctx, c.x + 54, c.y + 12, 70, 9, 4); ctx.fill();
        D.roundRect(ctx, c.x + 54, c.y + 30, 40, 9, 4); ctx.fill();
        // 반짝이는 띠 (단색)
        ctx.save(); D.roundRect(ctx, c.x, c.y, c.w, c.h, 6); ctx.clip();
        const bx = c.x - 30 + ((s.f * 4 + i * 20) % (c.w + 60));
        ctx.fillStyle = SHINE; ctx.globalAlpha = 0.7; ctx.fillRect(bx, c.y, 16, c.h);
        ctx.restore();
        return;
      }
      const [img, name, price] = ITEMS[i];
      D.sprite(ctx, assets[img], c.x + 26, c.y + 46, 38);
      D.text(ctx, name, c.x + 54, c.y + 17, { size: 10 });
      D.text(ctx, `${price} 골드`, c.x + 54, c.y + 35, { size: 9, color: '#b07500' });
    });
    const shown = s.frameShown === null ? '아직' : `${sec(s.frameShown)}초`;
    const first = s.firstItem === null ? '아직' : `${sec(s.firstItem)}초`;
    D.text(ctx, `틀이 보임 ${shown} · 첫 상품 ${first}`, 160, 166, { size: 10, color: D.C.white, bg: params.skeleton ? D.C.on : D.C.off, align: 'center' });
  },
};
