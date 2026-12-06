import * as D from '../src/engine/draw.js';
import { playerAttention, secretFinders } from '../src/core/fun-a.js';
import { ground, tag } from '../src/engine/fun-a-ui.js';

const PW = 240;
const GROUND = 140;
const N = 12, EVERY = 18, SPEED = 3.5;
const SPOT = 150; // 비밀 방 입구 (벽 x 136~164)
const WALL_TOP = 66;
const COLORS = ['#3e63dd', '#e5484d', '#30a46c', '#f5b700', '#7c5cff', '#0ea5b7'];

export default {
  id: 'fun-secret',
  keys: [],
  frames: 300,
  panelW: PW,
  variants: [
    { label: 'OFF', sub: '단서 없음: 너무 숨김', params: { hint: 0 } },
    { label: 'OFF', sub: '입구가 훤히 보임', params: { hint: 1 } },
    { label: 'ON', sub: '금 간 벽: 힌트만 남김', params: { hint: 0.5 } },
  ],
  init: ({ params }) => {
    const attn = playerAttention(N, D.rng(8));
    const finders = new Set(secretFinders(attn, params.hint));
    return { ps: attn.map((a, i) => ({ x: -12, at: 4 + i * EVERY, finds: finders.has(i), state: 'wait', t: 0 })), found: 0, passed: 0, f: 0, popups: [] };
  },
  update(s, inp, { frame }) {
    s.f = frame;
    for (const p of s.ps) {
      if (p.state === 'wait' && frame >= p.at) p.state = 'walk';
      if (p.state === 'walk') {
        p.x += SPEED;
        if (p.finds && p.x >= SPOT) { p.x = SPOT; p.state = 'look'; p.t = 0; }
        if (p.x > PW + 10) { p.state = 'gone'; s.passed++; }
      } else if (p.state === 'look' && ++p.t >= 14) { p.state = 'in'; p.t = 0; s.found++; }
      else if (p.state === 'in') p.t++;
    }
  },
  trace: (s) => ({ found: s.found, passed: s.passed }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { hills: false, pit: false });
    // 돌벽
    ctx.fillStyle = '#a8a29a'; ctx.fillRect(0, WALL_TOP, PW, GROUND - WALL_TOP);
    ctx.fillStyle = '#8f8981';
    for (let y = WALL_TOP + 12; y < GROUND; y += 14) {
      ctx.fillRect(0, y, PW, 2);
      for (let x = ((y / 14) % 2) * 14; x < PW; x += 28) ctx.fillRect(x, y - 12, 2, 12);
    }
    if (params.hint === 1) {
      // 훤히 열린 입구와 안의 보석
      ctx.fillStyle = '#2b2f3a'; ctx.fillRect(SPOT - 14, GROUND - 46, 28, 46);
      D.sprite(ctx, assets.gem, SPOT, GROUND - 8, 16);
      D.text(ctx, '비밀 방 →', SPOT, GROUND - 56, { size: 9, align: 'center', color: D.C.white, bg: D.C.info });
    } else if (params.hint === 0.5) {
      // 금 간 벽과 부스러기: 단서만
      if (s.ps.some((p) => p.state === 'in' && p.t < 12)) { ctx.fillStyle = '#2b2f3a'; ctx.fillRect(SPOT - 12, GROUND - 40, 24, 40); }
      ctx.strokeStyle = '#3b3631'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(SPOT - 2, GROUND - 44); ctx.lineTo(SPOT + 4, GROUND - 34); ctx.lineTo(SPOT - 4, GROUND - 24); ctx.lineTo(SPOT + 3, GROUND - 12); ctx.moveTo(SPOT + 4, GROUND - 34); ctx.lineTo(SPOT + 11, GROUND - 30); ctx.stroke();
      ctx.lineWidth = 1;
      ctx.fillStyle = '#7a746c'; for (const dx of [-8, -3, 5, 10]) ctx.fillRect(SPOT + dx, GROUND - 3, 3, 3);
    }
    ground(ctx, PW, GROUND);
    // 지나가는 가상 플레이어 (단색 인형)
    s.ps.forEach((p, i) => {
      if (p.state === 'wait' || p.state === 'gone') return;
      const a = p.state === 'in' ? Math.max(0, 1 - p.t / 12) : 1;
      if (a <= 0) return;
      ctx.globalAlpha = a;
      ctx.fillStyle = COLORS[i % COLORS.length];
      ctx.fillRect(p.x - 4, GROUND - 16, 8, 12);
      ctx.beginPath(); ctx.arc(p.x, GROUND - 20, 5, 0, 7); ctx.fill();
      ctx.fillStyle = D.C.ink; ctx.fillRect(p.x - 4, GROUND - 4, 3, 4); ctx.fillRect(p.x + 1, GROUND - 4, 3, 4);
      ctx.globalAlpha = 1;
      if (p.state === 'look') D.text(ctx, '!', p.x, GROUND - 34, { size: 12, align: 'center', color: D.C.white, bg: D.C.on, weight: 900 });
    });
    tag(ctx, PW, '(시뮬레이션) 가상 플레이어 12명');
    const done = s.found + s.passed === N;
    const verdict = !done ? '' : params.hint === 0 ? ' · 아무도 못 찾음' : params.hint === 1 ? ' · 비밀이 아님' : ' · 눈여겨본 사람만';
    D.text(ctx, `발견 ${s.found}/${N}명${verdict}`, 8, 164, { size: 10, color: D.C.white, bg: params.hint === 0.5 ? D.C.on : D.C.off });
  },
};
