import { scheduleAt, daylight } from '../src/core/fun-c.js';
import * as D from '../src/engine/draw.js';
import { card, ground, dot } from '../src/engine/fun-c-ui.js';

const GROUND = 140;
const START_H = 5;
const FPH = 10; // 1시간 = 13프레임 (빨리 감기)
const SPEED = 8;
const LAMP_X = 160;
const HOUSES = [{ x: 214, w: 44 }, { x: 266, w: 44 }];
const PLACES = { home1: 236, home2: 288, stall1: 42, stall2: 84, stall3: 120, lamp: LAMP_X + 10 };
const NPCS = [
  { color: '#e5484d', schedule: [{ from: 7, to: 17, place: 'stall1' }, { from: 17, to: 7, place: 'home1' }] },
  { color: '#3e63dd', schedule: [{ from: 8, to: 18, place: 'stall2' }, { from: 18, to: 8, place: 'home2' }] },
  { color: '#ffb224', schedule: [{ from: 9, to: 17, place: 'stall3' }, { from: 17, to: 19, place: 'lamp' }, { from: 19, to: 9, place: 'home2' }] },
];
const hourAt = (f) => START_H + f / FPH;
const clock = (h) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.floor((h % 1) * 6) * 10).padStart(2, '0')}`;

export default {
  id: 'fun-day-night',
  keys: [],
  frames: 230,
  variants: [
    { label: 'OFF', sub: '늘 한낮, 주민은 제자리', params: { rhythm: false } },
    { label: 'ON', sub: '시각에 따라 하늘과 일과가 바뀜', params: { rhythm: true } },
  ],
  init: ({ params }) => ({
    hour: params.rhythm ? START_H : 12,
    lamp: false,
    npcs: NPCS.map((n, i) => ({ ...n, x: params.rhythm ? PLACES[scheduleAt(n.schedule, START_H).place] : PLACES[`stall${i + 1}`], dir: 1, home: params.rhythm, t: i * 20 })),
  }),
  update(s, inp, { frame, params }) {
    if (!params.rhythm) {
      // 시간이 흐르지 않는 마을: 같은 자리에서 왔다 갔다만 한다
      for (const n of s.npcs) { n.t++; n.x += Math.sin(n.t / 20) * 0.3; }
      return;
    }
    s.hour = hourAt(frame);
    for (const n of s.npcs) {
      const plan = scheduleAt(n.schedule, s.hour);
      const tx = PLACES[plan.place];
      const d = tx - n.x;
      if (Math.abs(d) > SPEED) { n.x += Math.sign(d) * SPEED; n.dir = Math.sign(d); }
      else n.x = tx;
      n.home = plan.place.startsWith('home') && Math.abs(d) <= SPEED;
      if (plan.place === 'lamp' && Math.abs(d) <= SPEED && !s.lamp) { s.lamp = true; D.popup(s, '가로등 켬', LAMP_X, 78, D.C.accent, 40); }
    }
    const h24 = s.hour % 24;
    if (h24 >= 6 && h24 < 17) s.lamp = false;
  },
  trace: (s) => `${clock(s.hour)} ${s.npcs.map((n) => Math.round(n.x)).join(',')} lamp=${s.lamp}`,
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    // 하늘 어둡기: 계단식 6단계 (GIF 용량을 위해 매 프레임 바꾸지 않는다)
    const dark = 1 - Math.round(daylight(s.hour) * 5) / 5;
    if (dark > 0) {
      ctx.fillStyle = `rgba(16,22,58,${(dark * 0.72).toFixed(2)})`;
      ctx.fillRect(0, 0, D.PANEL_W, D.PANEL_H);
      if (dark >= 0.8) { ctx.fillStyle = '#fff6c2'; for (const [x, y] of [[40, 40], [96, 30], [150, 48], [208, 36], [290, 52], [252, 26]]) ctx.fillRect(x, y, 2, 2); }
    }
    ground(ctx, GROUND);
    // 시장 좌판
    ctx.fillStyle = '#8a5a3b'; ctx.fillRect(22, 108, 4, 32); ctx.fillRect(134, 108, 4, 32);
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#fff' : D.C.off; ctx.fillRect(18 + i * 21, 98, 21, 12); }
    ctx.fillStyle = '#c99a6b'; ctx.fillRect(22, 122, 116, 6);
    D.text(ctx, '시장', 80, 90, { size: 9, align: 'center', color: D.C.white, bg: 'rgba(27,31,39,0.6)' });
    // 가로등
    ctx.fillStyle = '#4a4f5c'; ctx.fillRect(LAMP_X - 2, 96, 4, 44); ctx.fillRect(LAMP_X - 6, 92, 12, 6);
    if (s.lamp) {
      ctx.fillStyle = 'rgba(255,214,102,0.35)'; ctx.beginPath(); ctx.arc(LAMP_X, 100, 22, 0, 7); ctx.fill();
      dot(ctx, LAMP_X, 100, 5, '#ffd34d');
    } else dot(ctx, LAMP_X, 100, 4, '#c9cfdb');
    // 집: 안에 주민이 있고 어두우면 창에 불이 켜진다
    HOUSES.forEach((h, i) => {
      ctx.fillStyle = '#d8c3a5'; ctx.fillRect(h.x, 104, h.w, 36);
      ctx.fillStyle = '#9b4d3a'; ctx.beginPath(); ctx.moveTo(h.x - 4, 106); ctx.lineTo(h.x + h.w / 2, 84); ctx.lineTo(h.x + h.w + 4, 106); ctx.fill();
      const inside = s.npcs.filter((n) => n.home && Math.abs(n.x - PLACES[`home${i + 1}`]) < 2).length;
      ctx.fillStyle = inside && dark >= 0.4 ? '#ffd34d' : '#5b6b80';
      ctx.fillRect(h.x + 6, 112, 12, 10); ctx.fillRect(h.x + h.w - 18, 112, 12, 10);
      ctx.fillStyle = '#6b4329'; ctx.fillRect(h.x + h.w / 2 - 5, 124, 10, 16);
    });
    // 주민 (집 안에 들어가면 그리지 않는다)
    for (const n of s.npcs) {
      if (n.home && params.rhythm) continue;
      D.sprite(ctx, assets.npc, n.x, GROUND + 1, 32, { flip: n.dir < 0 });
      dot(ctx, n.x, GROUND - 38, 4, n.color);
    }
    // 시계와 위치 집계
    card(ctx, 8, 24, 132, 40);
    const atMarket = s.npcs.filter((n) => n.x < 140).length;
    const atHome = s.npcs.filter((n) => n.home && params.rhythm).length;
    D.text(ctx, params.rhythm ? `시각 ${clock(s.hour)}` : '시각 12:00 (멈춤)', 14, 35, { size: 11, weight: 800, color: params.rhythm ? D.C.info : D.C.off });
    D.text(ctx, `시장 ${atMarket}명 · 집 ${atHome}명`, 14, 52, { size: 10 });
    // 하루 막대
    const bx = 150, bw = 160;
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; D.roundRect(ctx, bx - 4, 24, bw + 8, 20, 4); ctx.fill();
    for (let h = 0; h < 24; h++) { const l = daylight(h + 0.5); ctx.fillStyle = `rgb(${Math.round(30 + 113 * l)},${Math.round(40 + 171 * l)},${Math.round(90 + 165 * l)})`; ctx.fillRect(bx + (h / 24) * bw, 28, bw / 24 + 0.5, 8); }
    const mx = bx + ((s.hour % 24) / 24) * bw;
    ctx.fillStyle = params.rhythm ? D.C.ink : D.C.off; ctx.fillRect(mx - 1, 25, 3, 14);
    D.text(ctx, '0시', bx, 41, { size: 7, color: D.C.ink });
    D.text(ctx, '24시', bx + bw, 41, { size: 7, color: D.C.ink, align: 'right' });
    D.drawPopups(ctx, s);
  },
};
