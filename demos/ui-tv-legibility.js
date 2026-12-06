import { legibility, MIN_ARCMIN, MIN_CONTRAST } from '../src/core/ui-b.js';
import * as D from '../src/engine/draw.js';
import { simTag, stat, offscreen } from '../src/engine/ui-b-draw.js';

const TV = { heightM: 0.685, px: 1080 }; // 55인치 1080p TV
const REGION = { w: 600, h: 230 }; // TV 화면 중 대화창 부분 (TV 픽셀)
const STYLE = {
  pc: { px: 18, fg: [0x9a, 0xa1, 0xae], bg: [255, 255, 255] },
  tv: { px: 44, fg: [255, 255, 255], bg: [0x1b, 0x1f, 0x27] },
};
const hex = (c) => `rgb(${c.join(',')})`;
// 1m(책상)에서 3m(소파)까지 물러난다
const distAt = (f) => 1 + 2 * Math.max(0, Math.min(1, (f - 30) / 100));

export default {
  id: 'ui-tv-legibility',
  keys: [],
  frames: 200,
  variants: [
    { label: 'OFF', sub: 'PC 기준: 18px, 연회색 글자', params: { style: 'pc' } },
    { label: 'ON', sub: 'TV 기준: 44px, 어두운 판에 흰 글자', params: { style: 'tv' } },
  ],
  init: ({ params }) => ({ d: 1, ...legibility(STYLE[params.style], TV, 1) }),
  update(s, inp, { frame, params }) {
    s.d = distAt(frame);
    Object.assign(s, legibility(STYLE[params.style], TV, s.d));
  },
  trace: (s) => ({ d: +s.d.toFixed(2), arcmin: +s.arcmin.toFixed(1), ok: s.ok }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#2b2f38'; ctx.fillRect(0, 0, 320, 180);
    // TV 화면 일부를 원래 픽셀 크기로 그린 뒤, 거리에 반비례하는 크기로 줄여 보여 준다
    const off = offscreen(`tv-${params.style}`, REGION.w, REGION.h);
    region(off.getContext('2d'), STYLE[params.style]);
    const k = 0.5 / s.d;
    const w = REGION.w * k, h = REGION.h * k;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#0c0e12'; ctx.fillRect(160 - w / 2 - 4, 86 - h / 2 - 4, w + 8, h + 8);
    ctx.drawImage(off, 160 - w / 2, 86 - h / 2, w, h);
    simTag(ctx, 320, '거리만큼 작게 · 시뮬레이션', 12);
    // 거리 줄: TV에서 소파까지
    ctx.fillStyle = '#c9cfdb'; ctx.fillRect(14, 152, 8, 12);
    ctx.fillStyle = 'rgba(201,207,219,0.4)'; ctx.fillRect(22, 157, 90, 2);
    const px = 22 + (s.d / 3) * 90;
    ctx.fillStyle = D.C.accent; ctx.beginPath(); ctx.arc(px, 158, 4, 0, Math.PI * 2); ctx.fill();
    D.text(ctx, `TV에서 ${s.d.toFixed(1)}m`, 14, 172, { size: 9, color: D.C.white });
    stat(ctx, `글자 ${s.arcmin.toFixed(0)}′ (기준 ${MIN_ARCMIN}′)`, 312, 150, s.sizeOk, 'right', 9);
    stat(ctx, `명암비 ${s.contrast.toFixed(1)}:1 (기준 ${MIN_CONTRAST})`, 312, 168, s.contrastOk, 'right', 9);
  },
};

// 게임 화면 위 대화창 (TV 픽셀 단위로 그린다)
function region(c, st) {
  const g = c.createLinearGradient(0, 0, 0, REGION.h);
  g.addColorStop(0, D.C.skyTop); g.addColorStop(1, D.C.skyBottom);
  c.fillStyle = g; c.fillRect(0, 0, REGION.w, REGION.h);
  c.fillStyle = D.C.grass; c.fillRect(0, REGION.h - 40, REGION.w, 40);
  const lh = st.px * 1.5;
  const boxH = lh * 2 + st.px;
  c.fillStyle = hex(st.bg); c.globalAlpha = 0.95;
  D.roundRect(c, 30, (REGION.h - boxH) / 2, REGION.w - 60, boxH, 14); c.fill();
  c.globalAlpha = 1;
  c.fillStyle = hex(st.fg);
  c.font = `700 ${st.px}px ${D.FONT}`;
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.fillText('동쪽 탑으로 가라', REGION.w / 2, REGION.h / 2 - lh / 2);
  c.fillText('남은 시간 02:30', REGION.w / 2, REGION.h / 2 + lh / 2);
}
