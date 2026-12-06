import { createRollbackSession } from '../src/core/net-a.js';
import * as D from '../src/engine/draw.js';
import { simTag } from '../src/engine/net-a-ui.js';

const GROUND = 140;
const DELAY = 6; // 상대 입력이 편도 6프레임(100ms) 늦게 온다
const IDLE = { dx: 0, atk: false };

// 격투 한 프레임: 이동, 공격 시작(누르는 순간), 공격 판정 프레임에 맞으면 체력 -10과 밀림
const moved = (p, dx) => ({ ...p, x: Math.max(30, Math.min(290, p.x + dx * 2)) });
export function fight(st, inputs) {
  let p = st.p.map((pl, k) => {
    const inp = inputs[k];
    let next = { ...moved(pl, inp.dx), held: inp.atk, hit: Math.max(0, pl.hit - 1) };
    if (inp.atk && !pl.held && pl.a === 0) next.a = 24;
    else if (pl.a > 0) next.a = pl.a - 1;
    return next;
  });
  if (p[1].x - p[0].x < 40) { const mid = (p[0].x + p[1].x) / 2; p = [{ ...p[0], x: mid - 20 }, { ...p[1], x: mid + 20 }]; }
  for (const k of [0, 1]) {
    const o = 1 - k;
    if (p[k].a === 16 && Math.abs(p[k].x - p[o].x) < 64) {
      p = p.map((pl, j) => (j === o ? { ...pl, hp: pl.hp - 10, hit: 10, x: pl.x + (o === 1 ? 12 : -12) } : pl));
    }
  }
  return { p };
}

const START = { p: [{ x: 90, a: 0, hp: 50, held: false, hit: 0 }, { x: 230, a: 0, hp: 50, held: false, hit: 0 }] };
// 상대(원격) 입력 대본
const remote = (f) => ({ dx: f >= 30 && f < 52 ? -1 : f >= 140 && f < 150 ? 1 : 0, atk: (f >= 92 && f < 102) || (f >= 170 && f < 180) });
const local = (inp) => ({ dx: (inp.right ? 1 : 0) - (inp.left ? 1 : 0), atk: !!inp.attack });

export default {
  id: 'net-rollback',
  keys: ['right', 'attack'],
  frames: 216,
  variants: [
    { label: 'OFF', sub: '입력 지연 방식: 내 입력도 100ms 늦게', params: { rollback: false } },
    { label: 'ON', sub: '롤백: 예측으로 진행, 틀리면 되감아 재계산', params: { rollback: true } },
  ],
  input: (f) => ({ right: f >= 12 && f < 36, attack: (f >= 60 && f < 66) || (f >= 120 && f < 126) }),
  init: () => ({ st: START, session: createRollbackSession({ initial: START, step: fight, idle: IDLE }), queue: [], resim: 0, rollbacks: 0, ghost: null, pressAt: null, f: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (inp.attackPressed) s.pressAt = frame;
    const before = s.st;
    if (params.rollback) {
      s.session.advance(local(inp));
      const predicted = s.session.state;
      if (frame - DELAY >= 0) {
        const n = s.session.receiveRemote(frame - DELAY, remote(frame - DELAY));
        if (n > 0) {
          s.resim += n; s.rollbacks++;
          D.popup(s, `예측 틀림 → ${n}프레임 되감아 재계산`, 220, 92, D.C.info, 10);
          s.ghost = { x: predicted.p[1].x, a: predicted.p[1].a, t: 0 };
        }
      }
      s.st = s.session.state;
    } else {
      // 입력 지연 방식: 내 입력도 상대 입력처럼 6프레임 묵혔다가 둘 다 확정된 뒤 진행
      s.queue.push(local(inp));
      const mine = s.queue.length > DELAY ? s.queue.shift() : IDLE;
      s.st = fight(s.st, [mine, frame - DELAY >= 0 ? remote(frame - DELAY) : IDLE]);
    }
    if (s.pressAt !== null && s.st.p[0].a > 0 && before.p[0].a === 0) {
      const ms = Math.round(((frame - s.pressAt) * 1000) / 60);
      D.popup(s, `내 공격 반응 ${ms}ms`, 80, 92, ms > 20 ? D.C.off : D.C.on, 45);
      s.pressAt = null;
    }
    if (s.ghost && ++s.ghost.t > 10) s.ghost = null;
  },
  trace: (s) => ({ x: s.st.p.map((p) => p.x), hp: s.st.p.map((p) => p.hp), resim: s.resim, rollbacks: s.rollbacks }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    simTag(ctx, '상대 입력 편도 100ms (시뮬레이션)', 30, 320);
    const [p1, p2] = s.st.p;
    if (s.ghost) D.sprite(ctx, assets.npc, s.ghost.x, GROUND + 1, 44, { flip: true, alpha: 0.3 });
    D.sprite(ctx, assets.hero, p1.x, GROUND + 1, 44, { flash: p1.hit / 10 });
    D.sprite(ctx, assets.npc, p2.x, GROUND + 1, 44, { flip: true, flash: p2.hit / 10 });
    for (const [p, dir] of [[p1, 1], [p2, -1]]) {
      if (p.a > 8) {
        const k = (24 - p.a) / 16;
        ctx.fillStyle = p.a <= 16 ? D.C.accent : '#f6d58a';
        ctx.fillRect(p.x + dir * (8 + 26 * Math.min(1, k * 2)) - 8, GROUND - 30, 16, 11);
      }
    }
    // 체력
    D.bar(ctx, 10, 46, 80, 6, p1.hp / 50, D.C.on, '');
    D.bar(ctx, 230, 46, 80, 6, p2.hp / 50, D.C.on, '');
    D.text(ctx, `나 ${p1.hp}`, 10, 59, { size: 9 });
    D.text(ctx, `상대(원격) ${p2.hp}`, 310, 59, { size: 9, align: 'right' });
    const note = params.rollback ? `되감기 ${s.rollbacks}번 · 다시 계산 ${s.resim}프레임` : '되감기 없음 · 대신 모든 입력이 100ms 늦음';
    D.text(ctx, note, 8, 168, { size: 10, color: D.C.white, bg: params.rollback ? D.C.on : D.C.off });
    D.drawPopups(ctx, s);
  },
};
