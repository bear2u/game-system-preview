import * as D from '../src/engine/draw.js';
import * as U from '../src/engine/audio-ui.js';
import { audioLod } from '../src/core/audio.js';

// 위에서 본 숲. 음원 40개(개구리, 모닥불, 새)가 흩어져 있고 주인공이 → 로 지나간다. 1px = 1m.
const LOD = { near: 30, mid: 60, far: 110, cell: 40 };
const N = 40;
const SOURCES = (() => { const r = D.rng(3); return Array.from({ length: N }, () => ({ x: 6 + r() * 308, y: 30 + r() * 68 })); })();
const HY = 66;
const heroX = (f) => 30 + Math.max(0, Math.min(1, (f - 10) / 170)) * 260;
const COL = { full: D.C.on, simple: '#3e63dd', cluster: '#8b8d98', culled: '#c9c9c9' };
const MAX_COST = N * 3;

export default {
  id: 'audio-lod',
  keys: ['→'],
  frames: 204,
  variants: [
    { label: '개념', color: D.C.off, sub: 'LOD 없음: 40개 모두 온전히 재생', params: { off: true } },
    { label: '개념', color: D.C.on, sub: '오디오 LOD: 거리별로 단순화·묶음·끔', params: { off: false } },
  ],
  input: (f) => ({ '→': f >= 10 && f < 180 }),
  init: ({ params }) => ({ x: heroX(0), r: audioLod(SOURCES, { x: heroX(0), y: HY }, { ...LOD, off: params.off }) }),
  update(s, inp, { frame, params }) {
    s.x = heroX(frame);
    s.r = audioLod(SOURCES, { x: s.x, y: HY }, { ...LOD, off: params.off });
  },
  trace: (s) => ({ x: Math.round(s.x), ...s.r.counts, clusters: s.r.clusters.length, voices: s.r.voices, cost: s.r.cost }),
  draw(ctx, s, { params, assets }) {
    U.panel(ctx, { sky: ['#cfe8c4', '#cfe8c4'] });
    ctx.fillStyle = '#b9dca9'; ctx.fillRect(0, 26, 320, 76);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 26, 320, 76); ctx.clip();
    // 거리 고리
    if (!params.off) {
      for (const [rr, c] of [[LOD.near, D.C.on], [LOD.mid, '#3e63dd'], [LOD.far, '#6b6f7a']]) {
        ctx.fillStyle = c; // 안티에일리어싱 없는 1px 원 (GIF 용량)
        const cx = Math.round(s.x), n = Math.ceil(rr * 6.3);
        for (let k = 0; k < n; k += 2) ctx.fillRect(cx + Math.round(Math.cos((k / n) * 6.2832) * rr), HY + Math.round(Math.sin((k / n) * 6.2832) * rr), 1, 1);
      }
    }
    // 음원
    SOURCES.forEach((p, i) => {
      const t = s.r.tiers[i];
      ctx.fillStyle = COL[t];
      if (t === 'culled') { ctx.strokeStyle = '#9aa0a6'; ctx.strokeRect(Math.round(p.x) - 2.5, Math.round(p.y) - 2.5, 5, 5); }
      else ctx.fillRect(Math.round(p.x) - 3, Math.round(p.y) - 3, 6, 6);
    });
    // 묶음: 칸마다 보이스 하나 (무게중심에 고리 + 개수)
    for (const c of s.r.clusters) {
      ctx.strokeStyle = U.INK; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(Math.round(c.x), Math.round(c.y), 6, 0, 7); ctx.stroke(); ctx.lineWidth = 1;
      if (c.n > 1) U.label(ctx, `${c.n}`, Math.round(c.x) + 8, Math.round(c.y) - 6, U.INK, 7);
    }
    if (assets.hero) D.sprite(ctx, assets.hero, s.x, HY + 10, 22);
    ctx.restore();
    // 아래: 보이스 수와 믹싱 비용
    const r = s.r;
    U.label(ctx, `재생 보이스 ${r.voices}개 / 음원 ${N}개`, 8, 112, U.INK, 9);
    U.hbar(ctx, 8, 120, 304, 9, r.voices / N, params.off ? D.C.off : D.C.on);
    U.label(ctx, `믹싱 비용 ${r.cost} (온전 3 · 단순 1 · 묶음 1)`, 8, 138, U.INK, 9);
    U.hbar(ctx, 8, 146, 304, 9, r.cost / MAX_COST, params.off ? D.C.off : D.C.on);
    const items = [['온전', 'full', r.counts.full], ['단순', 'simple', r.counts.simple], [`묶음 → ${r.clusters.length}보이스`, 'cluster', r.counts.cluster], ['끔', 'culled', r.counts.culled]];
    let x = 8;
    for (const [nm, t, n] of items) {
      ctx.fillStyle = COL[t]; ctx.fillRect(x, 165, 7, 7);
      const str = `${nm} ${n}`;
      U.label(ctx, str, x + 10, 169, U.INK, 8);
      ctx.font = `700 8px ${D.FONT}`;
      x += 22 + ctx.measureText(str).width;
    }
  },
};
