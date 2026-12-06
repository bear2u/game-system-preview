import * as D from '../src/engine/draw.js';
import * as U from '../src/engine/audio-ui.js';
import { sabineRT60, irEnvelope } from '../src/core/audio.js';

// 옆에서 본 세 구역. 주인공이 걸어가며 구역마다 한 번 손뼉을 친다.
const ZONES = [
  { name: '작은 방', x0: 0, x1: 100, dim: { w: 4, d: 3, h: 3 }, alpha: 0.3, bg: '#e9dcc4', first: 0.006 },
  { name: '큰 홀', x0: 100, x1: 210, dim: { w: 30, d: 20, h: 12 }, alpha: 0.2, bg: '#d5dbe8', first: 0.035 },
  { name: '동굴', x0: 210, x1: 320, dim: { w: 40, d: 15, h: 10 }, alpha: 0.1, bg: '#8b8d93', first: 0.05 },
].map((z) => ({ ...z, rt: sabineRT60(z.dim, z.alpha) }));
const FIXED_RT = 0.5;
const PATH = [[0, 44], [40, 44], [80, 150], [130, 150], [170, 262], [262, 262]];
const heroX = (f) => {
  for (let i = 1; i < PATH.length; i++) {
    const [f0, x0] = PATH[i - 1], [f1, x1] = PATH[i];
    if (f <= f1) return x0 + (x1 - x0) * Math.max(0, (f - f0) / (f1 - f0));
  }
  return 262;
};
const CLAPS = [14, 92, 182];
const GX = 10, GW = 300, T_MAX = 5, GY0 = 168, GH = 50;

// 임펄스 응답 그림용: 0~5초를 GW칸으로 나눠 칸마다 dB (직접음 + 초기 반사 + 잡음 꼬리)
function irBins(rt, first, seed) {
  const rand = D.rng(seed);
  return Array.from({ length: GW / 2 }, (_, i) => {
    const t = (i * 2 * T_MAX) / GW;
    if (i === 0) return 0;
    if (t < first) return -60;
    const db = 20 * Math.log10(irEnvelope(t, rt)) - rand() * 12;
    return Math.max(-60, db);
  });
}

export default {
  id: 'audio-reverb',
  keys: ['손뼉'],
  frames: 262,
  variants: [
    { label: '개념', color: D.C.off, sub: `어디서나 같은 잔향 ${FIXED_RT}초`, params: { zones: false } },
    { label: '개념', color: D.C.on, sub: '리버브 존: 구역 크기·재질로 잔향 시간', params: { zones: true } },
  ],
  input: (f) => ({ 손뼉: CLAPS.some((c) => f >= c && f < c + 6) }),
  init: ({ params }) => {
    const irs = ZONES.map((z, i) => irBins(params.zones ? z.rt : FIXED_RT, params.zones ? z.first : 0.01, 7 + i));
    return { f: 0, x: heroX(0), zi: 0, irs, clapF: -999 };
  },
  update(s, inp, { frame }) {
    s.f = frame;
    s.x = heroX(frame);
    s.zi = ZONES.findIndex((z) => s.x >= z.x0 && s.x < z.x1);
    if (CLAPS.includes(frame)) s.clapF = frame;
  },
  trace: (s) => ({ x: Math.round(s.x), zone: ZONES[s.zi].name }),
  draw(ctx, s, { params, assets }) {
    U.panel(ctx, { sky: ['#cfd8e2', '#e6ebf0'] });
    const rtOf = (z) => (params.zones ? z.rt : FIXED_RT);
    // 구역
    for (const z of ZONES) {
      ctx.fillStyle = z.bg; ctx.fillRect(z.x0, 26, z.x1 - z.x0, 66);
      ctx.fillStyle = '#6f675c'; ctx.fillRect(z.x0, 92, z.x1 - z.x0, 12);
      ctx.fillStyle = '#4a4f5a'; ctx.fillRect(z.x1 - 1, 26, 2, 78);
    }
    // 동굴 천장 바위, 홀 기둥
    ctx.fillStyle = '#5d5f66'; for (let x = 214; x < 320; x += 18) { ctx.beginPath(); ctx.moveTo(x, 26); ctx.lineTo(x + 9, 26); ctx.lineTo(x + 4, 38); ctx.fill(); }
    ctx.fillStyle = '#b5bccb'; for (const x of [130, 180]) ctx.fillRect(x, 56, 6, 36);
    // 손뼉 후 퍼지는 울림 고리: 잔향 시간만큼 남는다 (1초 = 20프레임)
    const z = ZONES[s.zi];
    const age = s.f - s.clapF, life = rtOf(z) * 20;
    if (age >= 0 && age < life) {
      const k = age / life;
      ctx.strokeStyle = `rgba(62,99,221,${(1 - k).toFixed(2)})`; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) { const r = 8 + ((age * 1.2 + i * 9) % 26); ctx.beginPath(); ctx.arc(s.x, 74, r, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); }
      ctx.lineWidth = 1;
    }
    for (const z of ZONES) {
      U.label(ctx, `${z.name} ${z.dim.w}×${z.dim.d}×${z.dim.h}m`, z.x0 + 4, 44, z.name === '동굴' ? '#fff' : U.INK, 7);
      U.card(ctx, `잔향 ${rtOf(z).toFixed(1)}초`, z.x0 + 4, 57, params.zones ? '#3e63dd' : '#6b6f7a', 8);
    }
    if (assets.hero) D.sprite(ctx, assets.hero, s.x, 93, 28);
    // 아래: 현재 구역의 임펄스 응답 (dB, 0~5초)
    U.label(ctx, `${z.name}의 임펄스 응답 = 컨볼루션 리버브가 입히는 울림 (dB)`, GX, 111, '#5b5f6b', 8);
    ctx.fillStyle = '#c9c2b2'; ctx.fillRect(GX, GY0, GW, 1);
    for (let t = 1; t <= 4; t++) { ctx.fillRect(GX + (t / T_MAX) * GW, GY0, 1, 3); U.label(ctx, `${t}s`, GX + (t / T_MAX) * GW, GY0 + 7, '#5b5f6b', 6, 'center'); }
    ctx.fillStyle = params.zones ? '#3e63dd' : '#6b6f7a';
    s.irs[s.zi].forEach((db, i) => {
      const h = Math.round(((60 + db) / 60) * GH);
      if (h > 0) ctx.fillRect(GX + i * 2, GY0 - h, 1, h);
    });
    const rt = rtOf(z);
    const xr = GX + (Math.min(rt, T_MAX) / T_MAX) * GW;
    U.polyline(ctx, [{ x: GX, y: GY0 - GH }, { x: xr, y: GY0 }], D.C.off, 1);
    ctx.fillStyle = D.C.off; ctx.fillRect(Math.round(xr), GY0 - 8, 2, 8);
    U.card(ctx, `−60dB까지 ${rt.toFixed(1)}초`, Math.min(xr + 4, 250), GY0 - 16, D.C.off, 8);
  },
};
