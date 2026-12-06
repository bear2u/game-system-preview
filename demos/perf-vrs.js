import { vrsRates, shadingCount, applyVrs } from '../src/core/perf-c.js';
import * as D from '../src/engine/draw.js';
import { tag } from '../src/engine/perf-c-ui.js';

const TILE = 20, TX = 16, TY = 9, GROUND = 146;
const CAVE = { x: 240, y: 40, w: 80, h: GROUND - 40 }; // 어두운 동굴 (오른쪽)
const isDark = (tx, ty) => tx * TILE >= CAVE.x && ty * TILE >= CAVE.y && (ty + 1) * TILE <= GROUND;
const RATE_COLOR = { 1: 'rgba(48,164,108,0.45)', 2: 'rgba(255,178,36,0.5)', 4: 'rgba(229,72,77,0.5)' };
const heroX = (f) => 30 + Math.min(1, f / 200) * 250;
const OVERLAY = (f) => f >= 110 && f < 170;

function scene(o, s, assets) {
  D.background(o, { pit: false });
  D.solids(o, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
  o.fillStyle = '#1d2230'; o.fillRect(CAVE.x, CAVE.y, CAVE.w, CAVE.h);
  o.fillStyle = '#2a3142'; o.fillRect(CAVE.x, CAVE.y, 6, CAVE.h);
  D.sprite(o, assets.tree, 36, GROUND + 2, 62);
  D.sprite(o, assets.tower, 216, GROUND + 2, 64);
  D.sprite(o, assets.hero, s.hx, GROUND + 1, 44, { alpha: s.hx > CAVE.x ? 0.55 : 1 });
}

let full = null, out = null;

export default {
  id: 'perf-vrs',
  keys: ['right'],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '모든 픽셀을 하나씩 칠함', params: { vrs: false } },
    { label: 'ON', sub: '가장자리 2×2, 어두운 곳 4×4', params: { vrs: true } },
  ],
  input: (f) => ({ right: f < 200 }),
  init: ({ params }) => {
    const rates = params.vrs ? vrsRates(TX, TY, isDark) : new Array(TX * TY).fill(1);
    return { rates, count: shadingCount(rates, TILE), hx: heroX(0), f: 0 };
  },
  update(s, inp, { frame }) { s.hx = heroX(frame); s.f = frame; },
  trace: (s) => ({ count: s.count, hx: Math.round(s.hx) }),
  draw(ctx, s, { assets, params }) {
    full ||= new OffscreenCanvas(320, 180);
    out ||= new OffscreenCanvas(320, 180);
    const fc = full.getContext('2d', { willReadFrequently: true });
    fc.clearRect(0, 0, 320, 180);
    scene(fc, s, assets);
    if (params.vrs) {
      const img = fc.getImageData(0, 0, 320, 180);
      const oc = out.getContext('2d');
      oc.putImageData(new ImageData(applyVrs(img.data, 320, 180, s.rates, TILE), 320, 180), 0, 0);
      ctx.drawImage(out, 0, 0); // putImageData는 패널 이동을 무시하므로 버퍼를 거쳐 그린다
    } else ctx.drawImage(full, 0, 0);
    // 확대 창: 나무 부분을 2배로 (반 크기 시트에서도 차이가 보이게)
    const src = params.vrs ? out : full;
    if (!OVERLAY(s.f)) {
      ctx.fillStyle = D.C.ink; ctx.fillRect(90, 22, 104, 84);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(src, 10, 86, 50, 40, 92, 24, 100, 80);
      ctx.imageSmoothingEnabled = true;
      ctx.strokeStyle = D.C.ink; ctx.strokeRect(9.5, 85.5, 51, 41);
      D.text(ctx, '2배 확대', 96, 32, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.7)' });
    }
    if (OVERLAY(s.f)) {
      s.rates.forEach((r, i) => {
        const x = (i % TX) * TILE, y = Math.floor(i / TX) * TILE;
        ctx.fillStyle = RATE_COLOR[r]; ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      });
      D.text(ctx, '초록 1×1 · 노랑 2×2 · 빨강 4×4', 160, 52, { size: 10, color: D.C.white, bg: 'rgba(27,31,39,0.75)', align: 'center' });
    }
    const pct = Math.round((s.count / (320 * 180)) * 100);
    D.text(ctx, `셰이딩 ${s.count.toLocaleString('en-US')}회 (${pct}%)`, 160, 166, { size: 11, color: D.C.white, bg: params.vrs ? D.C.on : D.C.off, align: 'center' });
    tag(ctx, 320, '2D로 흉내 낸 VRS (시뮬레이션)', 30);
  },
};
