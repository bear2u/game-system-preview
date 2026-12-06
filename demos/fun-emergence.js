import * as D from '../src/engine/draw.js';
import { createEmergenceWorld } from '../src/core/fun-a.js';
import { card, flame } from '../src/engine/fun-a-ui.js';

const GROUND = 140;
const LEDGE = 250;
const THROW = 14, LAND = 26;
const RULES = ['① 불은 옆 풀로 번진다', '② 슬라임은 불을 피해 도망', '③ 발판 끝을 넘으면 떨어진다'];

export default {
  id: 'fun-emergence',
  keys: ['횃불', 'right', 'attack'],
  frames: 270,
  variants: [
    { label: 'OFF', sub: '규칙이 따로 놂: 슬라임은 불을 모름', params: { interact: false } },
    { label: 'ON', sub: '규칙이 맞물림: 불·도망·추락이 이어짐', params: { interact: true } },
  ],
  input: (f) => ({ 횃불: f >= THROW && f < THROW + 4, right: f >= 150 && f < 204, attack: [212, 228, 244].some((a) => f >= a && f < a + 4) }),
  init: ({ params }) => ({ w: createEmergenceWorld({ interact: params.interact, ledgeX: LEDGE }), hx: 34, swing: 0, slain: false, outcome: null, f: 0, popups: [] }),
  update(s, inp, { frame }) {
    s.f = frame;
    const w = s.w;
    if (frame === LAND) w.ignite(0);
    w.step();
    if (inp.right) s.hx += 2.5;
    s.swing = Math.max(0, s.swing - 1);
    if (inp.attackPressed) {
      s.swing = 8;
      const sl = w.slime;
      if (sl.alive && Math.abs(sl.x - s.hx) < 40) {
        sl.hp--;
        D.popup(s, `칼 ${3 - sl.hp}번째`, sl.x, 96, D.C.ink, 16);
        if (sl.hp <= 0) { sl.alive = false; s.slain = true; }
      } else D.popup(s, '벨 적이 없음', s.hx + 20, 96, '#8b93a7', 16);
    }
    if (!s.outcome && w.slime.fell) { s.outcome = '해법: 불 → 도망 → 추락 (설계에 없음)'; D.popup(s, '적이 스스로 떨어짐!', 226, 100, D.C.on, 50); }
    if (!s.outcome && s.slain) s.outcome = '해법: 칼 3번 (설계한 그대로)';
  },
  trace: (s) => ({ x: +s.w.slime.x.toFixed(0), alive: s.w.slime.alive, fired: [...s.w.fired] }),
  draw(ctx, s, { assets, params }) {
    const w = s.w;
    D.background(ctx, { hills: true, pit: true });
    D.solids(ctx, [{ x: 0, y: GROUND, w: LEDGE, h: 40 }]);
    // 풀 칸: 풀 / 불 / 재
    for (const c of w.cells) {
      if (c.state === 'grass') { ctx.fillStyle = '#4f9e35'; for (let k = -4; k <= 4; k += 4) ctx.fillRect(c.x + k - 1, GROUND - 7 + Math.abs(k) * 0.5, 2, 7); }
      if (c.state === 'ash') { ctx.fillStyle = '#5b5550'; ctx.fillRect(c.x - 5, GROUND - 2, 10, 2); }
    }
    for (const c of w.cells) if (c.state === 'fire') flame(ctx, c.x, GROUND, 9, s.f + c.x * 0.1);
    // 횃불 던지기
    if (s.f >= THROW && s.f < LAND) {
      const k = (s.f - THROW) / (LAND - THROW);
      flame(ctx, s.hx + 8 + (w.cells[0].x - s.hx - 8) * k, GROUND - 30 - Math.sin(k * Math.PI) * 24 + k * 26, 6, s.f);
    }
    D.sprite(ctx, assets.hero, s.hx, GROUND + 1, 40, { rot: s.swing > 0 ? 0.3 : 0 });
    const sl = w.slime;
    if (sl.alive || sl.y < 60) D.sprite(ctx, assets.blob, sl.x, GROUND + 1 + sl.y, 24, { alpha: s.slain ? 0 : 1, rot: sl.y > 0 ? sl.y * 0.03 : 0 });
    if (sl.alive && sl.y === 0) D.text(ctx, `체력 ${sl.hp}`, sl.x, GROUND - 32, { size: 8, align: 'center', color: D.C.white, bg: 'rgba(27,31,39,0.6)' });
    // 규칙표: 실제로 작동한 규칙은 초록
    card(ctx, 164, 24, 150, 44);
    RULES.forEach((r, i) => {
      const on = w.fired.has(i + 1);
      const cut = !params.interact && i === 1;
      D.text(ctx, cut ? '② 슬라임은 불을 모름' : r, 170, 34 + i * 12, { size: 9, color: on ? D.C.on : cut ? D.C.off : '#6b7280' });
    });
    if (s.outcome) D.text(ctx, s.outcome, 8, 164, { size: 10, color: D.C.white, bg: params.interact ? D.C.on : D.C.off });
    else D.text(ctx, '설계한 해법: 칼로 3번 베기', 8, 164, { size: 10, color: D.C.white, bg: 'rgba(27,31,39,0.7)' });
    D.drawPopups(ctx, s);
  },
};
