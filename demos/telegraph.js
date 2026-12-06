import * as D from '../src/engine/draw.js';

const GROUND = 140;
const ATTACKS = [30, 120];
const REACT = 20; // 플레이어가 신호를 보고 반응하기까지 걸리는 시간 (0.33초)
export default {
  id: 'telegraph',
  keys: [],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '예고 없이 바로 돌진', params: { windup: 4 } },
    { label: 'ON', sub: '0.5초 동안 빛나고 움츠린 뒤 돌진', params: { windup: 30 } },
  ],
  init: () => ({ bx: 230, phase: 'idle', t: 0, hy: 0, hvy: 0, cueAt: null, hit: 0, popups: [] }),
  update(s, inp, { frame, params }) {
    if (ATTACKS.includes(frame)) { s.phase = 'windup'; s.t = 0; s.cueAt = frame + (params.windup > 10 ? 0 : params.windup); }
    // 플레이어(시뮬레이션): 눈에 보이는 신호가 나온 뒤 REACT 프레임에 점프
    if (s.cueAt !== null && frame === s.cueAt + REACT && s.hy === 0) { s.hvy = -6.4; D.popup(s, '보고 점프', 120, 70, D.C.info, 40); }
    if (s.phase === 'windup' && ++s.t >= params.windup) { s.phase = 'lunge'; s.t = 0; s.cueAt = s.cueAt ?? frame; }
    if (s.phase === 'lunge') {
      s.bx -= 7; s.t++;
      if (!s.resolved && s.bx < 135) { s.resolved = true; if (s.hy > -20) { s.hit = 1; D.popup(s, '피격! 예고가 없어 못 피함', 120, 56, D.C.off, 70); } else D.popup(s, '회피 성공', 120, 56, D.C.on, 70); }
      if (s.bx < 40) { s.phase = 'back'; }
    }
    if (s.phase === 'back') { s.bx += 4; if (s.bx >= 230) { s.bx = 230; s.phase = 'idle'; s.resolved = false; s.cueAt = null; } }
    if (s.hvy || s.hy < 0) { s.hy += s.hvy; s.hvy += 0.3; if (s.hy >= 0) { s.hy = 0; s.hvy = 0; } }
    s.hit = Math.max(0, s.hit - 0.04);
  },
  draw(ctx, s, { assets, params, frame }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    D.sprite(ctx, assets.hero, 120, GROUND + 1 + s.hy, 44, { flash: s.hit });
    let flash = 0, sx = 1, sy = 1, dx = 0;
    if (s.phase === 'windup' && params.windup > 10) {
      const k = s.t / params.windup;
      flash = 0.3 + 0.4 * Math.abs(Math.sin(s.t * 0.5)); sx = 1 + 0.2 * k; sy = 1 - 0.18 * k; dx = 6 * k + Math.sin(s.t * 1.7) * 1.5;
      D.text(ctx, '!', s.bx, GROUND - 52, { size: 18, color: D.C.white, bg: D.C.off, align: 'center', weight: 900 });
    }
    if (s.phase === 'lunge') { sx = 1.25; sy = 0.85; }
    ctx.save();
    D.sprite(ctx, assets.blob, s.bx + dx, GROUND + 1, 40, { sx, sy, flash });
    ctx.restore();
    if (s.phase === 'lunge') { ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(s.bx + 24, GROUND - 10 - i * 8); ctx.lineTo(s.bx + 50, GROUND - 10 - i * 8); ctx.stroke(); } ctx.lineWidth = 1; }
    D.text(ctx, '플레이어 반응 속도 0.33초로 시뮬레이션', 8, 168, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.7)' });
    D.drawPopups(ctx, s);
  },
};
