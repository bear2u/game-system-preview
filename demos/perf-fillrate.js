import { gpuMs } from '../src/core/perf-a.js';
import * as D from '../src/engine/draw.js';
import { simTag, card, dashed, MUTED, PAPER } from '../src/engine/perf-a-ui.js';

const K_TEX = '텍스처 1/4';
const K_RES = '해상도 50%';
const STEPS = [{ at: 0, scale: 1, texScale: 1, name: '원래' }, { at: 60, scale: 1, texScale: 0.25, name: K_TEX }, { at: 130, scale: 0.5, texScale: 0.25, name: K_RES }];
export const FILL = {
  smoke: { vertex: 2, fill: 14, tex: 8 }, // 반투명 연기 6겹 + 큰 텍스처
  mesh: { vertex: 20, fill: 2, tex: 2 }, // 폴리곤이 아주 많은 지형
};
const PARTS = [['vertex', '정점 처리', '#8b93a7'], ['fill', '픽셀 칠하기(필레이트)', '#e5484d'], ['tex', '텍스처 읽기(대역폭)', '#8e4ec6']];
const stepAt = (f) => STEPS.filter((s) => f >= s.at).length - 1;

// 벽돌 텍스처: texScale이 작으면 작은 텍스처를 늘려 써서 흐릿하게 뭉개진다
function bricks(c, y, texScale) {
  const n = texScale < 1 ? 12 : 24; // 넓이 1/4 = 가로세로 절반
  const t = new OffscreenCanvas(n, n), tc = t.getContext('2d');
  tc.fillStyle = '#a0522d'; tc.fillRect(0, 0, n, n);
  tc.fillStyle = '#e8d5b0';
  const u = n / 12;
  tc.fillRect(0, 0, n, u); tc.fillRect(0, 6 * u, n, u); tc.fillRect(5 * u, 0, u, 6 * u); tc.fillRect(0, 6 * u, u, 6 * u);
  c.imageSmoothingEnabled = true;
  for (let x = 0; x < 308; x += 24) c.drawImage(t, x, y - 8, 24, 24);
}
function smoke(c, texScale) {
  c.fillStyle = '#cdeeff'; c.fillRect(0, 0, 308, 58);
  bricks(c, 42, texScale);
  for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(90,96,110,0.22)'; c.beginPath(); c.arc(70 + i * 34, 30 + (i % 2) * 8, 46, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = 'rgba(27,31,39,0.7)'; c.font = '700 9px sans-serif'; c.fillText('같은 픽셀을 6번 덧칠', 196, 12);
}
function mesh(c, texScale) {
  c.fillStyle = '#cdeeff'; c.fillRect(0, 0, 308, 58);
  bricks(c, 42, texScale);
  c.strokeStyle = 'rgba(30,90,60,0.8)'; c.lineWidth = 0.5;
  for (let x = 0; x < 308; x += 6) for (let y = 14; y < 42; y += 6) {
    const h = (x2) => 22 - 10 * Math.sin(x2 * 0.04);
    if (y < h(x)) continue;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 6, y); c.lineTo(x, y + 6); c.closePath(); c.stroke();
  }
}

export default {
  id: 'perf-fillrate',
  keys: [K_TEX, K_RES],
  frames: 210,
  variants: [
    { label: '개념', color: D.C.info, sub: '반투명 연기 6겹 + 큰 텍스처', params: { kind: 'smoke' } },
    { label: '개념', color: D.C.info, sub: '폴리곤이 아주 많은 지형', params: { kind: 'mesh' } },
  ],
  input: (f) => ({ [K_TEX]: f >= STEPS[1].at, [K_RES]: f >= STEPS[2].at }),
  init: ({ params }) => ({ ms: STEPS.map((st) => gpuMs(FILL[params.kind], st)) }),
  update() {},
  trace: (s) => ({ ms: s.ms }),
  draw(ctx, s, { frame, params }) {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, 320, 180);
    simTag(ctx, '텍스처·해상도를 줄여 보는 실험 (개념)', 30);
    const i = stepAt(frame), st = STEPS[i];
    if (typeof OffscreenCanvas !== 'undefined') {
      const off = new OffscreenCanvas(308 * st.scale, 58 * st.scale);
      const c = off.getContext('2d'); c.scale(st.scale, st.scale);
      (params.kind === 'smoke' ? smoke : mesh)(c, st.texScale);
      ctx.imageSmoothingEnabled = false; ctx.drawImage(off, 6, 38, 308, 58); ctx.imageSmoothingEnabled = true;
    }
    D.text(ctx, `${st.scale < 1 ? '화면 50%' : '화면 100%'} · ${st.texScale < 1 ? '텍스처 1/4' : '텍스처 원본'}`, 10, 46, { size: 8, color: D.C.white, bg: i ? D.C.accent : 'rgba(27,31,39,0.6)' });
    // GPU 시간 쌓은 막대: 지금 단계의 항목별 시간
    const parts = FILL[params.kind];
    const seg = { vertex: parts.vertex, fill: parts.fill * st.scale * st.scale, tex: parts.tex * st.texScale };
    card(ctx, 4, 100, 312, 42);
    const X = 10, PX = 10;
    let x = X;
    for (const [k, , color] of PARTS) { ctx.fillStyle = color; ctx.fillRect(x, 106, seg[k] * PX, 13); x += seg[k] * PX; }
    D.text(ctx, `GPU ${s.ms[i].toFixed(1)}ms`, 308, 112, { size: 9, align: 'right' });
    dashed(ctx, X + (1000 / 60) * PX, 103, X + (1000 / 60) * PX, 122, D.C.ink);
    PARTS.forEach(([, name, color], j) => { ctx.fillStyle = color; ctx.fillRect(10 + j * 100, 128, 7, 7); D.text(ctx, name, 20 + j * 100, 131, { size: 8, color: MUTED }); });
    // 실험 기록과 판정
    const hist = s.ms.slice(0, i + 1).map((m) => m.toFixed(1)).join(' → ');
    D.text(ctx, `GPU ${hist}ms`, 160, 152, { size: 10, align: 'center' });
    if (i === 2 && frame >= STEPS[2].at + 10) {
      const better = s.ms[2] < s.ms[0] * 0.6;
      D.text(ctx, better ? '줄일 때마다 빨라짐 → 대역폭/필레이트 병목' : '거의 그대로 → 다른 곳(정점 처리)이 병목', 160, 169, { size: 10, align: 'center', color: D.C.white, bg: better ? D.C.on : D.C.off });
    }
  },
};
