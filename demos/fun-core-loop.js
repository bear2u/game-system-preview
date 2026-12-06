import * as D from '../src/engine/draw.js';
import { createCoreLoop, enemyHpForLap, LOOP_PHASES } from '../src/core/fun-a.js';
import { tag, ground, arrow, GEM } from '../src/engine/fun-a-ui.js';

const GROUND = 140;
const CX = 250, CY = 86, R = 36;
// 고리 그림의 칸 위치: 위(탐험) → 오른쪽(전투) → 아래(획득) → 왼쪽(강화)
const NODE = { 탐험: [CX, CY - R], 전투: [CX + R + 6, CY], 획득: [CX, CY + R], 강화: [CX - R - 6, CY] };

export default {
  id: 'fun-core-loop',
  keys: [],
  frames: 290,
  variants: [
    { label: 'OFF', sub: '끊긴 고리: 얻은 보석을 쓸 곳 없음', params: { closed: false } },
    { label: 'ON', sub: '닫힌 고리: 얻은 것이 다음 바퀴를 강하게', params: { closed: true } },
  ],
  init: ({ params }) => ({ loop: createCoreLoop({ closed: params.closed }), flash: 0, popups: [] }),
  update(s) {
    const l = s.loop;
    l.step();
    s.flash = Math.max(0, s.flash - 0.1);
    if (l.event === 'hit') s.flash = 1;
    if (l.event === 'upgrade') D.popup(s, `공격력 ${l.power}`, 58, 70, D.C.on, 40);
    if (l.event === 'loot' && l.phase === '탐험') D.popup(s, `보석 ${l.gems}개째 (쓸 곳 없음)`, 82, 70, D.C.off, 40);
  },
  draw(ctx, s, { assets, params }) {
    const l = s.loop;
    D.background(ctx, { pit: false });
    ground(ctx, 320, GROUND);
    // 왼쪽: 고리를 실제로 도는 장면
    const heroX = l.phase === '탐험' ? 54 + (l.t / 24) * 24 : 78;
    const atk = l.phase === '전투' && l.t % 8 < 3;
    D.sprite(ctx, assets.hero, heroX, GROUND + 1, 40, { rot: atk ? 0.25 : 0, flash: l.phase === '강화' ? 0.6 * Math.abs(Math.sin(l.t * 0.5)) : 0 });
    if (l.phase === '전투') {
      const max = enemyHpForLap(l.lap);
      D.sprite(ctx, assets.blob, 124, GROUND + 1, 28, { flash: s.flash });
      D.bar(ctx, 106, 96, 36, 5, l.enemyHp / max, D.C.off);
      D.text(ctx, `체력 ${l.enemyHp}/${max}`, 124, 86, { size: 9, align: 'center' });
    }
    if (l.phase === '획득') {
      const k = l.t / 12;
      D.sprite(ctx, assets.gem, 124 - k * 46, GROUND - 20 - Math.sin(k * Math.PI) * 26, 16);
    }
    D.drawPopups(ctx, s);
    // 오른쪽: 고리 그림
    for (let i = 0; i < 4; i++) {
      const a = NODE[LOOP_PHASES[i]], b = NODE[LOOP_PHASES[(i + 1) % 4]];
      const broken = !params.closed && (i === 2 || i === 3);
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const ox = (mx - CX) * 0.35, oy = (my - CY) * 0.35;
      arrow(ctx, a[0] + (mx + ox - a[0]) * 0.45, a[1] + (my + oy - a[1]) * 0.45, mx + ox + (b[0] - mx) * 0.35, my + oy + (b[1] - my) * 0.35, broken ? 'rgba(27,31,39,0.2)' : D.C.ink);
    }
    if (!params.closed) arrow(ctx, CX, CY + R - 10, CX, CY - R + 10, D.C.off);
    for (const p of LOOP_PHASES) {
      const [x, y] = NODE[p];
      const cur = l.phase === p;
      const dead = !params.closed && p === '강화';
      D.text(ctx, p, x, y, { size: 10, align: 'center', color: dead ? '#c9cfdb' : cur ? D.C.ink : D.C.white, bg: dead ? 'rgba(27,31,39,0.35)' : cur ? D.C.accent : 'rgba(27,31,39,0.75)', pad: 4 });
      if (dead) D.text(ctx, '×', x, y, { size: 18, align: 'center', color: D.C.off, weight: 900 });
    }
    tag(ctx, 320, '(시뮬레이션) 적 체력은 바퀴마다 +2');
    // 숫자 카드: 지금 바퀴, 공격력, 바퀴별 필요 타수
    const hits = [...l.hitsLog, ...(l.phase === '전투' ? [`${l.hitsDone}…`] : [])].join(' → ');
    D.text(ctx, `${l.lap}바퀴째 · 공격력 ${l.power}`, 172, 152, { size: 10, color: D.C.white, bg: D.C.ink });
    D.text(ctx, `전투 타수 ${hits || '-'}`, 172, 168, { size: 10, color: D.C.white, bg: params.closed ? D.C.on : D.C.off });
    if (!params.closed) { D.sprite(ctx, assets.gem, 30, 166, 12); D.text(ctx, `× ${l.gems}`, 40, 162, { size: 9, color: D.C.white }); }
  },
};
