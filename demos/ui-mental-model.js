import * as D from '../src/engine/draw.js';

const KEY = '열기';
const GROUND = 136;
const CHEST_X = 200;
const OPEN_AT = 84;
const STOP_X = 168;

// 플레이어 머릿속 그림(말풍선)
function thought(ctx, x, y, str, color = D.C.ink) {
  ctx.fillStyle = D.C.white;
  ctx.beginPath(); ctx.arc(x - 30, y + 18, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x - 24, y + 12, 4, 0, Math.PI * 2); ctx.fill();
  D.text(ctx, str, x, y, { size: 10, color, bg: D.C.white, align: 'center', pad: 5 });
}

export default {
  id: 'ui-mental-model',
  keys: ['right', KEY],
  frames: 210,
  variants: [
    { label: '개념', color: D.C.off, sub: '어긋남: 아무 표시 없이 상자가 깨묾', params: { mimic: true } },
    { label: '개념', color: D.C.on, sub: '맞음: 상자를 열면 아이템이 나옴', params: { mimic: false } },
  ],
  input: (f) => ({ right: f >= 8 && f < 8 + (STOP_X - 40) / 2, [KEY]: f >= OPEN_AT && f < OPEN_AT + 6 }),
  init: () => ({ x: 40, prev: false, openAt: null, f: 0, hp: 100 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (inp.right) s.x += 2;
    const pressed = inp[KEY] && !s.prev;
    s.prev = inp[KEY];
    if (pressed) {
      s.openAt = frame;
      if (params.mimic) { s.hp -= 30; D.popup(s, '-30', s.x, GROUND - 52, D.C.off, 40); }
      else D.popup(s, '보석 획득', CHEST_X, GROUND - 56, D.C.on, 50);
    }
  },
  draw(ctx, s, { params, assets }) {
    D.background(ctx, { hills: false, pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 50 }]);
    const age = s.openAt === null ? -1 : s.f - s.openAt;
    // 상자
    if (params.mimic && age >= 0) {
      const lunge = age < 10 ? Math.sin((age / 10) * Math.PI) * 14 : 0;
      const cx = CHEST_X - lunge;
      D.sprite(ctx, assets.crate, cx, GROUND + 1, 26, { flash: age < 8 ? 0.6 : 0 });
      ctx.fillStyle = '#3a0f12'; ctx.fillRect(cx - 12, GROUND - 16, 24, 8);
      ctx.fillStyle = D.C.white;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(cx - 12 + i * 6, GROUND - 16); ctx.lineTo(cx - 9 + i * 6, GROUND - 11); ctx.lineTo(cx - 6 + i * 6, GROUND - 16); ctx.fill(); }
      ctx.fillStyle = D.C.off; ctx.fillRect(cx - 7, GROUND - 22, 4, 3); ctx.fillRect(cx + 3, GROUND - 22, 4, 3);
    } else {
      D.sprite(ctx, assets.crate, CHEST_X, GROUND + 1, 26);
      if (age >= 0) D.sprite(ctx, assets.gem, CHEST_X, GROUND - 28 - Math.min(14, age), 18);
    }
    D.sprite(ctx, assets.hero, s.x, GROUND + 1, 40, { flash: params.mimic && age >= 0 && age < 8 ? 1 : 0 });
    // 머릿속 그림 → 실제 결과
    thought(ctx, 110, 50, '상자를 열면 → 아이템이 나오겠지');
    if (age >= 20) {
      const bad = params.mimic;
      D.text(ctx, bad ? '실제: 상자가 공격함 (체력 -30)' : '실제: 보석이 나옴', 14, 80, { size: 10, color: D.C.white, bg: bad ? D.C.off : D.C.on });
    }
    if (age >= 60) {
      const bad = params.mimic;
      D.text(ctx, bad ? '→ "다음 상자는 안 열어야지"' : '→ "다음 상자도 열어 봐야지"', 160, 160, { size: 10, color: bad ? D.C.off : D.C.on, align: 'center', bg: 'rgba(255,255,255,0.85)' });
    }
    D.drawPopups(ctx, s);
  },
};
