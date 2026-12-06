import * as D from '../src/engine/draw.js';
import * as U from '../src/engine/audio-ui.js';
import { spatialize } from '../src/core/audio.js';

// 위에서 본 주인공 머리(코가 앞). 발소리 음원이 머리 둘레를 돈다: 앞 30°에서 멈춤 → 뒤 150°에서 멈춤 → 한 바퀴.
const KEYS = [[0, 0], [20, 0], [50, 30], [92, 30], [132, 150], [176, 150], [250, 360]];
export const angleAt = (f) => {
  for (let i = 1; i < KEYS.length; i++) {
    const [f0, a0] = KEYS[i - 1], [f1, a1] = KEYS[i];
    if (f <= f1) return a0 + (a1 - a0) * Math.max(0, (f - f0) / (f1 - f0));
  }
  return 360;
};
const HX = 96, HY = 64, ORBIT = 32;
const pt = (az, r = ORBIT) => ({ x: HX + Math.sin((az * Math.PI) / 180) * r, y: HY - Math.cos((az * Math.PI) / 180) * r });
const BANDS = ['125', '250', '500', '1k', '2k', '4k', '8k', '16k'];
const db = (g) => (g <= 1e-6 ? -60 : Math.round(20 * Math.log10(g)) || 0);

export default {
  id: 'audio-hrtf',
  keys: [],
  frames: 262,
  variants: [
    { label: '개념', color: D.C.off, sub: '단순 좌우 패닝: 음량만 나눔', params: { mode: 'pan' } },
    { label: '개념', color: D.C.on, sub: 'HRTF: 음량차 + 시간차 + 귓바퀴', params: { mode: 'hrtf' } },
  ],
  init: ({ params }) => ({ az: 0, out: spatialize(0, params.mode) }),
  update(s, inp, { frame, params }) {
    s.az = angleAt(frame) % 360;
    s.out = spatialize(s.az, params.mode);
  },
  trace: (s) => ({ az: Math.round(s.az), L: +s.out.L.toFixed(2), R: +s.out.R.toFixed(2), itdMs: +(s.out.itd * 1000).toFixed(2), high: +s.out.highDb.toFixed(1) }),
  draw(ctx, s, { params }) {
    U.panel(ctx, { sky: ['#dfeaf3', '#eef3f7'] });
    const hrtf = params.mode === 'hrtf';
    const o = s.out;
    // 둘레와 앞/뒤 표시
    ctx.strokeStyle = '#b8c3cf'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(HX, HY, ORBIT, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    U.label(ctx, '앞', HX, HY - ORBIT - 8, '#5b5f6b', 8, 'center');
    U.label(ctx, '뒤', HX, HY + ORBIT + 8, '#5b5f6b', 8, 'center');
    // 머리 (위에서 봄): 코가 앞(위)
    ctx.fillStyle = '#6b4329'; ctx.beginPath(); ctx.arc(HX, HY, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#f2c6a0'; ctx.beginPath(); ctx.moveTo(HX - 3, HY - 10); ctx.lineTo(HX + 3, HY - 10); ctx.lineTo(HX, HY - 15); ctx.fill();
    const earCol = (g) => `rgb(${Math.round(200 + 55 * g)},${Math.round(200 - 40 * g)},${Math.round(200 - 140 * g)})`;
    U.ear(ctx, HX - 13, HY, 5, earCol(o.L), 'L');
    U.ear(ctx, HX + 13, HY, 5, earCol(o.R), 'R');
    // 음원(발소리)
    const p = pt(s.az);
    ctx.fillStyle = D.C.info; ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 3, 2, 3); ctx.fillRect(Math.round(p.x) + 1, Math.round(p.y), 2, 3);
    // 머리가 느끼는 방향: 패닝은 앞/뒤 거울 위치와 구분이 안 됨
    const ambiguous = !hrtf && Math.abs(Math.cos((s.az * Math.PI) / 180)) > 0.25;
    if (ambiguous) {
      const m = pt(180 - s.az);
      ctx.strokeStyle = D.C.off; ctx.lineWidth = 2; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.arc(m.x, m.y, 5, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
      U.label(ctx, '?', m.x, m.y, D.C.off, 9, 'center');
    }
    U.card(ctx, `음원 ${Math.round(s.az)}°`, 170, 40, D.C.info, 9);
    const front = Math.cos((s.az * Math.PI) / 180);
    const verdict = hrtf ? (front > 0.25 ? '앞에서 들림' : front < -0.25 ? '뒤에서 들림' : '옆에서 들림')
      : (Math.abs(front) > 0.25 ? '앞인지 뒤인지 모름' : '옆에서 들림');
    U.card(ctx, verdict, 170, 60, hrtf ? D.C.on : (Math.abs(front) > 0.25 ? D.C.off : U.INK), 9);
    // 아래 1: 두 귀 음량
    U.label(ctx, '귀 음량', 8, 112, '#5b5f6b', 8);
    U.vbar(ctx, 14, 170, 14, 48, o.L, D.C.info);
    U.vbar(ctx, 40, 170, 14, 48, o.R, D.C.off);
    U.label(ctx, `왼 ${db(o.L)}dB`, 8, 175, U.INK, 7);
    U.label(ctx, `오 ${db(o.R)}`, 44, 175, U.INK, 7);
    // 아래 2: 도착 시각 (0~1ms)
    const TX = 82, TW = 96;
    U.label(ctx, '도착 시각 (0~1ms)', TX, 112, '#5b5f6b', 8);
    const lead = Math.max(0, -o.itd), lag = Math.max(0, o.itd); // 왼쪽 도착 = 오른쪽보다 itd만큼 늦음(양수일 때)
    const rows = [['왼', 130, lag, D.C.info], ['오', 152, lead, D.C.off]];
    for (const [nm, y, t, c] of rows) {
      ctx.fillStyle = '#c9c2b2'; ctx.fillRect(TX + 10, y, TW, 1);
      U.label(ctx, nm, TX, y, U.INK, 8);
      const x = TX + 10 + Math.round((t / 0.001) * TW);
      ctx.fillStyle = c; ctx.fillRect(x - 1, y - 8, 3, 16);
    }
    U.label(ctx, `시간차 ${(Math.abs(o.itd) * 1000).toFixed(2)}ms`, TX, 170, hrtf ? U.INK : D.C.off, 8);
    // 아래 3: 주파수별 크기 (뒤쪽이면 귓바퀴가 고음을 깎음)
    const SX = 196;
    U.label(ctx, '들리는 주파수', SX, 112, '#5b5f6b', 8);
    BANDS.forEach((b, i) => {
      const k = Math.max(0, Math.min(1, (i - 3) / 3));
      const gDb = o.highDb * k;
      const frac = (30 + gDb) / 30;
      U.vbar(ctx, SX + i * 14, 162, 10, 42, frac, i >= 4 && gDb < -1 ? D.C.off : '#5b5f6b');
      if (i % 2 === 1) U.label(ctx, b, SX + i * 14 + 5, 170, '#5b5f6b', 6, 'center');
    });
    U.label(ctx, `고음 ${Math.round(o.highDb) || 0}dB`, 312, 112, o.highDb < -1 ? D.C.off : '#5b5f6b', 8, 'right');
    U.tag(ctx, '개념 그림', 31);
  },
};
