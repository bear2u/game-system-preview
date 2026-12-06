import { createInputBuffer } from '../src/core/feel.js';
import * as D from '../src/engine/draw.js';

const GROUND = 140;
const ATK_LEN = 26;
const PRESSES = [14, 32, 52, 70];
export default {
  id: 'input-buffer',
  keys: ['attack'],
  frames: 170,
  variants: [
    { label: 'OFF', sub: '공격 중 누른 버튼은 무시됨', params: { window: 0 } },
    { label: 'ON', sub: '공격 중 입력을 12프레임 기억', params: { window: 12 } },
  ],
  input: (f) => ({ attack: PRESSES.some((p) => f >= p && f < p + 3) }),
  init: ({ params }) => ({ buf: createInputBuffer({ window: params.window }), atk: -1, combo: 0, popups: [], log: [] }),
  update(s, inp, { frame }) {
    if (inp.attackPressed) {
      if (s.atk < 0) s.atk = 0;
      else { s.buf.press(frame); D.popup(s, s.buf.peek(frame) ? '입력 저장' : '입력 무시', 120, 70, s.buf.peek(frame) ? D.C.info : D.C.off, 40); }
    }
    if (s.atk >= 0) {
      s.atk++;
      if (s.atk === 9) { s.combo++; s.log.push(frame); D.popup(s, `${s.combo}타`, 190, 82, D.C.on, 40); }
      if (s.atk >= ATK_LEN) {
        s.atk = -1;
        if (s.buf.take(frame)) s.atk = 0;
      }
    }
  },
  draw(ctx, s, { assets, frame }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    D.sprite(ctx, assets.blob, 200, GROUND + 1, 36);
    const a = s.atk;
    const rot = a < 0 ? 0 : a < 6 ? -0.15 : a < 12 ? 0.25 : 0.25 * (1 - (a - 12) / 14);
    D.sprite(ctx, assets.hero, 130 + (a >= 6 && a < 16 ? 6 : 0), GROUND + 1, 44, { rot });
    if (a >= 6 && a < 12) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(140, GROUND - 26, 28, -1.3, 0.3 + (a - 6) * 0.15); ctx.stroke(); ctx.lineWidth = 1;
    }
    // 공격 진행 막대 + 버퍼 표시
    D.bar(ctx, 100, 32, 120, 6, a < 0 ? 0 : a / ATK_LEN, D.C.accent, a < 0 ? '대기' : '공격 중');
    if (s.buf.peek(frame)) D.text(ctx, '버퍼에 다음 공격 대기', 160, 50, { size: 9, color: D.C.white, bg: D.C.info, align: 'center' });
    D.text(ctx, `연속 ${s.combo}타`, 312, 30, { size: 11, color: D.C.white, bg: D.C.ink, align: 'right' });
    D.drawPopups(ctx, s);
  },
};
