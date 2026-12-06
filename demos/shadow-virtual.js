import * as D from '../src/engine/draw.js';
import { GROUND, shadeGrid, tag, box, sun } from '../src/engine/shadow-scene.js';
import { createShadowMap, shadowLit, rectSegs } from '../src/core/shadow.js';

// 가로 960px 세계를 카메라(320px)가 지나간다
const WORLD = 960;
const ANGLE = 0.75;
const SN = Math.sin(ANGLE), CS = Math.cos(ANGLE);
const Y_TOP = 70;
const U0 = -(GROUND + 6) * SN, U1 = WORLD * CS - Y_TOP * SN;
const objs = [60, 150, 230, 330, 410, 520, 600, 700, 790, 880].map((x, i) => {
  const h = [56, 30, 44, 24, 60, 36, 50, 28, 46, 40][i];
  return { x, y: GROUND - h, w: [10, 18, 8, 22, 12, 16, 10, 20, 8, 14][i], h };
});
const segs = objs.flatMap(rectSegs);
const SINGLE_RES = 48;
const TEXEL = 4, PAGE = 8; // 가상 지도: 칸 4px, 페이지 하나 = 8칸
const PAGE_U = TEXEL * PAGE;
const PAGES = Math.ceil((U1 - U0) / PAGE_U);
const single = createShadowMap({ angle: ANGLE, u0: U0, u1: U1, res: SINGLE_RES, segs });

function compute(s, frame) {
  s.cam = Math.round(Math.min(1, frame / 185) * (WORLD - 320));
  const a = Math.floor((s.cam * CS - (GROUND + 6) * SN - U0) / PAGE_U);
  const b = Math.floor(((s.cam + 320) * CS - Y_TOP * SN - U0) / PAGE_U);
  s.loaded ||= {};
  for (let p = a; p <= b; p++) if (s.loaded[p] === undefined) s.loaded[p] = frame;
  for (const k of Object.keys(s.loaded)) if (k < a || k > b) delete s.loaded[k];
  s.first = a; s.last = b;
  s.vmap = createShadowMap({ angle: ANGLE, u0: U0 + a * PAGE_U, u1: U0 + (b + 1) * PAGE_U, res: (b - a + 1) * PAGE, segs });
  s.f = frame;
  return s;
}

export default {
  id: 'shadow-virtual',
  keys: [],
  frames: 200,
  variants: [
    { label: 'OFF', sub: `세계 전체를 지도 1장(${SINGLE_RES}칸)으로`, params: { virtual: false } },
    { label: 'ON', sub: '가상 섀도 맵: 보이는 페이지만 촘촘히', params: { virtual: true } },
  ],
  init: () => compute({}, 0),
  update(s, inp, { frame }) { compute(s, frame); },
  draw(ctx, s, { params, assets }) {
    D.background(ctx, { hills: false, pit: false });
    const cam = s.cam;
    const map = params.virtual ? s.vmap : single;
    sun(ctx, 14, 62, 6);
    // 스크롤해도 GIF가 무겁지 않게 무늬 없는 땅
    ctx.fillStyle = D.C.dirt; ctx.fillRect(0, GROUND, 320, 40);
    ctx.fillStyle = D.C.grass; ctx.fillRect(0, GROUND, 320, 6);
    ctx.fillStyle = D.C.grassLight; ctx.fillRect(0, GROUND, 320, 2);
    shadeGrid(ctx, (x, y) => {
      const wx = x + cam;
      if (y >= GROUND - 2) return shadowLit(map, wx, GROUND, 1) ? 0 : 1;
      return shadowLit(map, wx, y, 1) ? 0 : 0.5;
    }, { y0: Y_TOP, cell: 2, max: 0.65, levels: 2 });
    ctx.save(); ctx.translate(-cam, 0);
    for (const o of objs) if (o.x + o.w > cam - 4 && o.x < cam + 324) box(ctx, o, '#6b7385');
    ctx.restore();
    D.sprite(ctx, assets.hero, 160, GROUND + 1, 36);
    // 위쪽 페이지 표
    const tx = 30, tw = 260, ty = 30, cw = tw / PAGES;
    D.text(ctx, '세계 전체 그림자 지도', tx, ty - 6, { size: 8, color: D.C.ink, bg: 'rgba(255,255,255,0.8)' });
    if (params.virtual) {
      for (let p = 0; p < PAGES; p++) {
        const on = s.loaded[p] !== undefined;
        const fresh = on && s.f - s.loaded[p] < 10 && s.loaded[p] > 0;
        ctx.fillStyle = fresh ? D.C.accent : on ? D.C.on : 'rgba(27,31,39,0.18)';
        ctx.fillRect(tx + p * cw + 0.5, ty, cw - 1, 9);
      }
      const n = s.last - s.first + 1;
      D.text(ctx, `메모리에 올린 페이지 ${n}/${PAGES} · 칸 ${TEXEL}px`, 160, ty + 20, { size: 9, color: D.C.white, bg: D.C.on, align: 'center' });
    } else {
      ctx.fillStyle = '#8b93a7'; ctx.fillRect(tx, ty, tw, 9);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      for (let i = 1; i < SINGLE_RES; i++) { const x = tx + (i * tw) / SINGLE_RES; ctx.beginPath(); ctx.moveTo(x + 0.5, ty); ctx.lineTo(x + 0.5, ty + 9); ctx.stroke(); }
      D.text(ctx, `칸 ${Math.round(single.w)}px: 넓게 펼쳐 그림자가 계단처럼 뭉개짐`, 160, ty + 20, { size: 9, color: D.C.white, bg: D.C.off, align: 'center' });
    }
    tag(ctx, '개념 (2D로 옮김)');
  },
};
