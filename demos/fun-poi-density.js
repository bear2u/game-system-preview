import { maxGap, stepBoredom } from '../src/core/fun-b.js';
import * as D from '../src/engine/draw.js';
import { tag } from '../src/engine/fun-b-ui.js';

const X0 = 16, LEN = 288;
const ROAD = 112;
const SPEED = 1.25;
const RATE = SPEED / 100;  // 볼거리 없이 100px를 걸으면 지루함 100%
const ICONS = ['gem', 'crate', 'tree', 'npc', 'blob', 'tower'];
const H = { gem: 16, crate: 18, tree: 30, npc: 26, blob: 16, tower: 40 };
const roadY = (x) => ROAD + Math.sin(x * 0.03) * 6;

export default {
  id: 'fun-poi-density',
  keys: [],
  frames: Math.ceil(LEN / SPEED) + 30,
  variants: [
    { label: 'OFF', sub: '볼거리 6개가 앞쪽에 몰림', params: { pois: [24, 44, 64, 84, 104, 276] } },
    { label: 'ON', sub: '같은 6개를 고르게 띄움', params: { pois: [30, 76, 122, 168, 214, 260] } },
  ],
  init: ({ params }) => ({ d: 0, bored: 0, boredFrames: 0, seen: 0, popups: [], f: 0, gap: maxGap(params.pois, LEN) }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (s.d >= LEN) return;
    s.d = Math.min(LEN, s.d + SPEED);
    const hit = params.pois.findIndex((p) => p > s.d - SPEED && p <= s.d);
    s.bored = stepBoredom(s.bored, hit >= 0, RATE);
    if (hit >= 0) { s.seen++; D.popup(s, '오!', X0 + s.d, roadY(X0 + s.d) - 30, D.C.on, 24); }
    if (s.bored >= 1) { if (s.boredFrames === 0) D.popup(s, '지루해…', X0 + s.d, roadY(X0 + s.d) - 30, D.C.off, 40); s.boredFrames++; }
  },
  trace: (s) => ({ d: Math.round(s.d), b: +s.bored.toFixed(2), bf: s.boredFrames }),
  draw(ctx, s, { assets, params }) {
    ctx.fillStyle = '#a8dcb6'; ctx.fillRect(0, 0, 320, 180);
    // 길
    ctx.strokeStyle = '#e6d3a3'; ctx.lineWidth = 10; ctx.beginPath();
    for (let x = X0; x <= X0 + LEN; x += 4) (x === X0 ? ctx.moveTo(x, roadY(x)) : ctx.lineTo(x, roadY(x)));
    ctx.stroke();
    // 지나온 길
    ctx.strokeStyle = s.bored >= 1 ? 'rgba(229,72,77,0.5)' : 'rgba(62,99,221,0.35)'; ctx.lineWidth = 4; ctx.beginPath();
    for (let x = X0; x <= X0 + s.d; x += 2) (x === X0 ? ctx.moveTo(x, roadY(x)) : ctx.lineTo(x, roadY(x)));
    ctx.stroke(); ctx.lineWidth = 1;
    // 가장 긴 빈 구간
    const xs = [0, ...params.pois, LEN];
    let a = 0;
    for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] === s.gap) a = xs[i - 1];
    ctx.fillStyle = s.gap > 100 ? D.C.off : D.C.on;
    ctx.fillRect(X0 + a, 146, s.gap, 3);
    D.text(ctx, `가장 긴 빈 구간 ${s.gap}px`, Math.min(250, Math.max(70, X0 + a + s.gap / 2)), 156, { size: 9, color: D.C.white, bg: s.gap > 100 ? D.C.off : D.C.on, align: 'center' });
    // 볼거리
    params.pois.forEach((p, i) => {
      const x = X0 + p, passed = p <= s.d;
      D.sprite(ctx, assets[ICONS[i]], x, roadY(x) - 8, H[ICONS[i]], { alpha: passed ? 1 : 0.75 });
      if (passed) { ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, roadY(x) - 8 - H[ICONS[i]] / 2, H[ICONS[i]] / 2 + 4, 0, 7); ctx.stroke(); ctx.lineWidth = 1; }
    });
    const hx = X0 + s.d;
    D.sprite(ctx, assets.hero, hx, roadY(hx) + 6, 24);
    // 지루함 막대
    D.text(ctx, '지루함', 16, 170, { size: 9 });
    D.bar(ctx, 52, 166, 130, 8, s.bored, s.bored >= 1 ? D.C.off : D.C.accent);
    D.text(ctx, `지루한 시간 ${(s.boredFrames / 60).toFixed(1)}초`, 312, 170, { size: 9, color: D.C.white, bg: s.boredFrames ? D.C.off : D.C.on, align: 'right' });
    tag(ctx, 320, '가상 플레이어 (시뮬레이션)', 32);
    D.drawPopups(ctx, s);
  },
};
