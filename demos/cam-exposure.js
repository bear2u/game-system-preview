import * as D from '../src/engine/draw.js';
import * as P from '../src/engine/cam-a-post.js';
import { logAverage, targetEv, adaptEv, luminance } from '../src/core/cam-a.js';

// 동굴(어두움) ↔ 바깥(밝음) 두 화면. 주인공이 경계(x=320)를 넘으면 카메라가 옆 화면으로 넘어간다.
// 매 프레임 화면의 실제 HDR 픽셀에서 로그 평균 밝기를 재고(측광), 노출 EV가 그 목표를 지수 감쇠로 따라간다.
const GROUND = 140;
const SPEED = 2.2;
const CAVE_LIGHT = 0.05, SUN_LIGHT = 3.2;
const FIXED_EV = 1.5;
const TAU = 0.3; // 초
const STEP = 4; // 화면에 쓰는 노출은 1/4스톱 단위 (GIF 용량)

// 장면 조명 지도: 동굴 안은 0.05, 바깥은 3.2. 동굴 입구 너머로 보이는 바깥과 바깥에서 본 굴 안은 반대.
function illum(screen, x, y) {
  if (screen === 0) return x > 292 && y > 52 && y < GROUND ? SUN_LIGHT : CAVE_LIGHT;
  return x < 26 && y > 52 && y < GROUND ? CAVE_LIGHT : SUN_LIGHT;
}

function drawCave(c) {
  c.fillStyle = '#5a5049'; c.fillRect(0, 0, 320, 180);
  c.fillStyle = '#6f645b';
  for (let i = 0; i < 9; i++) c.fillRect(10 + i * 34, 20 + (i % 3) * 18, 22, 12);
  c.fillStyle = '#463d37';
  for (let x = 0; x < 300; x += 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 12, 20 + (x % 48 ? 10 : 22)); c.lineTo(x + 24, 0); c.fill(); }
  // 출구 너머 바깥
  P.sky(c, 320, 180, '#8fd3ff', '#e8f7ff', GROUND);
  c.save(); c.beginPath(); c.rect(0, 0, 292, 180); c.clip();
  c.fillStyle = '#5a5049'; c.fillRect(0, 0, 292, 180);
  c.fillStyle = '#6f645b';
  for (let i = 0; i < 8; i++) c.fillRect(10 + i * 34, 30 + (i % 3) * 22, 22, 12);
  c.fillStyle = '#463d37';
  for (let x = 0; x < 292; x += 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 12, 22 + (x % 48 ? 8 : 26)); c.lineTo(x + 24, 0); c.fill(); }
  c.restore();
  c.fillStyle = '#463d37'; c.fillRect(292, 0, 28, 52);
  P.ground(c, 320, GROUND, 180, '#7a6f66', '#4b423c');
  c.fillStyle = D.C.grass; c.fillRect(292, GROUND, 28, 6);
}

function drawOutside(c, assets) {
  P.sky(c, 320, 180, '#8fd3ff', '#e8f7ff', GROUND);
  P.hills(c, 320, 112, D.C.hillFar, 8, 0.03);
  P.hills(c, 320, 128, D.C.hillNear, 5, 0.05, 1);
  // 동굴 입구(왼쪽)
  c.fillStyle = '#6f645b'; c.fillRect(0, 30, 40, GROUND - 30);
  c.fillStyle = '#2a2420'; c.fillRect(0, 52, 26, GROUND - 52);
  P.ground(c, 320, GROUND);
  if (assets.tree) { D.sprite(c, assets.tree, 236, GROUND + 2, 62); }
}

