import * as D from '../src/engine/draw.js';
import { pix, blit, card, tag } from '../src/engine/mat-b-px.js';
import { cobbleHeights, detailWeight, applyDetail, hash2 } from '../src/core/mat-b.js';

// 바위 바탕 텍스처 40x22 텍셀. 카메라가 4단계로 다가가며(1·2·4·8배) 화면을 160x90으로 계산해 2배로 그린다.
const TW = 40, TH = 22, RW = 160, RH = 90, S = 2;
const rock = cobbleHeights(TW, TH, 9, 13).h.map((h, i) => 0.5 + 0.35 * h + (hash2(i, 0, 4) - 0.5) * 0.1);
const DN = 32, DK = 16; // 디테일 맵 32x32 (바탕 텍셀 1개 = 디테일 16텍셀)
const detail = Array.from({ length: DN * DN }, (_, i) => {
  const x = i % DN, y = Math.floor(i / DN);
  const crack = (x + Math.floor(y / 2)) % 11 === 0 || (y * 3 + x) % 17 === 0;
  return crack ? 0.05 : 0.25 + hash2(x, y, 9) * 0.5;
});
const ZOOMS = [1, 2, 4, 8];
const zoomAt = (f) => ZOOMS[Math.min(3, Math.floor(f / 52))];
const CX = 20.3, CY = 11.2; // 다가가는 지점 (텍셀)
const ROCK = [168, 156, 138];

function base(u, v) {
  // 이중선형 보간 (GPU가 텍스처를 확대할 때처럼 뭉개진다)
  const x = Math.max(0, Math.min(TW - 1.001, u - 0.5)), y = Math.max(0, Math.min(TH - 1.001, v - 0.5));
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const at = (i, j) => rock[Math.min(TH - 1, j) * TW + Math.min(TW - 1, i)];
  return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
}

export default {
  id: 'mat-detail-map',
  keys: [],
  frames: 208,
  variants: [
    { label: 'OFF', sub: '바탕 텍스처만: 가까이 가면 뭉개짐', params: { detail: false } },
    { label: 'ON', sub: '가까울 때만 작은 디테일 맵을 덧입힘', params: { detail: true } },
  ],
  init: () => ({ z: 1 }),
  update(s, inp, { frame }) {
    const z = zoomAt(frame);
    if (z !== s.z) { s.z = z; D.popup(s, `카메라가 다가감: ${z}배`, 160, 70, D.C.ink, 40); }
  },
  draw(ctx, s, { params }) {
    const z = s.z, w = params.detail ? detailWeight(z, { far: 1.5, near: 4 }) : 0;
    const k = 4 * z; // 렌더 픽셀 수 / 바탕 텍셀 1개
    const cv = pix(`detail-${params.detail}-${z}`, RW, RH, (px, py) => {
      const u = CX + (px + 0.5 - RW / 2) / k, v = CY + (py + 0.5 - RH / 2) / k;
      const du = Math.floor(u * DK) & (DN - 1), dv = Math.floor(v * DK) & (DN - 1);
      let b = applyDetail(base(u, v), detail[dv * DN + du], w);
      b = Math.round(b * 14) / 14; // 밝기 단계를 줄여 GIF 색 수를 아낀다
      return ROCK.map((c) => Math.max(0, Math.min(255, Math.round(c * b))));
    });
    blit(ctx, cv, 0, 0, S);
    D.text(ctx, `확대 ${z}배 · 바탕 텍셀 1개 = 화면 ${8 * z}px`, 8, 34, { size: 10, color: D.C.white, bg: D.C.ink });
    if (params.detail) card(ctx, `디테일 맵 비중 ${Math.round(w * 100)}%${w === 0 ? ' (멀면 끔)' : ''}`, 8, 52, true);
    else card(ctx, z >= 4 ? '흐릿한 덩어리만 보임' : '멀리서는 충분히 선명', 8, 52, z < 4);
    tag(ctx, '시뮬레이션: 카메라 확대 단계');
    D.drawPopups(ctx, s);
  },
};
