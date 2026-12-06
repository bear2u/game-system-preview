import * as D from '../src/engine/draw.js';
import { GROUND, lamp } from '../src/engine/shadow-scene.js';
import { capsuleShadow } from '../src/core/shadow.js';

const LAMP = { x: 190, y: 36 };
const H = 40, R = 7;
const jumpAt = (f, a) => (f >= a && f < a + 36 ? Math.round(Math.sin(((f - a) / 36) * Math.PI) * 34) : 0);
const heroAt = (f) => ({ x: 30 + Math.round(Math.min(1, f / 180) * 260), gap: jumpAt(f, 40) + jumpAt(f, 125) });

export default {
  id: 'shadow-capsule',
  keys: [],
  frames: 190,
  variants: [
    { label: 'OFF', sub: '캐릭터 그림자 없음', params: { capsule: false } },
    { label: 'ON', sub: '캡슐(알약) 1개로 본 부드러운 그림자', params: { capsule: true } },
  ],
  init: () => ({ hero: heroAt(0) }),
  update(s, inp, { frame }) {
    s.hero = heroAt(frame);
    const b = GROUND - s.hero.gap;
    s.shadow = capsuleShadow({ x: s.hero.x, bottom: b, top: b - H, radius: R, groundY: GROUND, light: LAMP, fade: 60, maxAlpha: 0.7 });
  },
  draw(ctx, s, { params, assets }) {
    // 저녁 하늘은 단색으로 (그라데이션+어둡게 덮기는 GIF 용량을 크게 키운다)
    ctx.fillStyle = '#3a4766'; ctx.fillRect(0, 0, 320, GROUND);
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    lamp(ctx, LAMP.x, LAMP.y);
    const { hero, shadow: sh } = s;
    const feet = GROUND + 1 - hero.gap;
    if (params.capsule && sh && sh.alpha > 0.01) {
      // 화면에서 잘 보이게: 최소 40px 길이로 가로등 반대쪽으로 늘리고, 진한 가운데 + 옅은 테두리로 그린다
      const away = hero.x >= LAMP.x ? 1 : -1;
      let x0 = sh.x0, x1 = sh.x1;
      if (x1 - x0 < 40) { if (away > 0) x1 = x0 + 40; else x0 = x1 - 40; }
      const cx = (x0 + x1) / 2, rx = (x1 - x0) / 2, k = sh.alpha / 0.7;
      ctx.fillStyle = `rgba(0,0,0,${(0.35 * k).toFixed(2)})`;
      ctx.beginPath(); ctx.ellipse(cx, GROUND + 2, rx + 4, 8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = `rgba(0,0,0,${(0.8 * k).toFixed(2)})`;
      ctx.beginPath(); ctx.ellipse(cx, GROUND + 2, rx, 5.5, 0, 0, 7); ctx.fill();
      s.shownLen = Math.round(x1 - x0);
    }
    D.sprite(ctx, assets.hero, hero.x, feet, H + 6, { flip: false });
    if (params.capsule) {
      // 캐릭터를 대신하는 캡슐 윤곽
      ctx.strokeStyle = '#7cffb2'; ctx.lineWidth = 2; ctx.setLineDash([4, 2]);
      D.roundRect(ctx, hero.x - R, feet - 1 - H, R * 2, H, R); ctx.stroke();
      ctx.setLineDash([]); ctx.lineWidth = 1;
      const pct = sh ? Math.round((sh.alpha / 0.7) * 100) : 0;
      D.text(ctx, `그림자 진하기 ${pct}% · 길이 ${s.shownLen ?? 0}px`, 160, 162, { size: 10, color: D.C.white, bg: D.C.on, align: 'center' });
    } else {
      D.text(ctx, '점프 중 어디에 내려앉을지, 땅에 붙었는지 안 보임', 160, 162, { size: 9, color: D.C.white, bg: D.C.off, align: 'center' });
    }
  },
};
