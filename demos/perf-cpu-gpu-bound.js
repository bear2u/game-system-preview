import { gpuMs, frameMs } from '../src/core/perf-a.js';
import * as D from '../src/engine/draw.js';
import { simTag, card, dashed, MUTED, PAPER } from '../src/engine/perf-a-ui.js';

const KEY = '해상도 50%';
const SW = 70; // 이 프레임부터 해상도를 절반으로
export const BOUND = {
  cpu: { cpu: 22, gpu: { vertex: 3, fill: 9 } }, // AI 유닛이 많은 장면
  gpu: { cpu: 8, gpu: { vertex: 3, fill: 21 } }, // 빛 효과가 많은 장면
};
const rand = D.rng(3);
const UNITS = Array.from({ length: 120 }, () => ({ x: 8 + rand() * 292, y: 30 + rand() * 24, c: ['#3e63dd', '#e5484d', '#ffb224'][Math.floor(rand() * 3)] }));

function crowd(c) {
  c.fillStyle = '#9fd68a'; c.fillRect(0, 0, 308, 60);
  c.fillStyle = '#cdeeff'; c.fillRect(0, 0, 308, 22);
  for (const u of UNITS) { c.fillStyle = u.c; c.fillRect(u.x - 1.5, u.y - 2, 3, 5); c.fillStyle = '#f2c9a0'; c.fillRect(u.x - 1, u.y - 4.5, 2, 2); }
}
function glow(c) {
  const g = c.createLinearGradient(0, 0, 0, 60); g.addColorStop(0, '#2b2d6e'); g.addColorStop(1, '#f08a5d');
  c.fillStyle = g; c.fillRect(0, 0, 308, 60);
  for (let r = 22; r > 0; r -= 4) { c.fillStyle = `rgba(255,230,150,${0.18 + (22 - r) * 0.03})`; c.beginPath(); c.arc(154, 36, r, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = '#1d3c5a'; c.fillRect(0, 40, 308, 20);
  for (let y = 42; y < 60; y += 3) { c.fillStyle = 'rgba(255,220,140,0.6)'; c.fillRect(154 - (y - 36) * 2, y, (y - 36) * 4, 1); }
  for (let x = 6; x < 308; x += 22) { c.fillStyle = '#0f1f2e'; c.beginPath(); c.moveTo(x, 40); c.lineTo(x + 6, 24); c.lineTo(x + 12, 40); c.fill(); }
}

export default {
  id: 'perf-cpu-gpu-bound',
  keys: [KEY],
  frames: 180,
  variants: [
    { label: '개념', color: D.C.info, sub: 'AI 유닛 120명이 생각하는 장면', params: { kind: 'cpu' } },
    { label: '개념', color: D.C.info, sub: '빛 효과가 화면을 가득 채운 장면', params: { kind: 'gpu' } },
  ],
  input: (f) => ({ [KEY]: f >= SW }),
  init: ({ params }) => {
    const m = BOUND[params.kind];
    const before = { cpu: m.cpu, gpu: gpuMs(m.gpu) };
    const after = { cpu: m.cpu, gpu: gpuMs(m.gpu, { scale: 0.5 }) };
    return { before, after, f0: frameMs(before.cpu, before.gpu), f1: frameMs(after.cpu, after.gpu) };
  },
  update() {},
  trace: (s) => ({ before: s.f0, after: s.f1, gpuAfter: s.after.gpu }),
  draw(ctx, s, { frame, params }) {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, 320, 180);
    simTag(ctx, '해상도를 낮춰 보는 실험 (개념)', 30);
    const low = frame >= SW;
    const sc = low ? 0.5 : 1;
    // 장면을 그 해상도로 그린 뒤 화면 크기로 늘린다 (절반이면 계단이 보인다)
    if (typeof OffscreenCanvas !== 'undefined') {
      const off = new OffscreenCanvas(308 * sc, 60 * sc);
      const c = off.getContext('2d'); c.scale(sc, sc);
      (params.kind === 'cpu' ? crowd : glow)(c);
      ctx.imageSmoothingEnabled = false; ctx.drawImage(off, 6, 38, 308, 60); ctx.imageSmoothingEnabled = true;
    }
    D.text(ctx, low ? '화면 154×30 (50%)' : '화면 308×60 (100%)', 10, 46, { size: 8, color: D.C.white, bg: low ? D.C.accent : 'rgba(27,31,39,0.6)' });
    // CPU·GPU 시간 막대: 앞 프레임과 겹쳐 일하므로 더 긴 쪽이 프레임 시간
    const k = Math.min(1, Math.max(0, (frame - SW) / 12));
    const cur = { cpu: s.before.cpu + (s.after.cpu - s.before.cpu) * k, gpu: s.before.gpu + (s.after.gpu - s.before.gpu) * k };
    card(ctx, 4, 102, 312, 46);
    const X = 40, PX = 8.5;
    [['CPU', cur.cpu], ['GPU', cur.gpu]].forEach(([name, ms], i) => {
      const y = 110 + i * 18;
      const slow = ms >= Math.max(cur.cpu, cur.gpu) - 1e-6;
      D.text(ctx, name, 10, y + 5, { size: 10 });
      ctx.fillStyle = slow ? D.C.off : '#8b93a7'; ctx.fillRect(X, y, ms * PX, 10);
      D.text(ctx, `${ms.toFixed(1)}ms`, X + ms * PX + 4, y + 5, { size: 9 });
    });
    dashed(ctx, X + (1000 / 60) * PX, 105, X + (1000 / 60) * PX, 145, D.C.ink);
    D.text(ctx, '16.7', X + (1000 / 60) * PX + 2, 141, { size: 7, color: MUTED });
    const fms = Math.max(cur.cpu, cur.gpu);
    if (!low) D.text(ctx, `프레임 = 더 느린 쪽 ${fms.toFixed(1)}ms (${Math.round(1000 / fms)}fps)`, 160, 162, { size: 10, align: 'center', color: D.C.white, bg: D.C.ink });
    else {
      const same = Math.abs(s.f1 - s.f0) < 0.5;
      D.text(ctx, `${s.f0.toFixed(1)} → ${fms.toFixed(1)}ms (${Math.round(1000 / s.f0)} → ${Math.round(1000 / fms)}fps)`, 160, 156, { size: 9, align: 'center' });
      if (k >= 1) D.text(ctx, same ? '그대로 → CPU 병목' : '바로 빨라짐 → GPU 병목', 160, 171, { size: 11, align: 'center', color: D.C.white, bg: same ? D.C.off : D.C.on });
    }
  },
};
