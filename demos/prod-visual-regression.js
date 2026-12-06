import { renderHud, visualCheck, VR_W, VR_H, VR_EXACT, VR_TUNED } from '../src/core/prod.js';
import * as D from '../src/engine/draw.js';
import { plainBg, tag, card, mono, MUTED } from '../src/engine/prod-ui.js';

// 같은 빌드 3개를 기준 화면(빌드 #1)과 픽셀 단위로 비교한다.
// #2 그래픽 드라이버 업데이트(모든 픽셀이 0~3 다름, 눈에는 같음) · #3 HUD 위치 계산 버그(+같은 잡음)
const BUILDS = [{ at: 0, no: 1, what: '기준 화면' }, { at: 40, no: 2, what: '드라이버 업데이트' }, { at: 140, no: 3, what: 'HUD 배치 수정' }];
const CHECK_DELAY = 22, S = 1.5;
const IMG = new Map();
const images = (no) => { if (!IMG.has(no)) IMG.set(no, renderHud(no)); return IMG.get(no); };
const BASE = images(1);

const canvases = new Map();
function canvasOf(no) {
  if (!canvases.has(no)) {
    const img = images(no);
    const cv = new OffscreenCanvas(VR_W, VR_H);
    cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(img.data), VR_W, VR_H), 0, 0);
    canvases.set(no, cv);
  }
  return canvases.get(no);
}

export default {
  id: 'prod-visual-regression',
  keys: [],
  frames: 250,
  variants: [
    { label: 'OFF', sub: '완전 일치: 1픽셀만 달라도 실패', params: { rule: VR_EXACT } },
    { label: 'ON', sub: '픽셀 오차 8 + 화면 0.5%까지 허용', params: { rule: VR_TUNED } },
  ],
  init: () => ({ build: BUILDS[0], result: null, history: [], f: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    const b = BUILDS.findLast((q) => frame >= q.at);
    if (b !== s.build) { s.build = b; s.result = null; }
    if (b.no > 1 && !s.result && frame >= b.at + CHECK_DELAY) {
      s.result = visualCheck(BASE, images(b.no), params.rule);
      s.history.push({ no: b.no, pass: s.result.pass });
    }
  },
  trace: (s) => ({ build: s.build.no, changed: s.result?.changed, pct: s.result && +(s.result.ratio * 100).toFixed(2), cells: s.result?.cells.length, pass: s.result?.pass }),
  draw(ctx, s, { params }) {
    plainBg(ctx);
    tag(ctx, '기준 화면과 지금 화면을 실제 픽셀로 비교', 30);
    const y0 = 52, w = VR_W * S, h = VR_H * S;
    D.text(ctx, '기준 (빌드 #1)', 10, 44, { size: 9, color: MUTED });
    D.text(ctx, `지금 (빌드 #${s.build.no}: ${s.build.what})`, 166, 44, { size: 9, color: MUTED });
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(canvasOf(1), 10, y0, w, h);
    ctx.drawImage(canvasOf(s.build.no), 166, y0, w, h);
    ctx.imageSmoothingEnabled = true;
    const r = s.result;
    if (r) {
      const c = params.rule.cell * S;
      ctx.fillStyle = 'rgba(229,72,77,0.55)';
      for (const q of r.cells) { ctx.fillRect(166 + q.cx * c, y0 + q.cy * c, c, c); }
    }
    // 판정 줄
    card(ctx, 6, 138, D.PANEL_W - 12, 38);
    if (s.build.no === 1) D.text(ctx, '빌드 #1을 기준 화면으로 저장', 160, 151, { size: 10, align: 'center' });
    else if (!r) D.text(ctx, `빌드 #${s.build.no} 화면을 찍어 비교 중…`, 160, 151, { size: 10, align: 'center' });
    else {
      const pct = (r.ratio * 100).toFixed(1);
      mono(ctx, `다른 픽셀 ${r.changed.toLocaleString('en-US')}개 (${pct}%) · 임계값 ${(params.rule.threshold * 100).toFixed(1)}%`, 12, 150, { size: 9 });
      const falseAlarm = !r.pass && s.build.no === 2;
      const msg = r.pass ? '통과' : falseAlarm ? '실패 · 거짓 경보' : '실패 · 병합 멈춤';
      D.text(ctx, msg, 308, 150, { size: 9, color: D.C.white, bg: r.pass ? D.C.on : D.C.off, align: 'right' });
    }
    // 빌드 기록
    s.history.forEach((q, i) => D.text(ctx, `#${q.no} ${q.pass ? '통과' : '실패'}`, 12 + i * 60, 167, { size: 9, color: D.C.white, bg: q.pass ? D.C.on : D.C.off }));
  },
};
