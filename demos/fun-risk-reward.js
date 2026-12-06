import { circleHitsRect, betterRoute } from '../src/core/fun-b.js';
import * as D from '../src/engine/draw.js';
import { tag, MUTED } from '../src/engine/fun-b-ui.js';

const TOP = 84;      // 위험 길 바닥
const LOW = 150;     // 안전 길 바닥
const SAW_X = 168;
const START = 8;
const ROUND = 44;
const ROUNDS = 5;
const SPEED = 8;
const X0 = 18, X1 = 290;
const delays = (() => { const r = D.rng(1); return Array.from({ length: ROUNDS }, () => Math.floor(r() * 9)); })();
const sawY = (f) => 34 + 20 * Math.sin((f / 34) * Math.PI * 2);

function newRun(k) {
  return { k, risky: { x: X0, state: 'wait', t: 0 }, safe: { x: X0, state: 'run' } };
}

export default {
  id: 'fun-risk-reward',
  keys: [],
  frames: START + ROUND * ROUNDS + 26,
  variants: [
    { label: 'OFF', sub: '위험 길도 보석 1개', params: { riskyReward: 1 } },
    { label: 'ON', sub: '위험 길은 보석 2개', params: { riskyReward: 2 } },
  ],
  init: () => ({ run: null, tries: 0, riskyOk: 0, safeOk: 0, riskyGems: 0, safeGems: 0, popups: [], parts: [], f: 0, sawY: sawY(0), rand: D.rng(3) }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    s.sawY = sawY(frame);
    s.parts = D.tickParticles(s.parts, 0.15);
    const t = frame - START;
    if (t < 0 || t >= ROUND * ROUNDS) { s.run = null; return; }
    if (t % ROUND === 0) { s.run = newRun(t / ROUND); s.tries++; }
    const { risky, safe, k } = s.run;
    const local = t % ROUND;
    if (safe.state === 'run') {
      safe.x += SPEED;
      if (safe.x >= X1) { safe.x = X1; safe.state = 'done'; s.safeOk++; s.safeGems += 1; D.popup(s, '+1', X1 - 4, LOW - 46, D.C.on, 30); }
    }
    if (risky.state === 'wait' && local >= delays[k]) risky.state = 'run';
    if (risky.state === 'run') {
      risky.x += SPEED;
      const body = { x: risky.x - 7, y: TOP - 30, w: 14, h: 30 };
      if (circleHitsRect({ x: SAW_X, y: s.sawY, r: 10 }, body)) {
        risky.state = 'hit';
        D.popup(s, '실패', SAW_X, TOP - 52, D.C.off, 36);
        D.burst(s.parts, SAW_X, TOP - 16, 8, s.rand, { color: D.C.off, speed: 2.4, life: 16, r: 2.5 });
      } else if (risky.x >= X1) {
        risky.x = X1; risky.state = 'done'; s.riskyOk++; s.riskyGems += params.riskyReward;
        D.popup(s, `+${params.riskyReward}`, X1 - 4, TOP - 46, D.C.on, 30);
      }
    }
    if (risky.state === 'hit') risky.t++;
  },
  trace: (s) => ({ tries: s.tries, ok: s.riskyOk, gems: [s.riskyGems, s.safeGems] }),
  draw(ctx, s, { assets, params }) {
    ctx.fillStyle = '#cfeeff'; ctx.fillRect(0, 0, 320, 180);
    D.solids(ctx, [{ x: 0, y: TOP, w: 320, h: 22 }, { x: 0, y: LOW, w: 320, h: 30 }]);
    // 톱날 기둥과 톱날
    ctx.fillStyle = '#7b8494'; ctx.fillRect(SAW_X - 2, 0, 4, s.sawY);
    ctx.fillStyle = '#c9ced8'; ctx.beginPath();
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + s.f * 0.5; const r = i % 2 ? 7 : 11; ctx.lineTo(SAW_X + Math.cos(a) * r, s.sawY + Math.sin(a) * r); }
    ctx.fill();
    ctx.fillStyle = D.C.off; ctx.beginPath(); ctx.arc(SAW_X, s.sawY, 3, 0, 7); ctx.fill();
    // 끝의 보석
    for (let i = 0; i < params.riskyReward; i++) D.sprite(ctx, assets.gem, X1 + 12 - i * 13, TOP - 2, 14);
    D.sprite(ctx, assets.gem, X1 + 12, LOW - 2, 14);
    // 주자
    if (s.run) {
      const { risky, safe } = s.run;
      const fall = risky.state === 'hit' ? risky.t : 0;
      if (risky.state !== 'wait' && fall < 16) D.sprite(ctx, assets.hero, risky.x, TOP + 1 + fall * fall * 0.3, 30, { flash: risky.state === 'hit' ? 0.7 : 0, rot: fall * 0.2, alpha: 1 - fall / 16 });
      if (risky.state === 'wait') D.sprite(ctx, assets.hero, X0, TOP + 1, 30, { alpha: 0.5 });
      D.sprite(ctx, assets.npc, safe.x, LOW + 1, 30);
    }
    // 길 이름과 성적
    const row = (y, name, ok, gems, color) => D.text(ctx, `${name}  성공 ${ok}/${s.tries} · 보석 ${gems}`, 8, y, { size: 9, color: D.C.white, bg: color });
    row(TOP + 13, '위험 길', s.riskyOk, s.riskyGems, D.C.off);
    row(LOW + 14, '안전 길', s.safeOk, s.safeGems, D.C.info);
    D.particles(ctx, s.parts);
    // 결론: 한 번 시도의 기대값
    if (s.tries === ROUNDS && !s.run) {
      const p = s.riskyOk / ROUNDS;
      const win = betterRoute({ p: 1, reward: 1 }, { p, reward: params.riskyReward });
      const ev = (p * params.riskyReward).toFixed(1);
      D.text(ctx, `시도당 위험 ${ev}개 vs 안전 1.0개`, 160, 122, { size: 11, color: D.C.white, bg: win === 'safe' ? D.C.off : D.C.on, align: 'center', pad: 4 });
      D.text(ctx, win === 'safe' ? '위험을 감수할 이유가 없음' : '위험한 만큼 더 받음', 160, 138, { size: 9, color: D.C.ink, bg: 'rgba(255,255,255,0.85)', align: 'center' });
    } else {
      D.text(ctx, `시도 ${s.tries}/${ROUNDS}`, 160, 122, { size: 9, color: MUTED, align: 'center' });
    }
    tag(ctx, 320, '가상 주자 2명', LOW + 14);
    D.drawPopups(ctx, s);
  },
};
