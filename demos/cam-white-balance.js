import * as D from '../src/engine/draw.js';
import * as P from '../src/engine/cam-a-post.js';
import { whiteBalanceGains, applyGains } from '../src/core/cam-a.js';

// 방 안 장면(반사율)을 그리고 조명 색을 곱해 선형 화면을 만든다. 조명은 백열등 → 형광등 → 흐린 낮 창빛으로 바뀐다.
// OFF는 카메라 기준이 주광(게인 1)에 고정, ON은 매 프레임 벽에 붙은 흰 종이 픽셀을 재서 채널별 게인을 정한다.
const W = 320, H = 180, FLOOR = 140;
const PAPER = { x: 142, y: 40, w: 30, h: 36 };
const LIGHTS = [
  { f: 0, name: '백열등', color: [1.41, 1, 0.59] },
  { f: 96, name: '형광등', color: [0.84, 1, 0.8] },
  { f: 188, name: '흐린 낮 창빛', color: [0.86, 1, 1.26] },
];
const lightAt = (f) => LIGHTS.filter((l) => f >= l.f).at(-1);

function drawRoom(c, assets, heroX) {
  c.fillStyle = '#d9d6d0'; c.fillRect(0, 0, W, FLOOR);
  c.fillStyle = '#c9c5be'; for (let x = 0; x < W; x += 40) c.fillRect(x, 0, 2, FLOOR);
  c.fillStyle = '#a9744f'; c.fillRect(0, FLOOR, W, H - FLOOR);
  c.fillStyle = '#8a5a3b'; for (let x = 0; x < W; x += 36) c.fillRect(x, FLOOR, 2, H - FLOOR);
  c.fillStyle = '#7b6a5a'; c.fillRect(0, FLOOR - 4, W, 4);
  // 흰 종이와 회색 카드
  c.fillStyle = '#f2f2f2'; c.fillRect(PAPER.x, PAPER.y, PAPER.w, PAPER.h);
  c.fillStyle = '#8a8a8a'; c.fillRect(PAPER.x + PAPER.w + 8, PAPER.y + 6, 20, 24);
  // 액자 속 빨강·초록·파랑 띠
  c.fillStyle = '#5b4636'; c.fillRect(214, 32, 80, 50);
  [['#d8433c', 0], ['#3f9b48', 1], ['#3c63c8', 2]].forEach(([col, i]) => { c.fillStyle = col; c.fillRect(220 + i * 24, 38, 20, 38); });
  // 탁자
  c.fillStyle = '#6b4329'; c.fillRect(24, 104, 80, 6); c.fillRect(30, 110, 5, 30); c.fillRect(93, 110, 5, 30);
  if (assets.gem) D.sprite(c, assets.gem, 64, 104, 16);
  if (assets.crate) D.sprite(c, assets.crate, 280, FLOOR + 1, 30);
  if (assets.npc) D.sprite(c, assets.npc, 240, FLOOR + 1, 42, { flip: true });
  if (assets.hero) D.sprite(c, assets.hero, heroX, FLOOR + 1, 42);
}

export default {
  id: 'cam-white-balance',
  keys: ['right'],
  frames: 280,
  variants: [
    { label: 'OFF', sub: '기준 고정: 주광(게인 1)', params: { auto: false } },
    { label: 'ON', sub: '흰 종이를 재서 채널별 게인 맞춤', params: { auto: true } },
  ],
  input: (f) => ({ right: (f >= 10 && f < 70) || (f >= 110 && f < 160) || (f >= 200 && f < 250) }),
  init: () => ({ x: 120, light: LIGHTS[0], popups: [] }),
  update(s, inp, { frame }) {
    if (inp.right) s.x += 0.6;
    const l = lightAt(frame);
    if (l !== s.light) { s.light = l; D.popup(s, `조명: ${l.name}`, 64, 74, D.C.accent, 60); }
  },
  draw(ctx, s, { assets, params, index }) {
    const scr = P.surface(`wb-scene-${index}`);
    drawRoom(scr.ctx, assets, s.x);
    const buf = P.readLinear(scr);
    const L = s.light.color;
    for (let i = 0; i < buf.length; i += 3) { buf[i] *= L[0]; buf[i + 1] *= L[1]; buf[i + 2] *= L[2]; }
    // 흰 종이 안쪽 픽셀 평균 = 카메라가 본 '흰색'
    const seen = [0, 0, 0]; let n = 0;
    for (let y = PAPER.y + 3; y < PAPER.y + PAPER.h - 3; y++) for (let x = PAPER.x + 3; x < PAPER.x + PAPER.w - 3; x++) {
      for (let k = 0; k < 3; k++) seen[k] += buf[(y * W + x) * 3 + k];
      n++;
    }
    const white = seen.map((v) => v / n);
    const gains = params.auto ? whiteBalanceGains(white) : [1, 1, 1];
    for (let i = 0; i < buf.length; i += 3) { buf[i] *= gains[0]; buf[i + 1] *= gains[1]; buf[i + 2] *= gains[2]; }
    P.present(ctx, `wb-${index}`, buf, W, H);
    const paper = applyGains(white, gains).map(P.toByte);
    const spread = Math.max(...paper) - Math.min(...paper);

    // 종이 표시와 값
    ctx.strokeStyle = D.C.ink; ctx.lineWidth = 2; ctx.strokeRect(PAPER.x - 1, PAPER.y - 1, PAPER.w + 2, PAPER.h + 2); ctx.lineWidth = 1;
    D.text(ctx, '흰 종이', PAPER.x + PAPER.w / 2, PAPER.y + PAPER.h + 8, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.8)', align: 'center' });
    P.card(ctx, `종이 RGB ${P.rgbStr(...paper)}`, 8, 30, spread <= 8 ? D.C.on : D.C.off);
    P.card(ctx, `게인 R×${gains[0].toFixed(2)} G×1.00 B×${gains[2].toFixed(2)}`, 8, 46);
    P.card(ctx, `조명: ${s.light.name}`, 312, 30, 'rgba(27,31,39,0.8)', 'right');
    D.drawPopups(ctx, s);
  },
};
