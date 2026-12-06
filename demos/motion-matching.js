import * as D from '../src/engine/draw.js';
import { limb, head } from '../src/engine/mannequin.js';

// 동작 데이터베이스: 걷기·달리기 클립을 24포즈씩 저장. 특징 = (다리 각도, 다리 움직임 방향, 속도)
const CLIPS = { idle: { amp: 0, rate: 0, speed: 0 }, walk: { amp: 0.45, rate: 0.018, speed: 1 }, run: { amp: 0.95, rate: 0.03, speed: 2.4 } };
const N = 24;
const angle = (clip, ph) => CLIPS[clip].amp * Math.sin(ph * Math.PI * 2);
const vel = (clip, ph) => CLIPS[clip].amp * Math.cos(ph * Math.PI * 2);
const desired = (f) => (f < 20 ? 'idle' : f < 80 ? 'walk' : f < 150 ? 'run' : 'idle');

export default {
  id: 'motion-matching',
  keys: [],
  frames: 210,
  variants: [
    { label: 'OFF', sub: '상태가 바뀌면 다음 클립을 처음부터 재생', params: { mm: false } },
    { label: 'ON', sub: '지금 자세와 가장 비슷한 포즈를 찾아 이어감', params: { mm: true } },
  ],
  init: () => ({ x: 30, clip: 'idle', ph: 0, a: 0, pops: 0, popups: [], speed: 0 }),
  update(s, inp, { frame, params }) {
    const want = desired(frame);
    if (want !== s.clip) {
      if (!params.mm) {
        s.clip = want; s.ph = 0.25; // 클립 첫 포즈(다리를 벌린 자세)
        D.popup(s, `${want} 클립 처음부터`, Math.max(90, s.x), 60, D.C.off, 40);
      } else if (want === 'idle') {
        // 서기 포즈와 비슷해질 때(다리가 모일 때)까지 기다렸다가 전환
        if (Math.abs(s.a) < 0.06) { s.clip = 'idle'; D.popup(s, '다리가 모인 순간 서기로', Math.max(90, s.x), 60, D.C.on, 40); }
      } else {
        // 새 클립의 24포즈 중 비용(각도 차 + 움직임 방향 차)이 가장 작은 포즈를 고른다
        const v = s.clip === 'idle' ? 0 : vel(s.clip, s.ph);
        let best = 0, bestCost = Infinity;
        for (let i = 0; i < N; i++) {
          const ph = i / N;
          const cost = Math.abs(angle(want, ph) - s.a) * 3 + Math.abs(Math.sign(vel(want, ph)) - Math.sign(v || 1));
          if (cost < bestCost) { bestCost = cost; best = ph; }
        }
        s.clip = want; s.ph = best;
        D.popup(s, `${want}의 ${Math.round(best * N)}번 포즈로 이어감`, Math.max(90, s.x), 60, D.C.on, 40);
      }
    }
    s.ph = (s.ph + CLIPS[s.clip].rate) % 1;
    const na = angle(s.clip, s.ph);
    if (Math.abs(na - s.a) > 0.25) s.pops++;
    s.a = na;
    s.speed += (CLIPS[want].speed - s.speed) * 0.08;
    s.x += s.speed * 0.8;
  },
  draw(ctx, s) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: 150, w: 320, h: 30 }]);
    // 데이터베이스 띠: 걷기 12칸, 달리기 12칸 (24포즈 중 짝수만 표시)
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; D.roundRect(ctx, 6, 24, 308, 32, 4); ctx.fill();
    ['walk', 'run'].forEach((clip, ci) => {
      for (let i = 0; i < 12; i++) {
        const ph = i / 12, x = 18 + ci * 150 + i * 12, a = angle(clip, ph);
        if (s.clip === clip && Math.floor(s.ph * 12) === i) { ctx.fillStyle = D.C.accent; ctx.fillRect(x - 5, 27, 10, 26); }
        ctx.strokeStyle = clip === 'run' ? D.C.off : D.C.info; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x, 32); ctx.lineTo(x, 40); ctx.lineTo(x + Math.sin(a) * 9, 40 + Math.cos(a) * 9); ctx.moveTo(x, 40); ctx.lineTo(x - Math.sin(a) * 9, 40 + Math.cos(a) * 9); ctx.stroke();
      }
    });
    ctx.lineWidth = 1;
    D.text(ctx, '동작 DB: 파랑 걷기 · 빨강 달리기', 160, 63, { size: 8, align: 'center' });
    const hip = { x: s.x, y: 120 };
    const foot = (sgn) => ({ x: hip.x + Math.sin(s.a * sgn) * 30, y: hip.y + Math.cos(s.a * sgn) * 30 });
    const chest = { x: hip.x + 3, y: hip.y - 22 };
    limb(ctx, hip, foot(1), 5, '#3e63dd'); limb(ctx, hip, foot(-1), 5, '#2c3340');
    limb(ctx, chest, hip, 7);
    limb(ctx, chest, { x: chest.x - Math.sin(s.a) * 18, y: chest.y + 16 }, 4);
    head(ctx, { x: chest.x + 1, y: chest.y - 10 });
    D.text(ctx, `다리가 툭 튄 횟수 ${s.pops}`, 312, 80, { size: 10, color: D.C.white, bg: s.pops > 0 ? D.C.off : D.C.on, align: 'right' });
    D.text(ctx, '2D 시뮬레이션 (코드 드로잉 인형)', 8, 80, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.6)' });
    D.drawPopups(ctx, s);
  },
};
