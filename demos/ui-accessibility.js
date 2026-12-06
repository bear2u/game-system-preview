import { createBindings, subtitleAt, shakeAmplitude, simulateCvd, simulateCvdPixels } from '../src/core/ui-b.js';
import * as D from '../src/engine/draw.js';
import { card, stat, offscreen } from '../src/engine/ui-b-draw.js';

const P = 72; // 한 장면 길이 (4장면)
const GROUND = 132;
const J_PRESSES = [14, 50];
const CUES = [
  { from: P + 6, to: P + 42, who: '촌장', text: '다리가 무너졌다네.' },
  { from: P + 44, to: P + 70, who: '촌장', text: '동쪽 길로 돌아가게.' },
];
const BOOM = 3 * P + 12;
const SHAKE = 12;
const PAL = {
  off: { ally: [0x4a, 0xa8, 0x3a], enemy: [0xd9, 0x4a, 0x3a] },
  on: { ally: [0x00, 0x72, 0xb2], enemy: [0xe6, 0x9f, 0x00] },
};
const hex = (c) => `rgb(${c.join(',')})`;
// 녹색맹 시야에서 아군·적 색이 얼마나 떨어져 보이는가 (sRGB 거리, 실제 계산)
const seenGap = (p) => {
  const a = simulateCvd(p.ally, 'deutan'), e = simulateCvd(p.enemy, 'deutan');
  return Math.round(Math.hypot(a[0] - e[0], a[1] - e[1], a[2] - e[2]));
};
const TITLES = ['1/4 키 재설정: 점프를 J로', '2/4 자막: 소리를 못 듣는 플레이어', '3/4 색각 이상 모드: 적과 아군', '4/4 모션 편안함: 폭발 흔들림'];

export default {
  id: 'ui-accessibility',
  keys: ['J'],
  frames: 4 * P,
  variants: [
    { label: 'OFF', sub: '기본 설정', params: { remap: false, subs: false, cb: false, comfort: 1 } },
    { label: 'ON', sub: '접근성 옵션 켬', params: { remap: true, subs: true, cb: true, comfort: 0 } },
  ],
  input: (f) => ({ J: J_PRESSES.some((p) => f >= p && f < p + 6) }),
  init: ({ params }) => {
    const binds = createBindings({ jump: 'Space' });
    if (params.remap) binds.remap('jump', 'J');
    return { binds, prevJ: false, y: 0, vy: 0, jumps: 0, presses: 0, read: 0, seen: new Set(), shake: 0, maxShake: 0, sx: 0, sy: 0, parts: [], rand: D.rng(7), f: 0 };
  },
  update(s, inp, { frame, params }) {
    s.f = frame;
    // 1) 키 재설정: 누른 키를 바인딩에 물어 본다
    if (inp.J && !s.prevJ) {
      s.presses++;
      if (s.binds.actionFor('J') === 'jump' && s.y === 0) { s.vy = -4.6; s.jumps++; D.popup(s, '점프!', 96, GROUND - 60, D.C.on, 30); }
      else if (s.binds.actionFor('J') !== 'jump') D.popup(s, 'J: 아무 동작 없음', 96, GROUND - 60, D.C.off, 30);
    }
    s.prevJ = !!inp.J;
    if (s.vy !== 0 || s.y < 0) { s.y += s.vy; s.vy += 0.3; if (s.y >= 0) { s.y = 0; s.vy = 0; } }
    // 2) 자막: 켜져 있을 때 화면에 나온 대사 수
    const cue = subtitleAt(CUES, frame);
    if (cue && params.subs && !s.seen.has(cue.text)) { s.seen.add(cue.text); s.read++; }
    // 4) 모션 편안함: 폭발 순간 흔들림, 설정값만큼 줄인다
    if (frame === BOOM) {
      s.shake = shakeAmplitude(SHAKE, params.comfort);
      s.maxShake = s.shake;
      D.burst(s.parts, 200, GROUND - 12, 14, s.rand, { color: '#ffb224', speed: 3.4, life: 26, r: 4, up: 1.5 });
    }
    s.sx = s.shake * Math.sin(frame * 2.1); s.sy = s.shake * Math.cos(frame * 2.9);
    s.shake *= 0.94; if (s.shake < 0.3) s.shake = 0;
    s.parts = D.tickParticles(s.parts, 0.12);
  },
  trace: (s) => ({ jumps: s.jumps, read: s.read, shake: +s.maxShake.toFixed(1) }),
  draw(ctx, s, { assets, params, frame }) {
    const phase = Math.min(3, Math.floor(frame / P));
    if (phase === 2) drawColorScene(ctx, params);
    else {
      ctx.fillStyle = D.C.ink; ctx.fillRect(0, 0, 320, 180);
      ctx.save();
      ctx.translate(Math.round(s.sx), Math.round(s.sy));
      D.background(ctx, { hills: false, pit: false });
      ctx.fillStyle = D.C.grass; ctx.fillRect(-20, GROUND, 360, 70);
      if (phase === 0) {
        D.sprite(ctx, assets.hero, 96, GROUND + 1 + s.y, 40);
      } else if (phase === 1) {
        D.sprite(ctx, assets.hero, 110, GROUND + 1, 40);
        D.sprite(ctx, assets.npc, 210, GROUND + 1, 46, { flip: true });
        const cue = subtitleAt(CUES, frame);
        if (cue) soundWaves(ctx, 188, GROUND - 38, frame);
        if (cue && params.subs) {
          card(ctx, 40, 146, 240, 24, 'rgba(27,31,39,0.85)');
          D.text(ctx, `${cue.who}: ${cue.text}`, 160, 158, { size: 12, color: D.C.white, align: 'center' });
        }
      } else {
        D.sprite(ctx, assets.hero, 100, GROUND + 1, 40);
        D.sprite(ctx, assets.blob, 200, GROUND + 1, 28);
        if (frame >= BOOM && frame < BOOM + 6 && params.comfort === 0) {
          ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(200, GROUND - 12, 10 + (frame - BOOM) * 6, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1;
        }
        D.particles(ctx, s.parts);
      }
      ctx.restore();
    }
    // 장면 제목과 설정 카드 (흔들리지 않는 UI 층)
    D.text(ctx, TITLES[phase], 8, 32, { size: 10, color: D.C.white, bg: 'rgba(27,31,39,0.75)' });
    const opt = [
      `점프 키: ${s.binds.keyFor('jump')}`,
      `자막: ${params.subs ? '켬' : '끔'}`,
      `색각 모드: ${params.cb ? '켬' : '끔'}`,
      `화면 흔들림: ${Math.round(params.comfort * 100)}%`,
    ][phase];
    const good = [params.remap, params.subs, params.cb, params.comfort === 0][phase];
    stat(ctx, opt, 312, 32, good, 'right');
    const res = [
      `J를 ${s.presses}번 눌러 점프 ${s.jumps}번`,
      `읽을 수 있던 대사 ${s.read}/${CUES.length}`,
      `녹색맹 눈에 보이는 색 차이 ${seenGap(params.cb ? PAL.on : PAL.off)}`,
      `최대 흔들림 ${Math.round(s.maxShake)}px`,
    ][phase];
    const resGood = [s.jumps > 0 || s.presses === 0, s.read > 0, params.cb, s.maxShake === 0][phase];
    stat(ctx, res, 8, 54, resGood);
    D.drawPopups(ctx, s);
  },
};

function soundWaves(ctx, x, y, frame) {
  ctx.strokeStyle = D.C.ink; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const r = 5 + i * 5 + ((frame / 3) % 5);
    ctx.globalAlpha = 0.8 - i * 0.2;
    ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 0.75, Math.PI * 1.25); ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.lineWidth = 1;
}

