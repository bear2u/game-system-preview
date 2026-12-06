// 플랫포머 데모 공통 뼈대: 주인공 몸, 궤적, 그리기.
import { createBody, step } from '../core/platformer.js';
import * as D from './draw.js';

export const HERO_W = 14;
export const HERO_H = 38;
export const HERO_DRAW_H = 42;

export const heroBody = (x, feetY) => createBody({ x, y: feetY - HERO_H, w: HERO_W, h: HERO_H });

export function drawHero(ctx, assets, b, o = {}) {
  D.sprite(ctx, assets.hero, b.x + b.w / 2 + (o.dx || 0), b.y + b.h + 1 + (o.dy || 0), o.height || HERO_DRAW_H, { flip: (o.facing ?? b.facing ?? 1) < 0, ...o });
}

// 스크립트 입력 하나로 두 패널을 돌리는 플랫포머 데모를 만든다.
export function platformerDemo(cfg) {
  const world = { solids: cfg.solids || [], heightAt: cfg.heightAt };
  return {
    keys: ['left', 'right', 'jump'],
    frames: 180,
    ...cfg,
    init(ctx) {
      const s = { body: heroBody(cfg.start.x, cfg.start.y), trail: [], facing: 1, popups: [], parts: [], rand: D.rng(11 + ctx.index) };
      s.body.facing = 1;
      cfg.onInit?.(s, ctx);
      return s;
    },
    update(s, inp, ctx) {
      const b = s.body;
      if (b.y > 300) return;
      const input = cfg.mapInput ? cfg.mapInput(inp, s, ctx) : inp;
      if (input.right) b.facing = 1;
      if (input.left) b.facing = -1;
      cfg.beforeStep?.(s, input, ctx);
      step(b, input, world, ctx.params);
      if (ctx.frame % (cfg.trailEvery || 3) === 0) s.trail.push({ x: b.x + b.w / 2, y: b.y + b.h });
      s.parts = D.tickParticles(s.parts, 0.1);
      cfg.afterStep?.(s, input, ctx);
    },
    draw(ctx, s, c) {
      if (cfg.drawWorld) cfg.drawWorld(ctx, s, c);
      else { D.background(ctx, { pit: cfg.pit ?? true }); D.solids(ctx, world.solids); }
      cfg.drawUnder?.(ctx, s, c);
      if (cfg.showTrail !== false) D.trail(ctx, s.trail);
      if (cfg.drawBody) cfg.drawBody(ctx, s, c); else drawHero(ctx, c.assets, s.body);
      D.particles(ctx, s.parts);
      cfg.drawOver?.(ctx, s, c);
      D.drawPopups(ctx, s);
    },
  };
}

// 데모 스크립트를 만들 때 쓰는 기준 시뮬레이션: 입력 없이 떨어질 때 착지 프레임 등을 미리 계산한다.
export function simulate(start, world, params, inputAt, frames) {
  const b = heroBody(start.x, start.y);
  const log = [];
  let prev = {};
  for (let f = 0; f < frames; f++) {
    const raw = inputAt(f);
    const inp = { ...raw, jumpPressed: !!raw.jump && !prev.jump };
    step(b, inp, world, params);
    log.push({ f, x: b.x, y: b.y, grounded: b.grounded, landed: b.landed, vy: b.vy });
    prev = raw;
  }
  return log;
}

export function speedGraph(ctx, samples, { x = 214, y = 30, w = 96, h = 34, max = 3, color = D.C.info, label = '속도' } = {}) {
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  D.roundRect(ctx, x - 4, y - 4, w + 8, h + 16, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(27,31,39,0.25)';
  ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + w, y + h); ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  const n = samples.length;
  const start = Math.max(0, n - w);
  for (let i = start; i < n; i++) {
    const px = x + (i - start);
    const py = y + h - (Math.min(max, Math.abs(samples[i])) / max) * h;
    if (i === start) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.lineWidth = 1;
  D.text(ctx, label, x, y + h + 7, { size: 8, color: D.C.ink });
}
