// 디노이징(à-trous): 칸마다 표본 1개라 지글거리는 조명을, 5x5 탭의 간격을 1→2→4→8칸으로 벌려 가며 4번 흐린다.
// 일반 흐림: 같은 탭으로 색을 그대로 흐림 → 주인공 테두리와 벽돌 줄눈이 번진다.
// à-trous: 조명만 떼어(색 ÷ 무늬) 흐리고, 물체 id가 다른 탭은 버린 뒤 무늬를 다시 곱한다 → 테두리·줄눈 유지.
import * as D from '../src/engine/draw.js';
import * as P from '../src/engine/cam-c-px.js';
import { makeFrame, atrous, meanError, hash01 } from '../src/core/cam-c.js';
import { BW, BH, FLOOR, sceneFrame } from '../src/engine/cam-c-scene.js';

const PW = 214, S = 3, OX = 11, OY = 24, HX = 28, PASSES = 4;
const AMP = 0.8;
const passAt = (f) => (f < 30 ? 0 : Math.min(PASSES, Math.floor((f - 30) / 40) + 1));

// 조명: 왼쪽 위 등불 웅덩이
const light = (x, y) => 0.5 + 0.55 * Math.exp(-((x - 14) ** 2 + (y - 6) ** 2) / 500);

let cache = null;
function build() {
  if (cache) return cache;
  const albedo = sceneFrame(HX);
  const n = BW * BH;
  const truth = makeFrame(BW, BH), noisyImg = makeFrame(BW, BH), illum = makeFrame(BW, BH);
  for (let p = 0; p < n; p++) {
    const x = p % BW, y = (p / BW) | 0;
    const L = light(x, y);
    const Ln = L * (1 + (hash01(x, y, 0, 5) * 2 - 1) * AMP);
    for (let c = 0; c < 3; c++) {
      truth.rgb[p * 3 + c] = albedo.rgb[p * 3 + c] * L;
      noisyImg.rgb[p * 3 + c] = albedo.rgb[p * 3 + c] * Ln;
      illum.rgb[p * 3 + c] = Ln;
    }
  }
  truth.id.set(albedo.id); noisyImg.id.set(albedo.id); illum.id.set(albedo.id);
  // 일반 흐림: 색 그대로, id 무시
  const plain = atrous(noisyImg, PASSES, { edgeStop: false }).map((r) => r.rgb);
  // à-trous: 조명만 id로 가장자리를 지키며 흐리고 무늬를 다시 곱함
  const smart = atrous(illum, PASSES, { edgeStop: true }).map((r) => {
    const rgb = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) rgb[i] = r.rgb[i] * albedo.rgb[i];
    return rgb;
  });
  // 경계 칸: 3x3 안에 다른 id가 있는 칸
  const edge = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    const x = p % BW, y = (p / BW) | 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const qx = x + i, qy = y + j;
      if (qx >= 0 && qy >= 0 && qx < BW && qy < BH && albedo.id[qy * BW + qx] !== albedo.id[p]) edge[p] = 1;
    }
  }
  const errs = (list) => [noisyImg.rgb, ...list].map((rgb) => ({
    all: Math.round(meanError({ rgb }, truth) * 100),
    edge: Math.round(meanError({ rgb }, truth, (p) => edge[p]) * 100),
  }));
  cache = { noisy: noisyImg.rgb, ids: albedo.id, plain: [noisyImg.rgb, ...plain], smart: [noisyImg.rgb, ...smart], errPlain: errs(plain), errSmart: errs(smart) };
  return cache;
}

export default {
  id: 'cam-denoise',
  keys: [],
  frames: 250,
  panelW: PW,
  variants: [
    { label: '원본', color: '#5a6478', sub: '칸마다 표본 1개', params: { mode: 'raw' } },
    { label: 'OFF', sub: '일반 흐림', params: { mode: 'plain' } },
    { label: 'ON', sub: 'à-trous (id로 경계 지킴)', params: { mode: 'smart' } },
  ],
  init: () => ({ pass: 0, data: build() }),
  update(s, inp, { frame }) { s.pass = passAt(frame); },
  trace: (s) => ({ pass: s.pass }),
  draw(ctx, s, { params, index }) {
    const d = s.data;
    const k = params.mode === 'raw' ? 0 : s.pass;
    const rgb = params.mode === 'smart' ? d.smart[k] : d.plain[k];
    const err = (params.mode === 'smart' ? d.errSmart : d.errPlain)[k];
    P.panelBg(ctx, PW);
    P.drawBuf(ctx, `dn${index}`, BW, BH, rgb, OX, OY, S, 24);
    P.frameRect(ctx, OX, OY, BW * S, BH * S);
    if (params.mode !== 'raw' && k > 0) {
      // 5x5 탭 위치 (주인공 왼쪽 가장자리 기준). à-trous에서 id가 다른 탭은 빨간 X.
      const step = 1 << (k - 1);
      const cx = HX, cy = FLOOR - 7;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
        const qx = cx + i * step, qy = cy + j * step;
        if (qx < 0 || qy < 0 || qx >= BW || qy >= BH) continue;
        const px = OX + qx * S + S / 2, py = OY + qy * S + S / 2;
        const out = params.mode === 'smart' && d.ids[qy * BW + qx] !== d.ids[cy * BW + cx];
        if (out) {
          ctx.strokeStyle = D.C.off; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(px - 2.5, py - 2.5); ctx.lineTo(px + 2.5, py + 2.5); ctx.moveTo(px + 2.5, py - 2.5); ctx.lineTo(px - 2.5, py + 2.5); ctx.stroke();
        } else {
          ctx.fillStyle = D.C.white; ctx.strokeStyle = D.C.ink; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(px, py, 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      }
      ctx.lineWidth = 1;
    }
    const L = 12;
    if (params.mode === 'raw') P.card(ctx, '흐리기 전', L, 144, null);
    else P.card(ctx, k === 0 ? '패스 0 (대기)' : `패스 ${k}/${PASSES} · 탭 간격 ${1 << (k - 1)}칸`, L, 144, null);
    P.card(ctx, `전체 오차 ${err.all}%`, L, 162, err.all <= 3);
    P.card(ctx, `경계 오차 ${err.edge}%`, 112, 162, err.edge < 8);
    P.tag(ctx, '(시뮬레이션)', PW, 144);
  },
};
