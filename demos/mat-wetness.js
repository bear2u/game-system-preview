import * as D from '../src/engine/draw.js';
import { pix, blit, card, tag } from '../src/engine/mat-b-px.js';
import { settleWater, wetLook, hash2 } from '../src/core/mat-b.js';

// 4px 칸 80열 지형. 비가 오면 흙이 먼저 젖고(최대까지), 넘치는 물은 낮은 곳으로 흘러 웅덩이가 된다.
const W = 80, H = 45, S = 4;
const TOP = [];
for (let x = 0; x < W; x++) {
  let t = 34;
  if (x >= 10 && x <= 26) t += Math.round(3 * Math.sin((Math.PI * (x - 10)) / 16));
  if (x >= 31 && x <= 45) t -= Math.round(4 * Math.sin((Math.PI * (x - 31)) / 14));
  if (x >= 50 && x <= 68) t += Math.round(4 * Math.sin((Math.PI * (x - 50)) / 18));
  if (x >= 74) t = 31;
  TOP.push(t);
}
const GROUND = TOP.map((t) => H - t);
const RAIN = [20, 200], SOAK = 0.012, RUNOFF = 0.007;
const SOIL = [[138, 90, 59], [125, 80, 52]], GRASS = [108, 192, 74];
const heroX = (f) => 150 + Math.round(Math.min(1, f / 140) * 88);

export default {
  id: 'mat-wetness',
  keys: [],
  frames: 230,
  variants: [
    { label: 'OFF', sub: '비가 와도 바닥은 마른 그대로', params: { wet: false } },
    { label: 'ON', sub: '젖으면 진하고 반짝, 낮은 곳에 물', params: { wet: true } },
  ],
  init: () => ({ f: 0, wet: TOP.map(() => 0), water: TOP.map(() => 0) }),
  update(s, inp, { frame }) {
    s.f = frame;
    if (frame >= RAIN[0] && frame < RAIN[1]) {
      for (let x = 0; x < W; x++) {
        if (s.wet[x] < 1) s.wet[x] = Math.min(1, s.wet[x] + SOAK);
        else s.water[x] += RUNOFF;
      }
    }
    settleWater(GROUND, s.water, 6);
  },
  draw(ctx, s, { params, assets }) {
    // 하늘 (비 오는 날)
    const g = ctx.createLinearGradient(0, 0, 0, 180);
    g.addColorStop(0, '#8a9bb0'); g.addColorStop(1, '#c9d3de');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 320, 180);
    const wq = Math.round(s.wet[0] * 4) / 4; // 젖음은 4단계로 끊어 그린다
    const wetOn = params.wet ? wq : 0;
    const cv = pix(`wet-${wetOn}`, W, H, (x, y) => {
      if (y < TOP[x]) return null;
      const base = y === TOP[x] ? GRASS : SOIL[hash2(x, y, 6) < 0.25 ? 1 : 0];
      return wetLook(base, wetOn).color;
    });
    blit(ctx, cv, 0, 0, S);
    const hx = heroX(s.f), hcol = Math.floor(hx / S);
    D.sprite(ctx, assets.hero, hx, TOP[hcol] * S + 1, 38);
    if (params.wet) {
      // 반짝임: 젖은 윗면을 따라 밝은 띠
      const gl = wetLook([0, 0, 0], wq).gloss;
      if (gl > 0) {
        ctx.fillStyle = `rgba(255,255,255,${(gl * 0.9).toFixed(2)})`;
        for (let x = 0; x < W; x += 1) if (hash2(x, 3, 1) < 0.6) ctx.fillRect(x * S, TOP[x] * S, S, 3);
      }
      // 웅덩이: 수면 아래를 물빛으로 칠하고, 수면 위 장면(주인공)을 뒤집어 비춘다
      ctx.save();
      ctx.beginPath();
      let deepest = 0;
      for (let x = 0; x < W; x++) {
        const d = s.water[x];
        deepest = Math.max(deepest, d);
        if (d < 0.25) continue;
        const sy = Math.round((TOP[x] - d) * S);
        ctx.rect(x * S, sy, S, TOP[x] * S - sy + 1);
      }
      ctx.clip();
      ctx.fillStyle = '#4f7fb8'; ctx.fillRect(0, 0, 320, 180);
      // 수면을 거울로 삼아 주인공을 뒤집어 비춘다 (웅덩이 안쪽만 보임)
      const ys = Math.round((TOP[hcol] - s.water[hcol]) * S), yf = TOP[hcol] * S + 1;
      D.sprite(ctx, assets.hero, hx, 2 * ys - yf, 38, { sy: -1, alpha: 0.6 });
      ctx.fillStyle = '#dbe8f5';
      for (let x = 0; x < W; x++) if (s.water[x] >= 0.25) ctx.fillRect(x * S, Math.round((TOP[x] - s.water[x]) * S), S, 2);
      ctx.restore();
      s.deepest = deepest;
    }
    // 빗줄기 (몇 개만)
    if (s.f >= RAIN[0] && s.f < RAIN[1] + 10) {
      ctx.strokeStyle = 'rgba(235,242,250,0.8)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const x = Math.floor(hash2(i, 0, 3) * 330), y = (Math.floor(hash2(i, 1, 3) * 180) + s.f * 7) % 180;
        ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 9);
      }
      ctx.stroke();
    }
    const wetPct = Math.round(s.wet[0] * 100);
    if (params.wet) card(ctx, `젖음 ${wetPct}% · 웅덩이 최대 깊이 ${(s.deepest || 0).toFixed(1)}칸`, 8, 34, true);
    else card(ctx, `흙 젖음 ${wetPct}%여도 색·반짝임 그대로, 웅덩이 없음`, 8, 34, false);
    tag(ctx, '시뮬레이션: 비·스며듦·물 흐름', 172);
  },
};
