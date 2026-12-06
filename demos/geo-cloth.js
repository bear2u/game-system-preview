import { createBody, step } from '../src/core/platformer.js';
import { createCloth, stepCloth } from '../src/core/geo.js';
import * as D from '../src/engine/draw.js';
import { card, arrow, drawCloth } from '../src/engine/geo-ui.js';

const GROUND = 150;
const solids = [{ x: 0, y: GROUND, w: 320, h: 30 }];
const POLE = { x: 262, top: 40 };
const gust = (f) => 0.05 + 0.13 * Math.max(0, Math.sin(f * 0.045 - 0.6));

// 망토: 3열 x 9행(간격 5px). 윗줄 3점을 어깨에 고정.
const capePins = (b, facing) => {
  const sx = b.x + b.w / 2 - facing * 4, sy = b.y + 14;
  return [0, 1, 2].map((c) => ({ i: c, x: sx - facing * (c - 1) * 3, y: sy + c }));
};
const flagPins = (cl) => Array.from({ length: cl.rows }, (_, r) => ({ i: r * cl.cols, x: POLE.x, y: POLE.top + r * 6 }));

export default {
  id: 'geo-cloth',
  keys: ['left', 'right', 'jump'],
  frames: 280,
  variants: [
    { label: 'OFF', sub: '딱딱한 판: 모양 고정', params: { cloth: false } },
    { label: 'ON', sub: '질점-스프링(Verlet) 천', params: { cloth: true } },
  ],
  input: (f) => ({ right: f >= 20 && f < 110, jump: f >= 70 && f < 80, left: f >= 170 && f < 235 }),
  init() {
    const body = createBody({ x: 40, y: GROUND - 38, w: 14, h: 38 });
    body.grounded = true;
    const cape = createCloth({ cols: 3, rows: 9, spacing: 5, x: 40, y: GROUND - 24 });
    const flag = createCloth({ cols: 9, rows: 5, spacing: 6, x: POLE.x, y: POLE.top });
    const s = { body, cape, flag, facing: 1, tip: 0, wind: gust(0) };
    for (let k = 0; k < 40; k++) {
      stepCloth(cape, { pins: capePins(body, 1) });
      stepCloth(flag, { pins: flagPins(flag), wind: { x: s.wind, y: 0 }, gravity: 0.12 });
    }
    return s;
  },
  update(s, inp, { frame }) {
    const b = s.body;
    step(b, inp, { solids }, {});
    if (inp.right) s.facing = 1;
    if (inp.left) s.facing = -1;
    s.wind = gust(frame);
    // 달리면 몸 기준 맞바람이 생긴다(공기 저항): 바람 - 몸 속도
    stepCloth(s.cape, { pins: capePins(b, s.facing), wind: { x: s.wind * 0.8 - b.vx * 0.16, y: -b.vy * 0.03 } });
    stepCloth(s.flag, { pins: flagPins(s.flag), wind: { x: s.wind, y: 0.02 * Math.sin(frame * 0.3) }, gravity: 0.12 });
    const tip = s.cape.pts[s.cape.pts.length - 2];
    s.tip = Math.round((tip.x - (b.x + b.w / 2)) * -s.facing);
  },
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, solids);
    // 바람 세기
    const w = s.wind;
    arrow(ctx, 150, 38, 150 + w * 300, 38, 'rgba(27,31,39,0.75)', 3);
    D.text(ctx, `바람 ${w.toFixed(2)}`, 146, 38, { size: 9, align: 'right', color: D.C.ink });
    // 깃대와 깃발
    ctx.fillStyle = '#5b4636'; ctx.fillRect(POLE.x - 2, POLE.top - 4, 3, GROUND - POLE.top + 4);
    if (params.cloth) drawCloth(ctx, s.flag, [62, 99, 221]);
    else { ctx.fillStyle = 'rgb(62,99,221)'; ctx.fillRect(POLE.x, POLE.top, 48, 24); }
    // 망토(몸 뒤)
    const b = s.body, f = s.facing;
    let plateTip = 0;
    if (params.cloth) drawCloth(ctx, s.cape, [214, 56, 64]);
    else {
      const sx = b.x + b.w / 2 - f * 4, sy = b.y + 14;
      const p1 = { x: sx - f * 5, y: sy + 40 }, p2 = { x: sx - f * 15, y: sy + 38 };
      ctx.fillStyle = 'rgb(214,56,64)';
      ctx.beginPath(); ctx.moveTo(sx - f * 2, sy); ctx.lineTo(sx + f * 2, sy); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.closePath(); ctx.fill();
      // ON과 같은 정의: 아래 변 가운데가 몸 중심에서 뒤로 몇 px인가
      plateTip = Math.round(((p1.x + p2.x) / 2 - (b.x + b.w / 2)) * -f);
    }
    D.sprite(ctx, assets.hero, b.x + b.w / 2, b.y + b.h + 1, 44, { flip: f < 0 });
    const tip = params.cloth ? s.tip : plateTip;
    card(ctx, `망토 끝이 몸 뒤로 ${tip}px`, 8, 155, params.cloth);
    card(ctx, params.cloth ? '바람·달리기·점프에 따라 펄럭임' : '바람이 불어도, 달려도 그대로', 8, 170, params.cloth);
  },
};
