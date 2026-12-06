import { visibleFeatures } from '../src/core/ui-a.js';
import * as D from '../src/engine/draw.js';
import { card, simTag, button } from '../src/engine/ui-a-ui.js';

const UNLOCKS = { 이동: 1, 공격: 1, 제작: 2, 강화: 3, 길드: 4, 거래: 4, 펫: 5, 업적: 5 };
const GROUND = 120;
const SPEED = 2.6;
const START_X = 30, END_X = 276;
const BLOB_X = 210;
const ATTACKS = [60, 158, 252];
const BTN_W = 35;

export default {
  id: 'ui-progressive',
  keys: ['right', 'attack'],
  frames: 280,
  variants: [
    { label: 'OFF', sub: '처음부터 기능 버튼 8개를 모두', params: { progressive: false } },
    { label: 'ON', sub: '스테이지마다 필요한 것만 하나씩', params: { progressive: true } },
  ],
  input: (f) => ({ right: f >= 6 && f < 276, attack: ATTACKS.some((a) => f >= a && f < a + 6) }),
  init: ({ params }) => ({ stage: 1, x: START_X, shown: visibleFeatures(1, { ...params, unlocks: UNLOCKS }), newAt: {}, hitAt: -99, f: 0, swing: -99 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (inp.right) s.x += SPEED;
    if (inp.attackPressed) { s.swing = frame; if (Math.abs(BLOB_X - s.x) < 50) s.hitAt = frame; }
    if (s.x >= END_X) {
      s.stage++; s.x = START_X; s.hitAt = -99;
      const next = visibleFeatures(s.stage, { ...params, unlocks: UNLOCKS });
      for (const k of next.filter((k) => !s.shown.includes(k))) {
        s.newAt[k] = frame;
        D.popup(s, `새 기능 열림: ${k}`, 160, 120, D.C.on, 60);
      }
      s.shown = next;
    }
  },
  trace: (s) => `${s.stage} ${s.shown.join(',')}`,
  draw(ctx, s, { assets, frame }) {
    D.background(ctx, { hills: false, pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 60 }]);
    simTag(ctx, 320, `${s.stage}스테이지`);
    const many = s.shown.length > 4;
    const idle = s.shown.filter((k) => UNLOCKS[k] > s.stage).length;
    D.text(ctx, `기능 버튼 ${s.shown.length}개` + (idle ? ` (아직 쓸 일 없는 것 ${idle}개)` : ''), 8, 30, { size: 9, color: D.C.white, bg: many ? D.C.off : D.C.on });
    // 깃발과 적
    ctx.fillStyle = '#5b616e'; ctx.fillRect(END_X + 14, GROUND - 40, 3, 40);
    ctx.fillStyle = D.C.accent; ctx.beginPath(); ctx.moveTo(END_X + 17, GROUND - 40); ctx.lineTo(END_X + 33, GROUND - 34); ctx.lineTo(END_X + 17, GROUND - 28); ctx.fill();
    const hitAge = s.f - s.hitAt;
    if (hitAge > 20 || s.hitAt < 0) D.sprite(ctx, assets.blob, BLOB_X, GROUND + 1, 24, { flip: true, alpha: s.hitAt < 0 ? 1 : 0 });
    if (hitAge >= 0 && hitAge <= 20) D.sprite(ctx, assets.blob, BLOB_X, GROUND + 1, 24, { flip: true, alpha: 1 - hitAge / 20, flash: 1 - hitAge / 20 });
    D.sprite(ctx, assets.hero, s.x, GROUND + 1, 40);
    // 아래 기능 줄
    card(ctx, 6, 140, 308, 32, 'rgba(27,31,39,0.82)');
    s.shown.forEach((k, i) => {
      const x = 10 + i * (BTN_W + 3.4);
      const isNew = s.newAt[k] !== undefined && s.f - s.newAt[k] < 70;
      const active = (k === '이동' && frame > 6 && frame < 276) || (k === '공격' && s.f - s.swing < 10);
      const unusedYet = UNLOCKS[k] > s.stage; // 아직 이 스테이지에서 쓸 일이 없는 기능
      button(ctx, x, 146, BTN_W, 20, k, {
        fill: active ? D.C.accent : isNew ? D.C.on : unusedYet ? '#4a5263' : '#3e63dd',
        color: active ? D.C.ink : D.C.white, size: 9,
        stroke: isNew && Math.floor(s.f / 6) % 2 ? D.C.white : null,
      });
    });
    D.drawPopups(ctx, s);
  },
};
