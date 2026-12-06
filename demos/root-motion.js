import * as D from '../src/engine/draw.js';

const GROUND = 140;
const LUNGES = [16, 70, 124];
const LEN = 30;
// 애니메이션 안에 들어 있는 전진 이동량(0~36px)
const animX = (t) => (t < 6 ? -3 * (t / 6) : t < 16 ? -3 + 39 * ((t - 6) / 10) : 36);
export default {
  id: 'root-motion',
  keys: ['attack'],
  frames: 190,
  variants: [
    { label: 'OFF', sub: '그림만 앞으로, 판정은 제자리 → 끝나면 되돌아감', params: { root: false } },
    { label: 'ON', sub: '애니메이션 이동량만큼 실제 위치도 이동', params: { root: true } },
  ],
  input: (f) => ({ attack: LUNGES.some((l) => f >= l && f < l + 3) }),
  init: () => ({ x: 50, t: -1, popups: [] }),
  update(s, inp, { params }) {
    if (inp.attackPressed && s.t < 0) s.t = 0;
    if (s.t >= 0) {
      if (params.root) s.x += animX(s.t + 1) - animX(s.t);
      if (++s.t >= LEN) { if (!params.root) D.popup(s, '그림이 판정 위치로 튕겨 돌아옴', s.x + 20, 60, D.C.off, 50); s.t = -1; }
    }
  },
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    const drawn = s.x + (s.t >= 0 && !params.root ? animX(s.t) : 0);
    // 판정 상자
    ctx.strokeStyle = D.C.off; ctx.setLineDash([4, 3]); ctx.lineWidth = 2;
    ctx.strokeRect(s.x - 8, GROUND - 38, 16, 38); ctx.setLineDash([]); ctx.lineWidth = 1;
    D.text(ctx, '판정', s.x, GROUND + 12, { size: 9, color: D.C.white, bg: D.C.off, align: 'center' });
    const lean = s.t >= 6 && s.t < 16 ? 0.25 : 0;
    D.sprite(ctx, assets.hero, drawn, GROUND + 1, 44, { rot: lean });
    if (s.t >= 0 && !params.root && Math.abs(drawn - s.x) > 10) {
      ctx.strokeStyle = D.C.off; ctx.beginPath(); ctx.moveTo(s.x, GROUND - 46); ctx.lineTo(drawn, GROUND - 46); ctx.stroke();
      D.text(ctx, `어긋남 ${Math.round(drawn - s.x)}px`, (s.x + drawn) / 2, GROUND - 54, { size: 9, color: D.C.white, bg: D.C.off, align: 'center' });
    }
    D.drawPopups(ctx, s);
  },
};
