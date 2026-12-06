import * as D from '../src/engine/draw.js';

const GROUND = 140;
const ATK_LEN = 34; // 휘두르기 12f + 긴 후딜레이
const CANCEL_FROM = 14;
const ATK_AT = 20, DODGE_AT = 38, ARROW_AT = 30;
export default {
  id: 'animation-cancel',
  keys: ['attack', 'dodge'],
  frames: 150,
  variants: [
    { label: 'OFF', sub: '공격 동작이 끝나야 회피 가능', params: { cancel: false } },
    { label: 'ON', sub: '후반부에 회피로 캔슬', params: { cancel: true } },
  ],
  speed: (f) => (f >= 34 && f < 70 ? 0.5 : 1),
  input: (f) => ({ attack: f >= ATK_AT && f < ATK_AT + 3, dodge: f >= DODGE_AT && f < DODGE_AT + 3 }),
  init: () => ({ x: 120, atk: -1, dodge: -1, queued: false, arrow: null, hit: 0, popups: [] }),
  update(s, inp, { frame, params }) {
    if (inp.attackPressed && s.atk < 0 && s.dodge < 0) s.atk = 0;
    if (inp.dodgePressed) {
      if (s.atk < 0) s.dodge = 0;
      else if (params.cancel && s.atk >= CANCEL_FROM) { s.atk = -1; s.dodge = 0; D.popup(s, '캔슬 → 회피', s.x, 70, D.C.on, 50); }
      else D.popup(s, '동작 중 - 회피 불가', s.x, 70, D.C.off, 50);
    }
    if (s.atk >= 0 && ++s.atk >= ATK_LEN) s.atk = -1;
    if (s.dodge >= 0) { s.x -= 3.2; if (++s.dodge >= 20) s.dodge = -1; }
    if (frame === ARROW_AT) s.arrow = { x: 330 };
    if (s.arrow) {
      s.arrow.x -= 6;
      const inv = s.dodge >= 0 && s.dodge < 16;
      if (!s.arrow.done && Math.abs(s.arrow.x - s.x) < 10) {
        s.arrow.done = true;
        if (inv || s.x < 90) D.popup(s, '회피 성공', s.x, 56, D.C.on, 70);
        else { s.hit = 1; D.popup(s, '피격!', s.x, 56, D.C.off, 70); }
      }
    }
    s.hit = Math.max(0, s.hit - 0.05);
  },
  draw(ctx, s, { assets }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    const a = s.atk;
    let rot = a < 0 ? 0 : a < 5 ? -0.15 : a < 12 ? 0.3 : 0.3 * (1 - (a - 12) / 22);
    if (s.dodge >= 0) rot = -(s.dodge / 20) * Math.PI * 2;
    if (s.dodge >= 0) for (let i = 1; i <= 3; i++) D.sprite(ctx, assets.hero, s.x + i * 8, GROUND - 4, 34, { alpha: 0.18, pivot: 'center', rot: rot + i * 0.4 });
    D.sprite(ctx, assets.hero, s.x, s.dodge >= 0 ? GROUND - 4 : GROUND + 1, s.dodge >= 0 ? 34 : 44, { rot, pivot: s.dodge >= 0 ? 'center' : 'feet', flash: s.hit });
    if (a >= 5 && a < 12) { ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(s.x + 8, GROUND - 26, 28, -1.3, -0.4 + (a - 5) * 0.2); ctx.stroke(); ctx.lineWidth = 1; }
    if (s.arrow && s.arrow.x > -20) {
      ctx.fillStyle = '#5b3a24'; ctx.fillRect(s.arrow.x, GROUND - 24, 22, 2);
      ctx.fillStyle = '#c9cfdb'; ctx.beginPath(); ctx.moveTo(s.arrow.x - 5, GROUND - 23); ctx.lineTo(s.arrow.x + 2, GROUND - 27); ctx.lineTo(s.arrow.x + 2, GROUND - 19); ctx.fill();
    }
    // 공격 타임라인
    const x0 = 80, w = 160;
    ctx.fillStyle = 'rgba(27,31,39,0.6)'; ctx.fillRect(x0, 30, w, 8);
    ctx.fillStyle = D.C.off; ctx.fillRect(x0 + (12 / ATK_LEN) * w, 30, w - (12 / ATK_LEN) * w, 8);
    ctx.fillStyle = 'rgba(48,164,108,0.9)'; if (s.atk === -1 || true) ctx.fillRect(x0 + (CANCEL_FROM / ATK_LEN) * w, 40, w - (CANCEL_FROM / ATK_LEN) * w, 3);
    if (a >= 0) { ctx.fillStyle = D.C.white; ctx.fillRect(x0 + (a / ATK_LEN) * w - 1, 27, 2, 18); }
    D.text(ctx, '공격 동작 (빨강=후딜레이, 초록=캔슬 가능 구간)', 160, 52, { size: 8, align: 'center' });
    D.drawPopups(ctx, s);
  },
};
