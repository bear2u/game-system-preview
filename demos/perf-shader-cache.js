import * as D from '../src/engine/draw.js';
import { createShaderCache } from '../src/core/perf-b.js';
import { card, frameGraph, tag, MUTED } from '../src/engine/perf-b-ui.js';

// 로딩(0.6초)이 끝나면 → 로 걷는다. 다가가면 처음 보는 효과(셰이더)가 켜진다.
// OFF는 처음 켜질 때 셰이더를 번역하느라 150ms 멈추고, ON은 같은 로딩 시간 안에 지난번 파이프라인 캐시 목록으로 미리 번역해 둔다.
const LOAD = 36, COMPILE_MS = 150, GROUND = 150, SPEED = 1.6;
const FX = [
  { key: 'fire', name: '불꽃', x: 86, color: '#f07c2a' },
  { key: 'water', name: '물', x: 146, color: '#3e8fdd' },
  { key: 'glass', name: '유리', x: 206, color: '#59c7d9' },
  { key: 'magic', name: '마법진', x: 266, color: '#8e4ec6' },
];
const LAST_RUN = FX.map((f) => f.key); // 지난번 실행에서 저장한 파이프라인 캐시

function effect(ctx, f, t) {
  const x = f.x, y = GROUND;
  ctx.fillStyle = f.color;
  if (f.key === 'fire') {
    const h = 16 + Math.sin(t * 0.4) * 3;
    ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.quadraticCurveTo(x, y - h * 2, x + 7, y); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.quadraticCurveTo(x, y - h, x + 3, y); ctx.fill();
  } else if (f.key === 'water') {
    ctx.fillRect(x - 12, y - 4, 24, 4);
    const h = 18 + Math.sin(t * 0.3) * 4;
    ctx.fillRect(x - 2, y - h, 4, h);
    ctx.beginPath(); ctx.arc(x, y - h, 5, 0, 7); ctx.fill();
  } else if (f.key === 'glass') {
    ctx.globalAlpha = 0.75;
    ctx.beginPath(); ctx.moveTo(x, y - 30); ctx.lineTo(x + 9, y - 12); ctx.lineTo(x, y); ctx.lineTo(x - 9, y - 12); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = D.C.white; ctx.fillRect(x - 3, y - 22, 2, 8);
  } else {
    ctx.strokeStyle = f.color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y - 3, 14, 4, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y - 14 - Math.sin(t * 0.25) * 3, 3, 0, 7); ctx.fill(); ctx.lineWidth = 1;
  }
}

export default {
  id: 'perf-shader-cache',
  keys: ['right'],
  frames: 250,
  variants: [
    { label: 'OFF', sub: '처음 보는 효과에서 그때 번역', params: { pre: false } },
    { label: 'ON', sub: '로딩 중에 캐시 목록대로 미리 번역', params: { pre: true } },
  ],
  input: (f) => ({ right: f >= LOAD + 4 && f < 246 }),
  init: ({ params }) => ({
    cache: createShaderCache({ compileMs: COMPILE_MS, precompiled: params.pre ? LAST_RUN : [] }),
    x: 24, t: 0, freeze: 0, hist: [], seen: new Set(), hitches: 0, f: 0,
  }),
  update(s, inp, { frame }) {
    s.f = frame;
    if (frame < LOAD) return;
    if (s.freeze > 0) { s.freeze--; return; } // 번역이 끝날 때까지 게임 전체가 멈춘다
    s.t++;
    if (inp.right) s.x = Math.min(304, s.x + SPEED);
    let ms = 1000 / 60;
    for (const f of FX) {
      if (s.seen.has(f.key) || s.x < f.x - 34) continue;
      s.seen.add(f.key);
      const wait = s.cache.use(f.key);
      if (wait > 0) {
        ms += wait; s.freeze = Math.round(wait / (1000 / 60)); s.hitches++;
        D.popup(s, `${wait}ms 멈춤: '${f.name}' 셰이더 번역`, Math.min(250, Math.max(70, f.x)), GROUND - 58, D.C.off, 60);
      } else D.popup(s, `'${f.name}' 미리 번역됨 0ms`, Math.min(250, Math.max(70, f.x)), GROUND - 58, D.C.on, 40);
    }
    s.hist.push(ms);
  },
  trace: (s) => ({ x: Math.round(s.x), hitches: s.hitches, freeze: s.freeze }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 30 }]);
    for (const f of FX) {
      if (s.seen.has(f.key)) effect(ctx, f, s.t);
      else { ctx.fillStyle = 'rgba(27,31,39,0.25)'; ctx.fillRect(f.x - 8, GROUND - 3, 16, 3); }
    }
    D.sprite(ctx, assets.hero, s.x, GROUND + 1, 34);
    frameGraph(ctx, 176, 30, 134, 30, s.hist, { slots: 110 });
    D.text(ctx, '프레임 시간', 176, 70, { size: 8, color: MUTED });
    D.text(ctx, `히치 ${s.hitches}번`, 310, 70, { size: 9, weight: 900, align: 'right', color: s.hitches ? D.C.off : D.C.on });
    if (s.f < LOAD) {
      ctx.fillStyle = 'rgba(27,31,39,0.82)'; ctx.fillRect(0, 0, 320, 180);
      D.text(ctx, '로딩 중', 160, 74, { size: 13, weight: 900, color: D.C.white, align: 'center' });
      D.bar(ctx, 110, 90, 100, 6, s.f / LOAD, D.C.accent);
      const n = params.pre ? Math.min(FX.length, Math.floor((s.f / LOAD) * (FX.length + 1))) : 0;
      D.text(ctx, params.pre ? `셰이더 미리 번역 ${n}/${FX.length} (파이프라인 캐시 목록)` : '메시·텍스처만 불러옴', 160, 110, { size: 9, color: params.pre ? '#7ee2a8' : '#c9cfdb', align: 'center' });
    }
    if (s.freeze > 0) D.text(ctx, '멈춤', s.x, GROUND - 44, { size: 9, weight: 900, color: D.C.white, bg: D.C.off, align: 'center' });
    D.drawPopups(ctx, s);
    tag(ctx, '번역 시간 150ms 가정 (시뮬레이션)', 320, 172);
  },
};
