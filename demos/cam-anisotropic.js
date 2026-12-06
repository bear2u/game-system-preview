// 이방성 필터링 (개념 그림, 계산은 실제): 바닥에 소실점 쪽으로 뻗은 줄무늬(가로 4텍셀 주기).
// 비스듬한 바닥의 한 칸은 텍셀 공간에서 가로로 좁고 세로로 긴 띠를 덮는다.
// OFF(등방 밉)는 긴 쪽 길이로 레벨을 골라 큰 원 하나로 읽어 줄무늬가 회색으로 뭉개진다.
// ON(이방성 16x)은 짧은 쪽 기준 레벨로 긴 쪽을 따라 여러 번 읽어 평균해 멀리까지 줄무늬가 남는다.
import * as D from '../src/engine/draw.js';
import * as P from '../src/engine/cam-c-px.js';
import { buildMips, makeTexture, floorPixel, floorFootprint, mipLevel } from '../src/core/cam-c.js';

const W = 64, H = 28, S = 4, OX = 6, OY = 24, MAXA = 16;
const VIEW = { w: W, horizon: 2, f: 48, h: 1.2, T: 8, camX: 0.06, camZ: 0 };
const LO = [0.2, 0.17, 0.15], HI = [0.95, 0.82, 0.55], SKY = [0.55, 0.78, 0.95];
const STRIPES = (u) => Math.floor(u / 2) % 2;
const MIPS = buildMips(makeTexture(8, (u) => STRIPES(u)));
const PX = 30; // 살펴보는 칸의 x
// 살펴보는 줄: 가까운 쪽(26)에서 먼 쪽(4)으로 갔다가 돌아온다
const rowAt = (f) => {
  const t = Math.max(0, f - 20) / 150;
  const k = t < 1 ? t : Math.max(0, 2 - t);
  return Math.round(26 - 22 * Math.min(1, k * 1.15));
};

let cache = null;
function images() {
  if (cache) return cache;
  cache = {};
  for (const mode of ['mip', 'aniso']) {
    const rgb = new Float32Array(W * H * 3);
    let con = 0;
    for (let y = 0; y < H; y++) {
      const vals = [];
      for (let x = 0; x < W; x++) {
        const p = y * W + x;
        if (y < VIEW.horizon) { rgb.set(SKY, p * 3); continue; }
        const v = floorPixel(MIPS, x, y, VIEW, mode, MAXA);
        vals.push(v);
        for (let c = 0; c < 3; c++) rgb[p * 3 + c] = LO[c] + (HI[c] - LO[c]) * v;
      }
      if (y >= 3 && y < 11) {
        const m = vals.reduce((a, v) => a + v, 0) / vals.length;
        con += Math.sqrt(vals.reduce((a, v) => a + (v - m) ** 2, 0) / vals.length) / 0.5;
      }
    }
    cache[mode] = { rgb, contrast: Math.round((con / 8) * 100) };
  }
  return cache;
}

// 오른쪽 그림: 텍셀 공간에서 본 한 칸 (같은 배율). 줄무늬 위에 칸이 덮는 띠와 읽는 원(들).
function footprintInset(ctx, mode, fp) {
  const x0 = OX + W * S + 6, y0 = OY, w = 320 - x0 - 4, h = H * S;
  const k = Math.min(9, (h - 8) / fp.dt); // 1텍셀당 픽셀
  const cx = x0 + w / 2, cy = y0 + h / 2;
  ctx.save();
  ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
  for (let x = x0; x < x0 + w; x++) {
    const u = fp.s + (x + 0.5 - cx) / k;
    ctx.fillStyle = STRIPES(((Math.floor(u) % 8) + 8) % 8) ? '#f2d18c' : '#3a2f28';
    ctx.fillRect(x, y0, 1, h);
  }
  ctx.strokeStyle = D.C.white; ctx.lineWidth = 1.5;
  ctx.strokeRect(cx - (fp.ds * k) / 2, cy - (fp.dt * k) / 2, fp.ds * k, fp.dt * k);
  ctx.lineWidth = 2;
  if (mode === 'mip') {
    const r = (Math.max(fp.ds, fp.dt) * k) / 2;
    ctx.strokeStyle = D.C.off;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  } else {
    const n = Math.min(MAXA, Math.ceil(fp.dt / fp.ds));
    const step = fp.dt / n, r = Math.max(1.5, (step * k) / 2);
    ctx.strokeStyle = D.C.on;
    for (let i = 0; i < n; i++) {
      const y = cy + ((i + 0.5) / n - 0.5) * fp.dt * k;
      ctx.beginPath(); ctx.arc(cx, y, r, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.restore();
  ctx.lineWidth = 1;
  P.frameRect(ctx, x0, y0, w, h, '#5a6478', 1);
  D.text(ctx, '텍셀', x0 + 3, y0 + 7, { size: 8, color: D.C.white, bg: 'rgba(0,0,0,0.6)' });
}

export default {
  id: 'cam-anisotropic',
  keys: [],
  frames: 210,
  variants: [
    { label: 'OFF', sub: '등방 밉: 긴 쪽으로 레벨', params: { mode: 'mip' } },
    { label: 'ON', sub: '이방성 16x: 긴 쪽 따라 여러 번', params: { mode: 'aniso' } },
  ],
  init: () => ({ row: rowAt(0), img: images() }),
  update(s, inp, { frame }) { s.row = rowAt(frame); },
  trace: (s) => ({ row: s.row }),
  draw(ctx, s, { params, index }) {
    const im = s.img[params.mode];
    P.panelBg(ctx, 320);
    P.drawBuf(ctx, `an${index}`, W, H, im.rgb, OX, OY, S, 16);
    P.frameRect(ctx, OX, OY, W * S, H * S);
    // 살펴보는 칸
    ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2;
    ctx.strokeRect(OX + PX * S - 1, OY + s.row * S - 1, S + 2, S + 2);
    ctx.lineWidth = 1;
    const fp = floorFootprint(PX, s.row, VIEW);
    footprintInset(ctx, params.mode, fp);
    const n = Math.min(MAXA, Math.ceil(fp.dt / fp.ds));
    const lod = params.mode === 'mip' ? mipLevel(fp.dt) : mipLevel(fp.dt / n);
    D.text(ctx, `노란 칸: 가로 ${fp.ds.toFixed(1)} × 세로 ${fp.dt.toFixed(1)}텍셀`, OX, 146, { size: 9, color: '#c9cfdb' });
    P.card(ctx, params.mode === 'mip' ? `레벨 ${lod.toFixed(1)} · 1번 읽기` : `레벨 ${lod.toFixed(1)} · ${n}번 읽기`, OX, 164, null);
    P.card(ctx, `먼 쪽 줄무늬 대비 ${im.contrast}%`, OX + 118, 164, im.contrast > 30);
    P.tag(ctx, '(개념 그림)', 320, 146);
  },
};
