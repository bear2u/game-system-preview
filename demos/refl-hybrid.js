import * as D from '../src/engine/draw.js';
import { WATER, H, initActors, stepActors, objectRects, drawWorld, drawStatic, drawWaterBase, drawWaterTop, buffer, tag, card } from '../src/engine/refl-scene.js';
import { ssrSample, mirrorRow, hybridSource, hybridShares } from '../src/core/refl.js';

const OPT = { waterY: WATER, top: 0, rtMax: 92 };
const STEP = 4;
const TINT = { rt: 'rgba(62,99,221,0.45)', probe: 'rgba(255,178,36,0.5)' };
const pct = (v) => `${Math.round(v * 100)}%`;

// 반사 픽셀(칸)마다 출처를 고른다. 물체 판정은 바운딩 상자로 한다.
function classify(s) {
  const rects = Object.values(objectRects(s));
  const hits = (x, y) => rects.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  s.rows = [];
  const all = [];
  for (let y = WATER; y < H; y++) {
    const wy = mirrorRow(y, WATER);
    const row = [];
    for (let x = 0; x < 320; x += STEP) {
      const src = hybridSource(y, hits(x + STEP / 2, wy), OPT);
      row.push(src); all.push(src);
    }
    s.rows.push(row);
  }
  s.shares = hybridShares(all);
  return s;
}

function chips(ctx, items, x, y) {
  ctx.font = `700 9px ${D.FONT}`;
  for (const [str, bg] of items) {
    D.text(ctx, str, x, y, { size: 9, color: D.C.white, bg });
    x += ctx.measureText(str).width + 12;
  }
}

export default {
  id: 'refl-hybrid',
  keys: ['left', 'right', 'jump'],
  frames: 200,
  variants: [
    { label: 'SSR', color: D.C.info, sub: 'SSR만: 실패한 픽셀은 비어 있음', params: { hybrid: false } },
    { label: '혼합', color: D.C.on, sub: 'SSR → 레이 트레이싱 → 프로브', params: { hybrid: true } },
  ],
  input: (f) => ({ right: f >= 10 && f < 75, left: f >= 110 && f < 170, jump: (f >= 34 && f < 46) || (f >= 140 && f < 152) }),
  init: () => classify(initActors()),
  update(s, inp, { frame }) { stepActors(s, inp, frame); classify(s); },
  draw(ctx, s, { assets, params, index }) {
    drawWorld(ctx, s, assets);
    drawWaterBase(ctx);
    const screen = buffer(`hy-s${index}`, 320, WATER);
    drawWorld(screen.ctx, s, assets);
    let rt = null, probe = null;
    if (params.hybrid) {
      // 레이 트레이싱 = 세계를 실제로 뒤집어 다시 그린 결과, 프로브 = 움직이는 것 없이 미리 찍어 흐린 사진
      rt = buffer(`hy-r${index}`, 320, H);
      rt.ctx.translate(0, 2 * WATER); rt.ctx.scale(1, -1); drawWorld(rt.ctx, s, assets);
      const raw = buffer(`hy-p0${index}`, 320, H);
      raw.ctx.translate(0, 2 * WATER); raw.ctx.scale(1, -1); drawStatic(raw.ctx, assets);
      probe = buffer(`hy-p${index}`, 320, H);
      probe.ctx.filter = 'blur(3px)'; probe.ctx.drawImage(raw.canvas, 0, 0);
    }
    ctx.save(); ctx.globalAlpha = 0.8;
    s.rows.forEach((row, i) => {
      const y = WATER + i;
      const sy = ssrSample(y, OPT);
      if (sy !== null) { ctx.drawImage(screen.canvas, 0, sy, 320, 1, 0, y, 320, 1); return; }
      if (!params.hybrid) return;
      for (let j = 0; j < row.length;) {
        let k = j; while (k < row.length && row[k] === row[j]) k++;
        const src = row[j] === 'rt' ? rt.canvas : probe.canvas;
        ctx.drawImage(src, j * STEP, y, (k - j) * STEP, 1, j * STEP, y, (k - j) * STEP, 1);
        j = k;
      }
    });
    ctx.restore();
    drawWaterTop(ctx);
    const failY = WATER + s.rows.findIndex((r) => r[0] !== 'ssr');
    if (params.hybrid) {
      // 출처를 색으로: 파랑 = 레이 트레이싱, 주황 = 프로브
      s.rows.forEach((row, i) => {
        for (let j = 0; j < row.length;) {
          let k = j; while (k < row.length && row[k] === row[j]) k++;
          if (TINT[row[j]]) { ctx.fillStyle = TINT[row[j]]; ctx.fillRect(j * STEP, WATER + i, (k - j) * STEP, 1); }
          j = k;
        }
      });
      chips(ctx, [[`SSR ${pct(s.shares.ssr)}`, D.C.on], [`레이 트레이싱 ${pct(s.shares.rt)}`, D.C.info], [`프로브 ${pct(s.shares.probe)}`, '#d9890b']], 6, 166);
    } else {
      ctx.fillStyle = 'rgba(229,72,77,0.22)'; ctx.fillRect(0, failY, 320, H - failY);
      card(ctx, `SSR 실패 ${pct(s.shares.failed)} → 빈 물`, 6, 166, D.C.off);
    }
    ctx.strokeStyle = D.C.off; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(0, failY); ctx.lineTo(320, failY); ctx.stroke();
    ctx.setLineDash([]); ctx.lineWidth = 1;
    card(ctx, '이 선 아래는 화면 밖을 읽어야 함', 6, failY + 9, 'rgba(27,31,39,0.75)');
    tag(ctx, '개념', 320, 150);
  },
};
