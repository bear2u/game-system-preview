import { rankStuckZones } from '../src/core/prod.js';
import * as D from '../src/engine/draw.js';
import { plainBg, card, mono, MUTED } from '../src/engine/prod-ui.js';

// 구간 3개. 숫자는 구간마다 다시 시도한 횟수(3번 이상이면 '막힘'). 개발자 본인과 참가자 5명.
const ZONES = ['열쇠 찾기', '이단 점프', '보스'];
const DEV = [[0, 0, 1]];
const TESTERS = [[5, 3, 1], [4, 1, 2], [0, 4, 0], [6, 0, 1], [3, 1, 2]];
const STUCK_AT = 3, WALK = 18, RETRY = 7, START = 10;
const toObs = (rows) => rows.flatMap((r, p) => r.map((retries, z) => ({ player: p + 1, zone: ZONES[z], retries })));
export const PLAYTEST = { ZONES, DEV, TESTERS, STUCK_AT, toObs };

const ZX = [70, 150, 230, 300]; // 구간 경계(시작~열쇠~점프~보스~끝)
const LANE_Y = 50, LANE_H = 14;

// 참가자 한 명의 t프레임 위치: 구간마다 걷기 + 재시도 시간
function where(row, t) {
  let x = 20, left = t;
  if (left < WALK) return { x: 20 + (ZX[0] - 20) * (left / WALK), z: -1, tries: 0 };
  left -= WALK;
  for (let z = 0; z < ZONES.length; z++) {
    const stuckT = row[z] * RETRY;
    if (left < stuckT) return { x: ZX[z] + 8 + Math.abs(Math.sin(left * 0.5)) * 10, z, tries: 1 + Math.floor(left / RETRY), stuck: true };
    left -= stuckT;
    if (left < WALK) return { x: ZX[z] + (ZX[z + 1] - ZX[z]) * (left / WALK), z, tries: row[z] };
    left -= WALK;
  }
  x = ZX[3];
  return { x, z: 3, tries: 0, done: true };
}

export default {
  id: 'prod-playtest',
  keys: [],
  frames: 220,
  variants: [
    { label: '개념', color: D.C.off, sub: '개발자가 직접 해 봄', params: { rows: DEV, who: '개발자' } },
    { label: '개념', color: D.C.on, sub: '플레이테스트: 처음 하는 5명을 관찰', params: { rows: TESTERS, who: '참가자' } },
  ],
  init: ({ params }) => ({ t: 0, rank: rankStuckZones(toObs(params.rows), STUCK_AT), done: false }),
  update(s, inp, { frame, params }) {
    s.t = Math.max(0, frame - START);
    s.done = params.rows.every((r) => where(r, s.t).done);
  },
  trace: (s) => ({ done: s.done, rank: s.rank.map((z) => `${z.zone}:${z.stuck}`).join(' ') }),
  draw(ctx, s, { params }) {
    plainBg(ctx);
    // 구간 머리글
    ZONES.forEach((z, i) => {
      ctx.fillStyle = i % 2 ? 'rgba(62,99,221,0.08)' : 'rgba(62,99,221,0.16)';
      ctx.fillRect(ZX[i], LANE_Y - 10, ZX[i + 1] - ZX[i], LANE_H * 5 + 12);
      D.text(ctx, z, (ZX[i] + ZX[i + 1]) / 2, 34, { size: 9, color: MUTED, align: 'center' });
    });
    params.rows.forEach((row, p) => {
      const y = LANE_Y + p * LANE_H;
      ctx.fillStyle = 'rgba(27,31,39,0.15)'; ctx.fillRect(20, y, 280, 1);
      mono(ctx, params.rows.length > 1 ? `P${p + 1}` : '나', 6, y, { size: 8, color: MUTED });
      const w = where(row, s.t);
      ctx.fillStyle = w.stuck && w.tries >= STUCK_AT ? D.C.off : w.done ? D.C.on : D.C.info;
      ctx.beginPath(); ctx.arc(w.x, y, 4, 0, Math.PI * 2); ctx.fill();
      // 지난 구간의 재시도 기록
      for (let z = 0; z < ZONES.length; z++) {
        const shown = z < w.z || w.done ? row[z] : z === w.z && w.stuck ? w.tries : 0;
        if (shown) D.text(ctx, `${shown}`, ZX[z + 1] - 8, y, { size: 8, color: D.C.white, bg: shown >= STUCK_AT ? D.C.off : '#9aa1ae', align: 'center', pad: 1 });
      }
    });
    // 결과
    card(ctx, 6, 124, D.PANEL_W - 12, 52);
    if (!s.done) { D.text(ctx, `${params.who} 플레이 중… (숫자 = 재시도 횟수)`, 160, 150, { size: 10, align: 'center', color: MUTED }); return; }
    const n = params.rows.length;
    if (n === 1) {
      D.text(ctx, '막힌 곳 0개 · "어렵지 않네"', 160, 140, { size: 11, align: 'center' });
      D.text(ctx, '만든 사람은 열쇠 위치·점프 타이밍을 이미 앎', 160, 160, { size: 9, color: D.C.white, bg: D.C.off, align: 'center' });
      return;
    }
    D.text(ctx, `많이 막힌 순서 (재시도 ${STUCK_AT}번 이상 = 막힘)`, 12, 132, { size: 8, color: MUTED });
    s.rank.forEach((z, i) => {
      const y = 145 + i * 11;
      D.text(ctx, `${i + 1}. ${z.zone}`, 14, y, { size: 9, color: i === 0 ? D.C.off : D.C.ink });
      ctx.fillStyle = i === 0 ? D.C.off : '#9aa1ae';
      ctx.fillRect(104, y - 3, 16 * z.stuck, 7);
      mono(ctx, `${z.stuck}/${n}명 막힘 · 재시도 ${z.retries}번`, 306, y, { size: 8, align: 'right' });
    });
  },
};