// 3장면: 화면을 따로 그린 뒤 녹색맹(제2색맹) 행렬을 픽셀마다 곱해 그 눈에 보이는 모습으로 바꾼다
function drawColorScene(ctx, params) {
  const off = offscreen('cvd', 320, 180);
  const c = off.getContext('2d');
  D.background(c, { hills: false, pit: false });
  c.fillStyle = D.C.grass; c.fillRect(0, GROUND, 320, 48);
  const pal = params.cb ? PAL.on : PAL.off;
  for (let i = 0; i < 3; i++) {
    unit(c, 60 + i * 28, 98 + (i % 2) * 18, hex(pal.ally), 'circle');
    unit(c, 200 + i * 28, 98 + ((i + 1) % 2) * 18, hex(pal.enemy), params.cb ? 'tri' : 'circle');
  }
  const img = c.getImageData(0, 0, 320, 180);
  simulateCvdPixels(img.data, 'deutan');
  c.putImageData(img, 0, 0);
  ctx.drawImage(off, 0, 0);
  D.text(ctx, '아군', 88, 150, { size: 10, color: D.C.ink, align: 'center' });
  D.text(ctx, '적', 228, 150, { size: 10, color: D.C.ink, align: 'center' });
  D.text(ctx, '녹색맹(제2색맹) 눈으로 본 화면 · 시뮬레이션', 160, 170, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'center' });
}

function unit(c, x, y, color, shape) {
  c.fillStyle = color; c.strokeStyle = '#1b1f27'; c.lineWidth = 2;
  c.beginPath();
  if (shape === 'tri') { c.moveTo(x, y - 12); c.lineTo(x + 12, y + 9); c.lineTo(x - 12, y + 9); c.closePath(); }
  else c.arc(x, y, 11, 0, Math.PI * 2);
  c.fill(); c.stroke(); c.lineWidth = 1;
}
