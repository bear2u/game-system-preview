// 반사 단위가 함께 쓰는 호숫가 장면 (공용 엔진은 건드리지 않는다).
// 수면 y=WATER 위는 "화면에 보이는 장면", 아래는 반사가 그려지는 물웅덩이.
import * as D from './draw.js';
import { heroBody, HERO_DRAW_H } from './presets.js';
import { step } from '../core/platformer.js';

export const WATER = 64;
export const H = D.PANEL_H;
export const WATER_COLOR = '#24405c';
export const TOWER = { x: 262, h: 104 };
export const TREE = { x: 64, h: 64 };
export const GEM_X = 168;
const FLOOR = [{ x: -100, y: WATER, w: 520, h: 120 }];

// 키 입력으로 걷고 뛰는 주인공 + 위아래로 떠오르는 보석
export function initActors() {
  const body = heroBody(110, WATER);
  body.facing = 1;
  return { body, gem: gemAt(0) };
}

export function gemAt(frame) {
  return { x: GEM_X, y: 18 - Math.max(0, Math.sin((frame / 110) * Math.PI * 2)) * 58, h: 14 };
}

export function stepActors(s, inp, frame) {
  if (inp.right) s.body.facing = 1;
  if (inp.left) s.body.facing = -1;
  step(s.body, inp, { solids: FLOOR }, {});
  s.gem = gemAt(frame);
}

// 화면에 보이는 물체들의 세로 범위 (SSR 판정용)
export function objectRects(s) {
  const b = s.body;
  return {
    tower: { x: TOWER.x - 18, y: WATER - TOWER.h, w: 36, h: TOWER.h },
    tree: { x: TREE.x - 32, y: WATER - TREE.h, w: 64, h: TREE.h },
    hero: { x: b.x + b.w / 2 - HERO_DRAW_H / 2, y: b.y + b.h - HERO_DRAW_H, w: HERO_DRAW_H, h: HERO_DRAW_H },
    gem: { x: s.gem.x - 7, y: s.gem.y - s.gem.h, w: 14, h: s.gem.h },
  };
}

// 하늘(화면 위 바깥까지)과 정적인 배경
export function drawStatic(ctx, assets, { w = 320 } = {}) {
  const g = ctx.createLinearGradient(0, -60, 0, WATER);
  g.addColorStop(0, '#5fb4f0'); g.addColorStop(1, '#e8f7ff');
  ctx.fillStyle = g;
  ctx.fillRect(-10, -140, w + 20, WATER + 140);
  ctx.fillStyle = '#b9e3c6';
  ctx.beginPath(); ctx.moveTo(-10, WATER);
  for (let x = -10; x <= w + 10; x += 20) ctx.lineTo(x, WATER - 12 - Math.sin(x * 0.04) * 6);
  ctx.lineTo(w + 10, WATER); ctx.fill();
  if (assets.tower) D.sprite(ctx, assets.tower, TOWER.x, WATER + 1, TOWER.h);
  if (assets.tree) D.sprite(ctx, assets.tree, TREE.x, WATER + 2, TREE.h);
}

export function drawDynamic(ctx, s, assets) {
  const b = s.body;
  if (assets.gem) D.sprite(ctx, assets.gem, s.gem.x, s.gem.y, s.gem.h + 2);
  if (assets.hero) D.sprite(ctx, assets.hero, b.x + b.w / 2, b.y + b.h + 1, HERO_DRAW_H, { flip: b.facing < 0 });
}

export function drawWorld(ctx, s, assets, o) {
  drawStatic(ctx, assets, o);
  drawDynamic(ctx, s, assets);
}

// 수면 아래 물 바탕. 반사를 그리기 전에 깐다.
export function drawWaterBase(ctx, w = 320) {
  ctx.fillStyle = WATER_COLOR;
  ctx.fillRect(0, WATER, w, H - WATER);
}

// 반사 위에 덮는 물빛과 수면 선
export function drawWaterTop(ctx, w = 320) {
  ctx.fillStyle = 'rgba(20,48,80,0.28)';
  ctx.fillRect(0, WATER, w, H - WATER);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(0, WATER, w, 2);
}

// 수면을 축으로 위아래를 뒤집어 fn(ctx)를 다시 그린다 (평면 반사).
export function drawMirrored(ctx, fn, { w = 320, alpha = 0.8 } = {}) {
  ctx.save();
  ctx.beginPath(); ctx.rect(0, WATER, w, H - WATER); ctx.clip();
  ctx.globalAlpha = alpha;
  ctx.translate(0, 2 * WATER);
  ctx.scale(1, -1);
  fn(ctx);
  ctx.restore();
}

// 패널마다 따로 쓰는 오프스크린 버퍼 (draw에서만 만든다: simulate.mjs는 캔버스가 없다)
const buffers = new Map();
export function buffer(key, w, h) {
  let b = buffers.get(key);
  if (!b || b.width !== w || b.height !== h) { b = new OffscreenCanvas(w, h); buffers.set(key, b); }
  const c = b.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1; c.filter = 'none';
  c.clearRect(0, 0, w, h);
  return { canvas: b, ctx: c };
}

export function tag(ctx, str, w = 320, y = 172) {
  D.text(ctx, str, w - 6, y, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.72)', align: 'right' });
}

export function card(ctx, str, x, y, color = 'rgba(27,31,39,0.75)', align = 'left') {
  D.text(ctx, str, x, y, { size: 9, color: D.C.white, bg: color, align });
}
