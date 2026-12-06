import * as D from '../src/engine/draw.js';
import { WATER, H, initActors, stepActors, objectRects, drawWorld, drawWaterBase, drawWaterTop, drawMirrored, buffer, tag, card } from '../src/engine/refl-scene.js';
import { ssrSample, ssrFailFraction, ssrCoverage } from '../src/core/refl.js';

const SCREEN = { waterY: WATER, top: 0 };
const FAIL = ssrFailFraction({ ...SCREEN, height: H });
const FAIL_Y = WATER + FAIL.total - FAIL.failed; // 이 줄부터 화면 위 바깥을 읽는다
const pct = (v) => `${Math.round(v * 100)}%`;

export default {
  id: 'refl-ssr',
  keys: ['left', 'right', 'jump'],
  frames: 200,
  variants: [
    { label: '정답', color: D.C.on, sub: '장면을 뒤집어 다시 그림', params: { ssr: false } },
    { label: 'SSR', color: D.C.info, sub: '화면에 보이는 픽셀만 뒤집어 씀', params: { ssr: true } },
  ],
  input: (f) => ({ right: f >= 10 && f < 75, left: f >= 110 && f < 170, jump: (f >= 34 && f < 46) || (f >= 140 && f < 152) }),
  init: () => ({ ...initActors(), cover: { gem: 1, hero: 1, tower: 1 } }),
  update(s, inp, { frame, params }) {
    stepActors(s, inp, frame);
    const r = objectRects(s);
    const was = s.cover.gem;
    for (const k of ['gem', 'hero', 'tower']) s.cover[k] = params.ssr ? ssrCoverage(r[k], SCREEN).fraction : 1;
    if (params.ssr && was > 0 && s.cover.gem === 0) D.popup(s, '보석이 화면 밖 → 반사 사라짐', 72, 116, D.C.off, 45);
    if (!params.ssr && r.gem.y + r.gem.h < 0 && frame % 110 === 25) D.popup(s, '화면 밖 보석도 비침', 72, 116, D.C.on, 45);
  },
  draw(ctx, s, { assets, params, index }) {
    drawWorld(ctx, s, assets);
    drawWaterBase(ctx);
    if (!params.ssr) {
      drawMirrored(ctx, (c) => drawWorld(c, s, assets));
    } else {
      // 화면 색 버퍼(수면 위 픽셀)만 갖고 줄마다 거울 위치를 읽는다
      const { canvas, ctx: b } = buffer(`ssr${index}`, 320, WATER);
      drawWorld(b, s, assets);
      ctx.save(); ctx.globalAlpha = 0.8;
      for (let y = WATER; y < H; y++) {
        const sy = ssrSample(y, SCREEN);
        if (sy !== null) ctx.drawImage(canvas, 0, sy, 320, 1, 0, y, 320, 1);
      }
      ctx.restore();
      ctx.fillStyle = 'rgba(229,72,77,0.22)';
      ctx.fillRect(0, FAIL_Y, 320, H - FAIL_Y);
    }
    drawWaterTop(ctx);
    if (params.ssr) {
      ctx.strokeStyle = D.C.off; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(0, FAIL_Y); ctx.lineTo(320, FAIL_Y); ctx.stroke();
      ctx.setLineDash([]); ctx.lineWidth = 1;
      card(ctx, `이 선 아래 ${FAIL.failed}/${FAIL.total}줄(${pct(FAIL.fraction)}): 화면 밖이라 정보 없음`, 6, FAIL_Y + 9, D.C.off);
    } else {
      card(ctx, '화면 밖(위)에 있는 것도 비침', 6, 137, D.C.on);
    }
    const c = s.cover;
    card(ctx, `반사에 남은 몫: 탑 ${pct(c.tower)} · 주인공 ${pct(c.hero)} · 보석 ${pct(c.gem)}`, 6, 153);
    D.drawPopups(ctx, s);
    tag(ctx, '2D 시뮬레이션');
  },
};
