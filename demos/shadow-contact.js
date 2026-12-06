import * as D from '../src/engine/draw.js';
import { GROUND, scene, tag, sun } from '../src/engine/shadow-scene.js';
import { contactShadow } from '../src/core/shadow.js';

const MAX_GAP = 10;
// 물체마다 발밑 폭(바닥과 닿는 폭)과 지금 바닥에서 뜬 높이
const objects = (f) => {
  const hop = f >= 90 && f < 130 ? Math.round(Math.sin(((f - 90) / 40) * Math.PI) * 26) : 0;
  const bounce = Math.round(Math.abs(Math.sin(f / 22)) * 22);
  return [
    { name: 'crate', x: 62, foot: 32, h: 34, gap: 0 },
    { name: 'hero', x: 160, foot: 22, h: 54, gap: hop },
    { name: 'gem', x: 256, foot: 16, h: 20, gap: bounce },
  ];
};

function softEllipse(ctx, cx, cy, rx, ry, alpha) {
  for (let k = 0; k < 4; k++) {
    ctx.fillStyle = `rgba(18,26,48,${(alpha / 4).toFixed(3)})`;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx * (1 - k * 0.18), ry * (1 - k * 0.18), 0, 0, 7); ctx.fill();
  }
}

export default {
  id: 'shadow-contact',
  keys: [],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '흐린 큰 그림자만: 바닥에 붙었는지 애매', params: { contact: false } },
    { label: 'ON', sub: '접점 그림자: 닿은 곳에 짧고 진하게', params: { contact: true } },
  ],
  init: () => ({ objs: objects(0) }),
  update(s, inp, { frame }) { s.objs = objects(frame); },
  draw(ctx, s, { params, assets }) {
    scene(ctx);
    sun(ctx, 22, 46, 7);
    for (const o of s.objs) {
      // 넓고 흐린 그림자: 빛 반대쪽으로 밀려 있고, 뜰수록 더 밀리고 옅어진다
      softEllipse(ctx, o.x + o.h * 0.45 + 6 + o.gap * 0.7, GROUND + 2, o.foot * 0.6 + o.h * 0.35, 4, 0.6 * (1 - Math.min(0.5, o.gap / 60)));
      if (params.contact) {
        const a = contactShadow(o.gap, MAX_GAP);
        if (a > 0) {
          ctx.fillStyle = `rgba(10,14,24,${(a * 0.85).toFixed(2)})`;
          ctx.beginPath(); ctx.ellipse(o.x, GROUND + 1, o.foot / 2 + 4, 3.5, 0, 0, 7); ctx.fill();
        }
      }
    }
    for (const o of s.objs) {
      const feet = GROUND + 1 - o.gap;
      if (o.name === 'crate') D.sprite(ctx, assets.crate, o.x, feet, o.h);
      if (o.name === 'hero') D.sprite(ctx, assets.hero, o.x, feet, o.h);
      if (o.name === 'gem') D.sprite(ctx, assets.gem, o.x, feet, o.h);
    }
    const gem = s.objs[2];
    const a = params.contact ? Math.round(contactShadow(gem.gap, MAX_GAP) * 100) : 0;
    D.text(ctx, `보석 틈 ${gem.gap}px → 접점 그림자 ${a}%`, 250, 30, { size: 9, color: D.C.white, bg: params.contact ? D.C.on : D.C.off, align: 'center' });
    D.text(ctx, params.contact ? '닿은 물체는 밑이 진하게 붙어 보임' : '상자·캐릭터가 땅에 닿았는지 떠 있는지 구분 어려움', 160, 162, { size: 9, color: D.C.white, bg: params.contact ? D.C.on : D.C.off, align: 'center' });
  },
};
