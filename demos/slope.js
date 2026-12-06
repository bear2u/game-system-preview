import { platformerDemo, drawHero } from '../src/engine/presets.js';
import * as D from '../src/engine/draw.js';

const heightAt = (x) => (x < 60 ? 70 : x < 260 ? 70 + (x - 60) * 0.42 : 154);
const slopeAt = (x) => (x >= 60 && x < 260 ? Math.atan(0.42) : 0);
export default platformerDemo({
  id: 'slope',
  keys: ['right'],
  frames: 150,
  heightAt, start: { x: 14, y: 70 }, trailEvery: 2,
  variants: [
    { label: 'OFF', sub: '비탈에서 붕 떠서 통통 튐', params: { runSpeed: 2.6 } },
    { label: 'ON', sub: '비탈에 붙고 기울기만큼 몸을 기울임', params: { runSpeed: 2.6, slopeSnap: 6 } },
  ],
  input: (f) => ({ right: f >= 10 && f < 110 }),
  onInit: (s) => { s.airFrames = 0; s.tilt = 0; },
  afterStep(s, inp, { params }) {
    const b = s.body;
    if (!b.grounded) s.airFrames++;
    const target = params.slopeSnap && b.grounded ? slopeAt(b.x + 7) * 0.6 : 0;
    s.tilt += (target - s.tilt) * 0.3;
  },
  drawWorld(ctx) {
    D.background(ctx, { pit: false });
    ctx.fillStyle = D.C.dirt; ctx.beginPath(); ctx.moveTo(0, 180);
    for (let x = 0; x <= 320; x += 4) ctx.lineTo(x, heightAt(x));
    ctx.lineTo(320, 180); ctx.fill();
    ctx.strokeStyle = D.C.grass; ctx.lineWidth = 5; ctx.beginPath();
    for (let x = 0; x <= 320; x += 4) x ? ctx.lineTo(x, heightAt(x) + 2) : ctx.moveTo(x, heightAt(x) + 2);
    ctx.stroke(); ctx.lineWidth = 1;
  },
  drawBody(ctx, s, { assets }) { drawHero(ctx, assets, s.body, { rot: s.tilt }); },
  drawOver(ctx, s) { D.text(ctx, `공중에 뜬 프레임: ${s.airFrames}`, 312, 30, { size: 10, color: D.C.white, bg: s.airFrames > 3 ? D.C.off : D.C.on, align: 'right' }); },
});
