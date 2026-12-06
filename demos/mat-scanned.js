import * as D from '../src/engine/draw.js';
import { pix, blit } from '../src/engine/mat-b-px.js';
import { seenFrom, hash2 } from '../src/core/mat-b.js';

// 실제 바위(160x90 텍셀, 2배): 울퉁불퉁한 모양 + 이끼 얼룩 + 금. 사진 6장으로 표면 점을 모아 되살린다.
const W = 160, H = 90, S = 2, GROUND = 74;
const C = { x: 62, y: 56 };
const radius = (a) => 25 * (1 + 0.16 * Math.sin(3 * a + 0.4) + 0.08 * Math.sin(7 * a + 1.3) + 0.05 * Math.sin(13 * a));
const sdf = (x, y) => Math.max(Math.hypot(x - C.x, y - C.y) - radius(Math.atan2(y - C.y, x - C.x)), y - GROUND);
const real = (x, y) => {
  const lichen = Math.sin(x * 0.21 + y * 0.13) + Math.sin(x * 0.07 - y * 0.29) > 1.1;
  const crack = Math.abs(((x * 0.6 + y) % 23) - 11) < 0.7 && hash2(Math.floor(x / 6), 0, 3) < 0.6;
  if (crack) return [70, 62, 55];
  if (lichen) return hash2(x, y, 1) < 0.5 ? [150, 170, 70] : [128, 150, 58];
  const v = 0.82 + hash2(x >> 1, y >> 1, 5) * 0.3;
  return [Math.round(140 * v), Math.round(128 * v), Math.round(112 * v)];
};
// 손으로 만든 재질: 매끈한 타원 + 4x4 무늬 반복
const handSdf = (x, y) => Math.max(Math.hypot((x - C.x) / 1.15, y - C.y) - 25, y - GROUND);
const hand = (x, y) => [[150, 138, 120], [138, 126, 110], [160, 148, 130], [144, 132, 116]][(x % 4 < 2 ? 0 : 1) + (y % 4 < 2 ? 0 : 2)];
// 표면 점 120개
const PTS = Array.from({ length: 120 }, (_, i) => {
  const a = (i / 120) * Math.PI * 2, r = radius(a);
  return { x: C.x + Math.cos(a) * r, y: C.y + Math.sin(a) * r };
}).filter((p) => p.y < GROUND - 0.5);
const CAMS = [{ x: 10, y: 54 }, { x: 18, y: 20 }, { x: 62, y: 14 }, { x: 104, y: 20 }, { x: 112, y: 54 }, { x: 40, y: 15 }];
const SHOT = 26, BUILD = CAMS.length * SHOT + 6;
const seenBy = CAMS.map((cam) => PTS.map((p) => seenFrom(sdf, cam, p)));

export default {
  id: 'mat-scanned',
  keys: [],
  frames: 220,
  variants: [
    { label: '개념', color: D.C.off, sub: '손으로 만든 바위: 매끈한 모양+반복 무늬', params: { scan: false } },
    { label: '개념', color: D.C.on, sub: '사진 6장 → 표면 점 → 메시+사진 색', params: { scan: true } },
  ],
  init: () => ({ shots: 0, f: 0 }),
  update(s, inp, { frame }) {
    s.f = frame;
    s.shots = Math.min(CAMS.length, Math.floor(frame / SHOT));
  },
  draw(ctx, s, { params }) {
    D.background(ctx, { hills: false, pit: false });
    ctx.fillStyle = '#8a7a62'; ctx.fillRect(0, GROUND * S, 320, 180 - GROUND * S);
    if (!params.scan) {
      blit(ctx, pix('hand', W, H, (x, y) => (handSdf(x + 0.5, y + 0.5) < 0 ? hand(x, y) : null)), 0, 0, S);
      D.text(ctx, '무늬 4종 반복 · 이끼·금 없음', 8, 160, { size: 10, color: D.C.white, bg: D.C.off });
    } else {
      const got = PTS.map((_, i) => seenBy.slice(0, s.shots).some((v) => v[i]));
      const n = got.filter(Boolean).length;
      if (s.f >= BUILD) {
        // 되살린 메시: 찍힌 점끼리 이은 다각형 안을 사진 색(실제 색)으로 칠한다
        const poly = PTS.filter((_, i) => got[i]);
        const inside = (x, y) => {
          let c = false;
          for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const a = poly[i], b = poly[j];
            if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
          }
          return c || (y >= Math.min(...poly.map((p) => p.y)) && y < GROUND && sdf(x, y) < 0 && y > GROUND - 6);
        };
        blit(ctx, pix('scan-mesh', W, H, (x, y) => (inside(x + 0.5, y + 0.5) ? real(x, y) : null)), 0, 0, S);
      } else {
        ctx.globalAlpha = 0.25;
        blit(ctx, pix('scan-real', W, H, (x, y) => (sdf(x + 0.5, y + 0.5) < 0 ? real(x, y) : null)), 0, 0, S);
        ctx.globalAlpha = 1;
      }
      // 카메라와 지금 찍는 사진의 광선
      CAMS.forEach((cam, k) => {
        const X = cam.x * S, Y = cam.y * S;
        const active = k === s.shots && s.f < BUILD - 6;
        if (active) {
          ctx.strokeStyle = 'rgba(255,178,36,0.7)'; ctx.beginPath();
          PTS.forEach((p, i) => { if (seenBy[k][i] && i % 3 === 0) { ctx.moveTo(X, Y); ctx.lineTo(p.x * S, p.y * S); } });
          ctx.stroke();
        }
        ctx.fillStyle = k < s.shots ? D.C.on : active ? D.C.accent : '#7d8696';
        ctx.fillRect(X - 6, Y - 4, 12, 8); ctx.fillRect(X - 2, Y - 6, 4, 2);
      });
      if (s.f < BUILD) {
        PTS.forEach((p, i) => { if (got[i]) { ctx.fillStyle = `rgb(${real(Math.floor(p.x), Math.floor(p.y)).join(',')})`; ctx.fillRect(p.x * S - 2, p.y * S - 2, 4, 4); ctx.strokeStyle = D.C.ink; ctx.strokeRect(p.x * S - 2, p.y * S - 2, 4, 4); } });
      }
      const pct = Math.round((n / PTS.length) * 100);
      D.text(ctx, s.f >= BUILD ? `메시 완성 · 표면 ${pct}% 사진 색` : `사진 ${s.shots}/${CAMS.length} · 표면 점 ${n}/${PTS.length} (${pct}%)`, 8, 160, { size: 10, color: D.C.white, bg: D.C.on });
    }
    // 참고: 실제 바위 사진 (오른쪽 위 작은 그림)
    const ix = 238, iy = 92;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(ix - 2, iy - 2, 80, 54);
    ctx.save(); ctx.beginPath(); ctx.rect(ix, iy, 76, 50); ctx.clip();
    ctx.fillStyle = '#cfe7f5'; ctx.fillRect(ix, iy, 76, 50);
    blit(ctx, pix('scan-real-ref', W, H, (x, y) => (sdf(x + 0.5, y + 0.5) < 0 ? real(x, y) : y >= GROUND ? [138, 122, 98] : null)), ix - 8, iy - 18, 0.55);
    ctx.restore();
    D.text(ctx, '실제 바위 사진', ix + 38, iy - 10, { size: 8, color: D.C.white, bg: D.C.ink, align: 'center' });
  },
};
