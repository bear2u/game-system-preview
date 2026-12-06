import * as D from '../src/engine/draw.js';
import { GROUND, scene, shadeGrid, depthStrip, tag, platform, uRangeAt, sun } from '../src/engine/shadow-scene.js';
import { createShadowMap, shadowLit, rectSegs } from '../src/core/shadow.js';

const RES = 40;
const ANGLE = 0.38; // 해가 왼쪽 위에서 비춤
const STRIP_Y = 24;
const BIAS = 2.5; // 바닥도 깊이 줄에 들어가므로 아크네가 생기지 않을 만큼
const crate = { x: 40, y: GROUND - 24, w: 24, h: 24 };

function compute(s, frame) {
  s.f = frame;
  s.plat = { x: 120 + Math.round(Math.sin(frame / 38) * 40), y: 80, w: 56, h: 10 };
  s.gem = { x: 240, y: 62 + Math.round(Math.sin(frame / 20) * 8), w: 14, h: 14 };
  const segs = [...rectSegs(crate), ...rectSegs(s.plat), ...rectSegs(s.gem), [{ x: -200, y: GROUND }, { x: 400, y: GROUND }]];
  s.map = createShadowMap({ angle: ANGLE, ...uRangeAt(ANGLE, STRIP_Y), res: RES, segs });
  s.probeX = 70 + Math.round((frame / 240) * 240);
  return s;
}

export default {
  id: 'shadow-map',
  keys: [],
  frames: 240,
  variants: [
    { label: 'OFF', sub: '그림자 없음', params: { on: false } },
    { label: 'ON', sub: '섀도 맵: 빛에서 본 깊이 줄 40칸', params: { on: true } },
  ],
  init: () => compute({}, 0),
  update(s, inp, { frame }) { compute(s, frame); },
  draw(ctx, s, { params, assets }) {
    scene(ctx);
    sun(ctx, 22, 62, 7);
    // 공중은 칸 가운데, 바닥 띠는 바닥 표면 한 점(y=GROUND)으로 깊이 비교
    if (params.on) shadeGrid(ctx, (x, y) => (y >= GROUND - 2 ? (shadowLit(s.map, x, GROUND, BIAS) ? 0 : 1) : shadowLit(s.map, x, y, BIAS) ? 0 : 0.5), { y0: STRIP_Y + 12, max: 0.6, levels: 2 });
    D.sprite(ctx, assets.crate, crate.x + crate.w / 2, GROUND + 1, crate.h);
    platform(ctx, s.plat);
    D.sprite(ctx, assets.gem, s.gem.x + 7, s.gem.y + 14, 14);
    tag(ctx, '시뮬레이션: 2D로 옮긴 원리');
    if (!params.on) {
      D.text(ctx, '발판·보석이 땅에서 얼마나 떠 있는지 안 보임', 160, 160, { size: 9, color: D.C.white, bg: D.C.off, align: 'center' });
      return;
    }
    const i = s.map.texelAt(s.probeX, GROUND);
    depthStrip(ctx, s.map, STRIP_Y, 10, { dmin: 60, dmax: s.map.toLight(160, GROUND).d, hi: i });
    D.text(ctx, '깊이 줄: 빛에서 처음 막히는 거리 (어두울수록 가까움)', 160, STRIP_Y + 18, { size: 8, color: D.C.ink, align: 'center', bg: 'rgba(255,255,255,0.8)' });
    // 탐침: 바닥 한 점이 빛 쪽으로 올려다본 칸의 깊이와 자기 깊이를 비교
    const lit = shadowLit(s.map, s.probeX, GROUND, BIAS);
    const mine = Math.round(s.map.toLight(s.probeX, GROUND).d);
    const stored = Math.round(s.map.depth[i]);
    const back = (GROUND - 1 - STRIP_Y - 10) / s.map.L.y;
    ctx.strokeStyle = lit ? D.C.on : D.C.off; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(s.probeX, GROUND - 1); ctx.lineTo(s.probeX - s.map.L.x * back, GROUND - 1 - s.map.L.y * back); ctx.stroke();
    ctx.setLineDash([]); ctx.lineWidth = 1;
    ctx.fillStyle = lit ? D.C.on : D.C.off; ctx.beginPath(); ctx.arc(s.probeX, GROUND - 1, 4, 0, 7); ctx.fill();
    const msg = lit ? `이 점 깊이 ${mine} ≤ 줄 ${stored} → 빛` : `이 점 깊이 ${mine} > 줄 ${stored} → 그림자`;
    D.text(ctx, msg, 130, 158, { size: 10, color: D.C.white, bg: lit ? D.C.on : D.C.off, align: 'center' });
  },
};
