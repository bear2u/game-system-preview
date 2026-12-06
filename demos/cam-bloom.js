import * as D from '../src/engine/draw.js';
import * as P from '../src/engine/cam-a-post.js';
import { brightPass, boxBlur } from '../src/core/cam-a.js';

// 밤거리 HDR 화면 = 반사율 × (달빛 0.25 + 가로등 빛 웅덩이) + 발광(가로등 9, 네온 5, 보석 4, 창문 0.9: 문턱 아래).
// ON: 휘도 1.0을 넘는 부분만 추출 → 상자 흐림 두 번(반경 4px, 12px) → 원본에 더함. 휘도 5 넘는 가로등은 가로 줄(글레어)도 더한다.
const W = 320, H = 180, GROUND = 142;
const LAMPS = [[70, 72], [250, 72]];
const NEON = { x: 128, y: 56, w: 64, h: 24 };
const neonOn = (f) => (f >= 50 && f < 150) || f >= 168;

function drawAlbedo(c, assets, heroX) {
  P.sky(c, W, H, '#1a2547', '#3a4a78', GROUND);
  c.fillStyle = '#2a2f45';
  c.fillRect(0, 40, 60, GROUND - 40); c.fillRect(110, 30, 100, GROUND - 30); c.fillRect(262, 50, 58, GROUND - 50);
  c.fillStyle = '#3b4160';
  for (const [x, y] of [[12, 78], [36, 78], [12, 106], [36, 106], [122, 96], [184, 96], [276, 70], [300, 70], [276, 100], [300, 100]]) c.fillRect(x, y, 12, 14);
  P.ground(c, W, GROUND, H, '#55705a', '#4a3a30');
  c.fillStyle = '#20242f';
  for (const [x, y] of LAMPS) { c.fillRect(x - 2, y, 4, GROUND - y); c.fillRect(x - 8, y - 2, 16, 4); }
  c.fillStyle = '#20242f'; c.fillRect(NEON.x - 3, NEON.y - 3, NEON.w + 6, NEON.h + 6);
  if (assets.crate) D.sprite(c, assets.crate, 200, GROUND + 1, 24);
  if (assets.hero) D.sprite(c, assets.hero, heroX, GROUND + 1, 42);
}

// 발광 그룹: 그룹마다 따로 그려 읽고 세기를 곱해 더한다
const EMISSIVE = [
  { k: 9, draw: (c) => { c.fillStyle = '#ffd27a'; for (const [x, y] of LAMPS) c.fillRect(x - 6, y + 2, 12, 4); } },
  { k: 0.9, draw: (c) => { c.fillStyle = '#ffe9a8'; for (const [x, y] of [[12, 78], [36, 106], [184, 96], [276, 70], [300, 100]]) c.fillRect(x, y, 12, 14); } },
  { k: 5, draw: (c, assets, f) => {
    if (!neonOn(f)) return;
    c.strokeStyle = '#ff5ccf'; c.lineWidth = 3;
    c.strokeRect(NEON.x, NEON.y, NEON.w, NEON.h);
    c.font = `800 15px ${D.FONT}`; c.fillStyle = '#ff7ad9'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('상점', NEON.x + NEON.w / 2, NEON.y + NEON.h / 2 + 1); c.textAlign = 'left';
  } },
  { k: 4, draw: (c, assets) => { if (assets.gem) D.sprite(c, assets.gem, 200, GROUND - 26, 16); } },
];

export default {
  id: 'cam-bloom',
  keys: ['right'],
  frames: 260,
  variants: [
    { label: 'OFF', sub: '톤 매핑만: 밝은 곳은 흰 면으로 끝', params: { bloom: false } },
    { label: 'ON', sub: '밝은 부분 추출 → 흐림 → 더하기', params: { bloom: true } },
  ],
  input: (f) => ({ right: f >= 10 && f < 240 }),
  init: () => ({ x: 24, f: 0, popups: [] }),
  update(s, inp, { frame }) {
    if (inp.right) s.x += 1.15;
    if (neonOn(frame) !== neonOn(frame - 1) && frame > 0) D.popup(s, neonOn(frame) ? '네온 켜짐' : '네온 꺼짐', 160, 98, D.C.accent, 50);
    s.f = frame;
  },
  draw(ctx, s, { assets, params, index }) {
    const a = P.surface(`bl-a-${index}`), e = P.surface(`bl-e-${index}`);
    drawAlbedo(a.ctx, assets, s.x);
    const buf = P.readLinear(a);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let light = 0.25;
      for (const [lx, ly] of LAMPS) if (y > ly) light += 2.2 * Math.exp(-((x - lx) ** 2) / (2 * 28 * 28)) * Math.min(1, (y - ly) / 40);
      const i = (y * W + x) * 3;
      for (let c = 0; c < 3; c++) buf[i + c] *= light;
    }
    for (const g of EMISSIVE) {
      e.ctx.clearRect(0, 0, W, H);
      g.draw(e.ctx, assets, s.f);
      const em = P.readLinear(e, true);
      for (let i = 0, j = 0; i < buf.length; i += 3, j += 4) {
        if (em[j + 3] === 0) continue;
        for (let c = 0; c < 3; c++) buf[i + c] = buf[i + c] * (1 - em[j + 3]) + em[j + c] * g.k;
      }
    }
    const bp = brightPass(buf, 1);
    let count = 0;
    for (let i = 0; i < bp.length; i += 3) if (bp[i] + bp[i + 1] + bp[i + 2] > 0) count++;
    let out = buf;
    if (params.bloom) {
      const g1 = boxBlur(boxBlur(bp, W, H, 3, 4), W, H, 3, 4);
      const g2 = boxBlur(boxBlur(bp, W, H, 3, 12), W, H, 3, 12);
      const streak = boxBlur(brightPass(buf, 5), W, H, 3, 30, 0);
      out = new Float32Array(buf.length);
      for (let i = 0; i < buf.length; i++) out[i] = buf[i] + 0.7 * g1[i] + 0.6 * g2[i] + 0.35 * streak[i];
    }
    P.present(ctx, `bl-${index}`, out, W, H, { tone: 'aces' });

    if (params.bloom) {
      // 추출 결과 미리보기 (1/5 크기)
      const tw = 64, th = 36, tx = 8, ty = 34;
      const ts = P.surface(`bl-t-${index}`, tw, th);
      const img = ts.ctx.createImageData(tw, th);
      for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
        const i = ((y * 5 + 2) * W + x * 5 + 2) * 3, o = (y * tw + x) * 4;
        let m = 0;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) m = Math.max(m, bp[i + (dy * W + dx) * 3], bp[i + (dy * W + dx) * 3 + 2]);
        const v = m > 0 ? 255 : 0;
        img.data[o] = v; img.data[o + 1] = v * 0.85; img.data[o + 2] = v * 0.4; img.data[o + 3] = 255;
      }
      ts.ctx.putImageData(img, 0, 0);
      ctx.fillStyle = D.C.white; ctx.fillRect(tx - 1, ty - 1, tw + 2, th + 2);
      ctx.drawImage(ts.cv, tx, ty);
      D.text(ctx, '추출된 밝은 부분', tx, ty - 7, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.8)' });
    }
    P.card(ctx, `휘도 1.0 넘는 픽셀 ${count}개`, 312, 30, 'rgba(27,31,39,0.82)', 'right');
    P.card(ctx, params.bloom ? '번짐: 반경 4px + 12px, 가로 줄 30px' : '번짐 없음', 312, 46, params.bloom ? D.C.on : D.C.off, 'right');
    D.drawPopups(ctx, s);
  },
};
