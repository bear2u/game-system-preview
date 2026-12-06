import * as D from '../src/engine/draw.js';
import { keepsPlaying, motivation, PLAY_THRESHOLD } from '../src/core/fun-a.js';
import { card, ground, coin } from '../src/engine/fun-a-ui.js';

const GROUND = 140;
const REMOVE = 130; // 이 프레임부터 보상을 모두 뺀다
const BEAT = 24;
const SCALE = 36; // 마음 1 = 36px

export default {
  id: 'fun-motivation',
  keys: [],
  frames: 280,
  variants: [
    { label: '개념', color: D.C.off, sub: '외재 동기: 동전 때문에 바위를 캠', params: { intrinsic: 0.3, extrinsic: 1.0, act: 'grind' } },
    { label: '개념', color: D.C.on, sub: '내재 동기: 뛰어노는 것 자체가 재미', params: { intrinsic: 1.3, extrinsic: 0.5, act: 'play' } },
  ],
  init: () => ({ below: 0, playing: true, quitAt: null, hx: 92, coins: 0, beat: 0, keepFrames: 0, rewardsOn: true, f: 0, popups: [] }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    s.rewardsOn = frame < REMOVE;
    if (frame === REMOVE) D.popup(s, '보상을 모두 뺌', 110, 62, D.C.ink, 50);
    const want = keepsPlaying(params, s.rewardsOn);
    s.below = want ? 0 : s.below + 1;
    if (s.playing && s.below >= 30) { s.playing = false; s.quitAt = frame; D.popup(s, '재미없다, 그만', 92, 88, D.C.off, 50); }
    if (s.playing) {
      s.beat = frame % BEAT;
      if (s.beat === 0 && frame > 0) {
        if (s.rewardsOn) { s.coins++; D.popup(s, '+1', params.act === 'grind' ? 128 : 112, 96, '#c98f00', 20); }
      }
      if (!s.rewardsOn) s.keepFrames++;
    } else if (frame - s.quitAt > 24) s.hx -= 2.2;
  },
  trace: (s) => ({ playing: s.playing, coins: s.coins, keep: s.keepFrames }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    ground(ctx, 320, GROUND);
    const k = s.beat / BEAT;
    if (params.act === 'grind') {
      ctx.fillStyle = '#8f8981';
      ctx.beginPath(); ctx.moveTo(112, GROUND); ctx.lineTo(118, GROUND - 26); ctx.lineTo(136, GROUND - 32); ctx.lineTo(150, GROUND - 14); ctx.lineTo(152, GROUND); ctx.fill();
      const swing = s.playing && k < 0.25;
      D.sprite(ctx, assets.hero, s.hx, GROUND + 1, 40, { rot: swing ? 0.35 : 0, flip: !s.playing && s.f - s.quitAt > 24 });
    } else {
      // 두 발판 사이를 공중제비로 오간다
      D.solids(ctx, [{ x: 64, y: GROUND - 20, w: 34, h: 20 }, { x: 130, y: GROUND - 20, w: 34, h: 20 }]);
      const leg = Math.floor(s.f / BEAT) % 2;
      const x0 = leg ? 147 : 81, x1 = leg ? 81 : 147;
      const x = x0 + (x1 - x0) * k, y = GROUND - 20 - Math.sin(k * Math.PI) * 40;
      D.sprite(ctx, assets.hero, x, y + 1, 36, { rot: k * Math.PI * 2 * (leg ? -1 : 1), pivot: 'center', flip: !!leg });
    }
    if (s.rewardsOn && params.act === 'grind') coin(ctx, 136, GROUND - 40 - k * 6, 5);
    // 마음 막대: 내재(초록) + 외재(금색), 점선은 계속할 기준
    const bx = 228, base = 150;
    card(ctx, bx - 14, 30, 100, 136);
    D.text(ctx, '하고 싶은 마음', bx - 6, 40, { size: 9 });
    const hi = params.intrinsic * SCALE, he = s.rewardsOn ? params.extrinsic * SCALE : 0;
    ctx.fillStyle = D.C.on; ctx.fillRect(bx, base - hi, 26, hi);
    ctx.fillStyle = '#f5b700'; ctx.fillRect(bx, base - hi - he, 26, he);
    const ty = base - PLAY_THRESHOLD * SCALE;
    ctx.strokeStyle = D.C.ink; ctx.setLineDash([3, 2]); ctx.beginPath(); ctx.moveTo(bx - 6, ty); ctx.lineTo(bx + 34, ty); ctx.stroke(); ctx.setLineDash([]);
    D.text(ctx, '기준', bx + 36, ty, { size: 8 });
    D.text(ctx, '내재', bx + 30, base - hi / 2, { size: 8, color: D.C.on });
    if (he) D.text(ctx, '외재', bx + 30, base - hi - he / 2, { size: 8, color: '#c98f00' });
    D.text(ctx, `${motivation(params, s.rewardsOn).toFixed(1)}`, bx + 13, base - hi - he - 8, { size: 9, align: 'center' });
    D.text(ctx, s.rewardsOn ? '보상 있음' : '보상 없음', bx - 6, 158, { size: 9, color: D.C.white, bg: s.rewardsOn ? '#c98f00' : '#6b7280' });
    const status = s.playing ? (s.rewardsOn ? `플레이 중 · 동전 ${s.coins}` : `보상 없이 계속 ${(s.keepFrames / 60).toFixed(1)}초`) : `보상 뺀 뒤 ${((s.quitAt - REMOVE) / 60).toFixed(1)}초 만에 그만둠`;
    D.text(ctx, status, 8, 164, { size: 10, color: D.C.white, bg: s.playing ? (s.rewardsOn ? D.C.ink : D.C.on) : D.C.off });
    D.text(ctx, '가상의 플레이어', 8, 32, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.6)' });
    D.drawPopups(ctx, s);
  },
};