export default {
  id: 'cam-exposure',
  keys: ['left', 'right'],
  frames: 236,
  variants: [
    { label: 'OFF', sub: `노출 고정 EV +${FIXED_EV}`, params: { auto: false } },
    { label: 'ON', sub: '화면 평균을 재서 노출이 천천히 따라감', params: { auto: true } },
  ],
  input: (f) => ({ right: f >= 6 && f < 76, left: f >= 132 && f < 192 }),
  init: ({ params }) => ({ x: 262, screen: 0, meter: null, meterScreen: -1, ev: params.auto ? null : FIXED_EV, target: null, hist: [], cutAt: 0, settled: true, popups: [] }),
  update(s, inp, { frame, params }) {
    s.x += (inp.right ? SPEED : 0) - (inp.left ? SPEED : 0);
    if (inp.left) s.flip = true;
    const screen = s.x < 320 ? 0 : 1;
    if (screen !== s.screen) {
      s.screen = screen; s.cutAt = frame; s.settled = false;
      const bright = screen === 1;
      if (params.auto) D.popup(s, bright ? '눈부심!' : '깜깜!', 160, 66, D.C.accent, 50);
      else D.popup(s, bright ? '하얗게 날아감' : '너무 어두움', 160, 66, D.C.off, 70);
    }
    if (s.meter === null || s.meterScreen !== s.screen) return; // 이 화면을 아직 재지 못함
    s.target = targetEv(s.meter);
    if (params.auto) {
      s.ev = s.ev === null ? s.target : adaptEv(s.ev, s.target, 1 / 60, TAU);
      if (!s.settled && Math.abs(s.ev - s.target) < 0.15) {
        s.settled = true;
        D.popup(s, `적응 끝 ${((frame - s.cutAt) / 60).toFixed(1)}초`, 160, 66, D.C.on, 60);
      }
    }
    if (frame % 3 === 0) s.hist.push([s.ev, s.target]);
  },
  trace: (s) => ({ x: Math.round(s.x), meter: s.meter && +s.meter.toFixed(4), ev: s.ev && +s.ev.toFixed(2), target: s.target && +s.target.toFixed(2) }),
  draw(ctx, s, { assets, index }) {
    const scr = P.surface(`exp-scene-${index}`);
    const c = scr.ctx;
    c.clearRect(0, 0, 320, 180);
    if (s.screen === 0) drawCave(c); else drawOutside(c, assets);
    if (assets.hero) D.sprite(c, assets.hero, s.x - s.screen * 320, GROUND + 1, 42, { flip: !!s.flip });
    const buf = P.half(P.readLinear(scr), 320, 180); // 절반 해상도 160×90에서 처리
    const lum = new Float32Array(160 * 90);
    for (let y = 0; y < 90; y++) for (let x = 0; x < 160; x++) {
      const i = y * 160 + x, k = illum(s.screen, x * 2 + 1, y * 2 + 1);
      buf[i * 3] *= k; buf[i * 3 + 1] *= k; buf[i * 3 + 2] *= k;
      lum[i] = luminance(buf[i * 3], buf[i * 3 + 1], buf[i * 3 + 2]);
    }
    s.meter = logAverage(lum); // 이번 화면의 측광값 → 다음 update가 노출을 고친다
    s.meterScreen = s.screen;
    const ev = s.ev ?? targetEv(s.meter);
    P.present(ctx, `exp-${index}`, buf, 160, 90, { exposure: 2 ** (Math.round(ev * STEP) / STEP), tone: 'aces', scale: 2 });

    // 글자
    P.card(ctx, `측정 평균 밝기 ${s.meter < 0.1 ? s.meter.toFixed(3) : s.meter.toFixed(2)}`, 314, 30, 'rgba(27,31,39,0.8)', 'right');
    const target = s.target ?? targetEv(s.meter);
    P.card(ctx, `목표 EV ${target >= 0 ? '+' : ''}${target.toFixed(1)}`, 314, 46, 'rgba(27,31,39,0.8)', 'right');
    const good = Math.abs(ev - target) < 0.5;
    P.card(ctx, `현재 노출 EV ${ev >= 0 ? '+' : ''}${ev.toFixed(1)}`, 314, 62, good ? D.C.on : D.C.off, 'right');
    // EV 기록 그래프 (처음부터 지금까지): 점선 = 목표, 실선 = 현재 노출
    const gx = 8, gy = 112, gw = 92, gh = 50;
    ctx.fillStyle = 'rgba(27,31,39,0.78)'; ctx.fillRect(gx, gy, gw, gh);
    const yOf = (v) => gy + gh - 6 - ((v + 4) / 11) * (gh - 12);
    const line = (k, color, dash) => {
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash(dash);
      ctx.beginPath();
      s.hist.forEach((h, i) => { const X = gx + 4 + i * 3 * (gw - 8) / 236, Y = yOf(h[k]); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
      ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
    };
    if (s.hist.length > 1) { line(1, '#c9cfdb', [3, 3]); line(0, D.C.accent, []); }
    D.text(ctx, 'EV 기록', gx + 4, gy + 7, { size: 8, color: '#c9cfdb' });
    D.text(ctx, '- - 목표', gx + gw - 4, gy + 7, { size: 8, color: '#c9cfdb', align: 'right' });
    D.text(ctx, s.screen === 0 ? '동굴 안' : '바깥', 160, 30, { size: 10, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'center' });
    D.drawPopups(ctx, s);
  },
};
