import { safeRect, visibleFraction } from '../src/core/ui-b.js';
import * as D from '../src/engine/draw.js';
import { simTag, stat } from '../src/engine/ui-b-draw.js';

// 패널 안의 TV 화면 (16:9). HUD 좌표는 TV 화면 기준이다.
const TV = { x: 40, y: 26, w: 240, h: 135 };
const SAFE = 0.05; // 원문: 가장자리에서 5% 안쪽
const HUD = {
  edge: [
    { kind: 'hp', x: 2, y: 2, w: 62, h: 10 },
    { kind: 'score', x: 176, y: 2, w: 62, h: 13 },
    { kind: 'prompt', x: 2, y: 120, w: 64, h: 13 },
    { kind: 'map', x: 200, y: 95, w: 38, h: 38 },
  ],
  safe: [
    { kind: 'hp', x: 14, y: 9, w: 62, h: 10 },
    { kind: 'score', x: 164, y: 9, w: 62, h: 13 },
    { kind: 'prompt', x: 14, y: 113, w: 64, h: 13 },
    { kind: 'map', x: 188, y: 88, w: 38, h: 38 },
  ],
};
// 앞 40프레임은 모니터(오버스캔 0%), 이후 TV가 가장자리를 점점 잘라 5%에서 멈춘다
const overscanAt = (f) => SAFE * Math.max(0, Math.min(1, (f - 40) / 60));

export default {
  id: 'ui-safe-area',
  keys: [],
  frames: 200,
  variants: [
    { label: 'OFF', sub: 'HUD를 화면 끝에 붙임', params: { layout: 'edge' } },
    { label: 'ON', sub: 'HUD를 5% 안전 영역 안에', params: { layout: 'safe' } },
  ],
  init: () => ({ crop: 0, cut: 0 }),
  update(s, inp, { frame, params }) {
    s.crop = overscanAt(frame);
    const visible = safeRect(TV.w, TV.h, s.crop);
    s.cut = HUD[params.layout].filter((e) => visibleFraction(e, visible) < 0.999).length;
  },
  trace: (s) => ({ crop: +(s.crop * 100).toFixed(1), cut: s.cut }),
  draw(ctx, s, { assets, params }) {
    ctx.fillStyle = '#3a3f4b'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#14171d'; D.roundRect(ctx, TV.x - 6, TV.y - 6, TV.w + 12, TV.h + 12, 6); ctx.fill();
    ctx.save();
    ctx.translate(TV.x, TV.y);
    ctx.beginPath(); ctx.rect(0, 0, TV.w, TV.h); ctx.clip();
    const g = ctx.createLinearGradient(0, 0, 0, TV.h);
    g.addColorStop(0, D.C.skyTop); g.addColorStop(1, D.C.skyBottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, TV.w, TV.h);
    ctx.fillStyle = D.C.grass; ctx.fillRect(0, 100, TV.w, 35);
    D.sprite(ctx, assets.hero, 100, 101, 36);
    D.sprite(ctx, assets.crate, 140, 101, 20);
    for (const e of HUD[params.layout]) hud(ctx, e);
    // 안전 영역 안내선 (5%)
    const sr = safeRect(TV.w, TV.h, SAFE);
    ctx.strokeStyle = D.C.accent; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5;
    ctx.strokeRect(sr.x, sr.y, sr.w, sr.h); ctx.setLineDash([]); ctx.lineWidth = 1;
    // TV 오버스캔: 가장자리가 잘려 보이지 않는다
    const v = safeRect(TV.w, TV.h, s.crop);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, TV.w, v.y); ctx.fillRect(0, v.y + v.h, TV.w, TV.h);
    ctx.fillRect(0, 0, v.x, TV.h); ctx.fillRect(v.x + v.w, 0, TV.w, TV.h);
    ctx.restore();
    simTag(ctx, 320, 'TV 오버스캔 시뮬레이션');
    D.text(ctx, `오버스캔 ${(s.crop * 100).toFixed(1)}%`, TV.x + TV.w / 2, TV.y + 42, { size: 10, color: D.C.ink, bg: 'rgba(255,255,255,0.8)', align: 'center' });
    D.text(ctx, '점선: 안전 영역 5%', 8, 171, { size: 9, color: D.C.accent });
    stat(ctx, `잘린 HUD ${s.cut}/4`, 312, 171, s.cut === 0, 'right');
  },
};

function hud(ctx, e) {
  if (e.kind === 'hp') {
    D.text(ctx, 'HP', e.x + 1, e.y + 5, { size: 9, color: D.C.ink });
    ctx.fillStyle = 'rgba(27,31,39,0.7)'; ctx.fillRect(e.x + 16, e.y + 1, e.w - 16, e.h - 2);
    ctx.fillStyle = D.C.off; ctx.fillRect(e.x + 17, e.y + 2, (e.w - 18) * 0.7, e.h - 4);
  } else if (e.kind === 'score') {
    ctx.fillStyle = 'rgba(27,31,39,0.75)'; D.roundRect(ctx, e.x, e.y, e.w, e.h, 3); ctx.fill();
    D.text(ctx, '점수 1200', e.x + e.w / 2, e.y + e.h / 2, { size: 9, color: D.C.white, align: 'center' });
  } else if (e.kind === 'prompt') {
    ctx.fillStyle = 'rgba(27,31,39,0.75)'; D.roundRect(ctx, e.x, e.y, e.w, e.h, 3); ctx.fill();
    ctx.fillStyle = D.C.on; ctx.beginPath(); ctx.arc(e.x + 7, e.y + e.h / 2, 5, 0, Math.PI * 2); ctx.fill();
    D.text(ctx, 'A', e.x + 7, e.y + e.h / 2, { size: 8, color: D.C.white, align: 'center' });
    D.text(ctx, '상자 열기', e.x + 15, e.y + e.h / 2, { size: 9, color: D.C.white });
  } else {
    ctx.fillStyle = 'rgba(27,31,39,0.75)'; ctx.fillRect(e.x, e.y, e.w, e.h);
    ctx.strokeStyle = D.C.white; ctx.strokeRect(e.x + 0.5, e.y + 0.5, e.w - 1, e.h - 1);
    ctx.fillStyle = D.C.accent; ctx.beginPath(); ctx.arc(e.x + e.w / 2, e.y + e.h / 2, 3, 0, Math.PI * 2); ctx.fill();
  }
}
