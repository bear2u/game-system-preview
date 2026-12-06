import { createRace, stepRace } from '../src/core/fun-b.js';
import * as D from '../src/engine/draw.js';
import { flag, dashed, secs } from '../src/engine/fun-b-ui.js';

const X0 = 26;
const FINISH = 260;
const LANE_RIVAL = 92;
const LANE_PLAYER = 150;
const STOP = [36, 58]; // 플레이어가 실수로 멈추는 구간

const fx = (x) => X0 + x;
const pct = (k) => `${k >= 1 ? '+' : '-'}${Math.round(Math.abs(k - 1) * 100)}%`;

export default {
  id: 'fun-rubberband',
  keys: ['right'],
  frames: 196,
  variants: [
    { label: 'OFF', sub: '라이벌 속도 고정', params: { rubberband: { strength: 0, max: 0 } } },
    { label: 'ON', sub: '뒤처지면 빨라지고 앞서면 느려짐', params: { rubberband: { strength: 0.01, max: 0.35 } } },
  ],
  input: (f) => ({ right: f >= 4 && !(f >= STOP[0] && f < STOP[1]) }),
  init: ({ params }) => ({
    race: createRace({ playerSpeed: 2.0, rivalSpeed: 2.6, finish: FINISH, rubberband: params.rubberband }),
    popups: [], maxGap: 0, f: 0,
  }),
  update(s, inp, { frame }) {
    s.f = frame;
    if (frame < 4) return;
    const r = stepRace(s.race, { go: !!inp.right });
    const { player: p, rival: v } = r;
    s.maxGap = Math.max(s.maxGap, v.x - p.x);
    if (frame === STOP[0]) D.popup(s, '실수로 멈춤', fx(p.x) + 6, LANE_PLAYER - 52, D.C.ink, 50);
    if (p.doneAt !== null && v.doneAt !== null && s.result === undefined) {
      s.result = p.doneAt - v.doneAt;
    }
  },
  trace: (s) => ({ p: +s.race.player.x.toFixed(0), v: +s.race.rival.x.toFixed(0), done: [s.race.player.doneAt, s.race.rival.doneAt] }),
  draw(ctx, s, { assets, params }) {
    ctx.fillStyle = '#cfeeff'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#a8dcb6'; ctx.fillRect(0, LANE_RIVAL + 11, 320, LANE_PLAYER - LANE_RIVAL - 11);
    ctx.fillStyle = '#94d1a4'; ctx.fillRect(0, LANE_PLAYER + 11, 320, 30);
    // 두 줄 트랙
    for (const y of [LANE_RIVAL, LANE_PLAYER]) {
      ctx.fillStyle = '#d9c39a'; ctx.fillRect(0, y, 320, 8);
      ctx.fillStyle = '#b89c6a'; ctx.fillRect(0, y + 8, 320, 3);
    }
    dashed(ctx, fx(0), 40, fx(0), LANE_PLAYER + 10);
    flag(ctx, fx(FINISH), LANE_RIVAL, 30);
    flag(ctx, fx(FINISH), LANE_PLAYER, 30);
    dashed(ctx, fx(FINISH), 50, fx(FINISH), LANE_PLAYER + 10, D.C.off);
    const { player: p, rival: v } = s.race;
    D.sprite(ctx, assets.blob, fx(v.x), LANE_RIVAL + 1, 22);
    D.sprite(ctx, assets.hero, fx(p.x), LANE_PLAYER + 1, 34);
    D.text(ctx, '라이벌', fx(v.x), LANE_RIVAL + 15, { size: 8, color: D.C.white, bg: D.C.ink, align: 'center' });
    D.text(ctx, '나', fx(p.x), LANE_PLAYER + 18, { size: 8, color: D.C.white, bg: D.C.info, align: 'center' });
    // 속도 배수
    if (params.rubberband.strength > 0) {
      const lab = (k, x, y) => D.text(ctx, `속도 ${pct(k)}`, Math.max(30, Math.min(282, x)), y, { size: 9, color: D.C.white, bg: k > 1.01 ? D.C.on : k < 0.99 ? D.C.off : MUTED_BG, align: 'center' });
      if (v.doneAt === null) lab(v.factor, fx(v.x), LANE_RIVAL - 32);
      if (p.doneAt === null) lab(p.factor, fx(p.x) + 44, LANE_PLAYER + 18);
    }
    // 격차
    const gap = v.x - p.x;
    if (s.result === undefined) {
      D.text(ctx, `격차 ${Math.round(Math.abs(gap))}px`, 160, 32, { size: 11, color: D.C.white, bg: Math.abs(gap) > 60 ? D.C.off : D.C.on, align: 'center' });
    } else {
      const close = Math.abs(s.result) < 30;
      D.text(ctx, `도착 차이 ${secs(Math.abs(s.result))}초`, 160, 40, { size: 13, color: D.C.white, bg: close ? D.C.on : D.C.off, align: 'center', pad: 5 });
      D.text(ctx, close ? '끝까지 접전' : '중반에 승부가 끝남', 160, 60, { size: 10, color: D.C.ink, bg: 'rgba(255,255,255,0.85)', align: 'center' });
    }
    D.text(ctx, `최대 격차 ${Math.round(s.maxGap)}px`, 8, 172, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)' });
    D.drawPopups(ctx, s);
  },
};

const MUTED_BG = 'rgba(27,31,39,0.6)';
