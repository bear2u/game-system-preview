import * as D from '../src/engine/draw.js';
import { visitOrder } from '../src/core/fun-a.js';
import { ground, tag } from '../src/engine/fun-a-ui.js';

const GROUND = 140;
const START = 156, WALK = 2.5, CHECK = 14;
// 똑같이 생긴 상자 6개 중 하나(맨 왼쪽)만 열 수 있다
const KEY_X = 36;
const PROPS = [KEY_X, 80, 122, 196, 240, 284].map((x) => ({ x, interactive: x === KEY_X }));
const standX = (p, hx) => p.x + (p.x < hx ? 18 : -18);

export default {
  id: 'fun-signal',
  keys: [],
  frames: 300,
  variants: [
    { label: 'OFF', sub: '신호 없음: 열 수 있는 상자도 똑같이 보임', params: { signal: false } },
    { label: 'ON', sub: '열 수 있는 상자만 은은하게 빛남', params: { signal: true } },
  ],
  init: ({ params }) => ({ hx: START, face: 1, queue: visitOrder(PROPS, START, params.signal), mode: 'walk', t: 0, checked: [], foundAt: null, f: 0, popups: [] }),
  update(s, inp, { frame }) {
    s.f = frame; s.t++;
    const cur = s.queue[0];
    if (s.mode === 'walk' && cur) {
      const to = standX(cur, s.hx);
      s.face = Math.sign(cur.x - s.hx) || s.face;
      s.hx += Math.max(-WALK, Math.min(WALK, to - s.hx));
      if (Math.abs(s.hx - to) < 0.01) { s.mode = 'check'; s.t = 0; }
    } else if (s.mode === 'check' && s.t === CHECK) {
      s.checked.push(cur.x);
      if (cur.interactive) { s.mode = 'found'; s.foundAt = frame; s.t = 0; D.popup(s, '열 수 있는 상자!', Math.max(cur.x, 56), 80, D.C.on, 60); }
      else { D.popup(s, '그냥 상자', cur.x, 96, '#6b7280', 18); s.queue.shift(); s.mode = 'walk'; }
    }
  },
  trace: (s) => ({ x: s.hx, checked: s.checked.length, found: s.foundAt }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { hills: false, pit: false });
    ctx.fillStyle = 'rgba(24,28,48,0.55)'; ctx.fillRect(0, 0, 320, GROUND);
    ground(ctx, 320, GROUND);
    for (const p of PROPS) {
      if (params.signal && p.interactive) {
        const k = 0.5 + 0.5 * Math.sin(s.f * 0.12);
        const g = ctx.createRadialGradient(p.x, GROUND - 12, 6, p.x, GROUND - 12, 38);
        g.addColorStop(0, `rgba(255,220,100,${0.7 + 0.3 * k})`); g.addColorStop(1, 'rgba(255,220,100,0)');
        ctx.fillStyle = g; ctx.fillRect(p.x - 40, GROUND - 52, 80, 52);
        ctx.fillStyle = '#fff3b0';
        for (let i = 0; i < 3; i++) { const t = (s.f * 0.6 + i * 13) % 40; ctx.fillRect(p.x - 12 + i * 12, GROUND - 22 - t * 0.6, 2, 2); }
      }
      const seen = s.checked.includes(p.x) && !p.interactive;
      D.sprite(ctx, assets.crate, p.x, GROUND + 1, 24, { alpha: seen ? 0.45 : 1 });
    }
    if (s.mode === 'found') {
      const k = Math.min(1, s.t / 20);
      D.sprite(ctx, assets.gem, KEY_X, GROUND - 28 - k * 18, 18);
    }
    D.sprite(ctx, assets.hero, s.hx, GROUND + 1, 38, { flip: s.face < 0 });
    if (s.mode === 'check') D.text(ctx, '조사 중…', s.hx, GROUND - 50, { size: 9, align: 'center', color: D.C.white, bg: 'rgba(27,31,39,0.7)' });
    tag(ctx, 320, '가상 플레이어: 빛나는 것부터, 없으면 가까운 것부터');
    const t = s.foundAt !== null ? ` · 찾음 ${(s.foundAt / 60).toFixed(1)}초` : '';
    D.text(ctx, `조사한 상자 ${s.checked.length}개${t}`, 8, 164, { size: 10, color: D.C.white, bg: params.signal ? D.C.on : D.C.off });
    D.drawPopups(ctx, s);
  },
};
