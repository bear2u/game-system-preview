import * as D from '../src/engine/draw.js';
import { guessActions } from '../src/core/fun-a.js';
import { ground, tag } from '../src/engine/fun-a-ui.js';

const GROUND = 140;
const WALL = { x: 100, w: 30, h: 58, use: '오르기', done: '올라감' };
const BTN = { x: 190, use: '누르기', done: '문 열림' };
const GATE_X = 240, FLAG_X = 294;
const TRY = 18, GAP = 10, WALK = 1.8;

export default {
  id: 'fun-affordance',
  keys: [],
  frames: 280,
  variants: [
    { label: 'OFF', sub: '밋밋한 벽과 납작한 판: 모양으로 쓰임을 알 수 없음', params: { shape: false } },
    { label: 'ON', sub: '손잡이 홈 = 오르기, 볼록 버튼 = 누르기', params: { shape: true } },
  ],
  init: () => ({ hx: 24, hy: 0, mode: 'walk', target: WALL.x - 22, next: 'wall', t: 0, queue: [], obj: null, tries: 0, gate: 0, doneAt: null, f: 0, popups: [] }),
  update(s, inp, { frame, params }) {
    s.f = frame; s.t++;
    if (s.gate > 0 && s.gate < 1) s.gate = Math.min(1, s.gate + 0.05);
    if (s.mode === 'walk') {
      s.hx = Math.min(s.target, s.hx + WALK);
      if (s.hx >= s.target) {
        if (s.next === 'done') { s.mode = 'done'; s.doneAt = frame; D.popup(s, '도착', s.hx, 74, D.C.info, 40); return; }
        s.obj = s.next === 'wall' ? WALL : BTN;
        s.queue = guessActions(s.obj, params.shape);
        s.mode = 'try'; s.t = 0;
      }
    } else if (s.mode === 'try') {
      const act = s.queue[0];
      if (s.t === 1) { s.tries++; D.popup(s, `${act}?`, s.hx, GROUND - 52, '#6b7280', TRY - 1); }
      if (s.t === TRY) {
        if (act === s.obj.use) {
          D.popup(s, s.obj.done, s.hx, GROUND - 52, D.C.on, 30);
          if (s.obj === WALL) { s.mode = 'climb'; s.t = 0; } else { s.gate = 0.05; s.mode = 'walk'; s.target = FLAG_X - 12; s.next = 'done'; }
        } else { D.popup(s, `${act}: 안 됨`, s.hx, GROUND - 52, D.C.off, GAP + 2); s.queue.shift(); s.t = -GAP; }
      }
    } else if (s.mode === 'climb') {
      const k = Math.min(1, s.t / 26);
      s.hy = -WALL.h * Math.min(1, k * 1.3);
      s.hx = WALL.x - 22 + (WALL.w / 2 + 22) * Math.max(0, (k - 0.7) / 0.3);
      if (k >= 1) { s.mode = 'hop'; s.t = 0; }
    } else if (s.mode === 'hop') {
      const k = Math.min(1, s.t / 14);
      s.hx = WALL.x + WALL.w / 2 + (WALL.w / 2 + 16) * k;
      s.hy = -WALL.h * (1 - k * k) - Math.sin(k * Math.PI) * 8;
      if (k >= 1) { s.hy = 0; s.mode = 'walk'; s.target = BTN.x - 14; s.next = 'btn'; }
    }
  },
  trace: (s) => ({ mode: s.mode, tries: s.tries, x: Math.round(s.hx) }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    ground(ctx, 320, GROUND);
    // 벽: 같은 돌벽, ON에만 손잡이 홈
    const wx = WALL.x, wy = GROUND - WALL.h;
    ctx.fillStyle = '#9aa1ae'; ctx.fillRect(wx, wy, WALL.w, WALL.h);
    ctx.fillStyle = '#7d8492';
    for (let y = wy + 10; y < GROUND; y += 12) ctx.fillRect(wx, y, WALL.w, 2);
    if (params.shape) {
      ctx.fillStyle = '#6b4329';
      for (let i = 0; i < 4; i++) { const y = wy + 8 + i * 13; ctx.fillRect(wx - 5 + (i % 2) * 2, y, 10, 4); ctx.fillRect(wx + WALL.w - 6 - (i % 2) * 2, y + 6, 10, 4); }
    }
    // 버튼: OFF는 바닥과 거의 같은 납작한 판, ON은 볼록한 빨간 버튼
    const pressed = s.gate > 0;
    if (params.shape) {
      ctx.fillStyle = '#5b6170'; ctx.fillRect(BTN.x - 11, GROUND - 4, 22, 4);
      ctx.fillStyle = D.C.off; ctx.beginPath(); ctx.ellipse(BTN.x, GROUND - 4, 8, pressed ? 2 : 6, 0, Math.PI, 0); ctx.fill();
    } else {
      ctx.fillStyle = '#7d8492'; ctx.fillRect(BTN.x - 11, GROUND - 2, 22, 2);
    }
    // 문과 깃발
    const gy = GROUND - 50 - s.gate * 44;
    ctx.fillStyle = '#4b5563';
    ctx.fillRect(GATE_X - 9, GROUND - 54, 18, 3);
    ctx.save(); ctx.beginPath(); ctx.rect(GATE_X - 10, GROUND - 51, 20, 51); ctx.clip();
    for (let i = 0; i < 4; i++) ctx.fillRect(GATE_X - 8 + i * 5, gy, 2, 50);
    ctx.restore();
    ctx.fillStyle = D.C.ink; ctx.fillRect(FLAG_X, GROUND - 46, 2, 46);
    ctx.fillStyle = D.C.on; ctx.beginPath(); ctx.moveTo(FLAG_X + 2, GROUND - 46); ctx.lineTo(FLAG_X + 18, GROUND - 40); ctx.lineTo(FLAG_X + 2, GROUND - 34); ctx.fill();
    D.sprite(ctx, assets.hero, s.hx, GROUND + 1 + s.hy, 38);
    tag(ctx, 320, '가상 플레이어: 모양만 보고 행동을 고름');
    const t = s.doneAt !== null ? ` · 도착 ${(s.doneAt / 60).toFixed(1)}초` : '';
    D.text(ctx, `해 본 행동 ${s.tries}번${t}`, 8, 164, { size: 10, color: D.C.white, bg: params.shape ? D.C.on : D.C.off });
    D.drawPopups(ctx, s);
  },
};
