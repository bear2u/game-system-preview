import * as D from '../src/engine/draw.js';
import * as U from '../src/engine/audio-ui.js';
import { occlude, lowpassGain, segmentHitsRect } from '../src/core/audio.js';

// 위에서 본 방. 방 안 라디오가 음악을 튼다. 주인공: 문 앞 → 벽 옆으로 이동 → 문이 닫힘.
const WALLS = [
  { x: 190, y: 30, w: 4, h: 26 }, { x: 190, y: 72, w: 4, h: 26 },
  { x: 190, y: 30, w: 100, h: 4 }, { x: 190, y: 94, w: 100, h: 4 }, { x: 286, y: 30, w: 4, h: 68 },
];
const DOOR = { x: 190, y: 56, w: 4, h: 16 };
const RADIO = { x: 250, y: 64 };
const CLOSE_AT = 140;
const earOf = (p) => ({ x: p.x + 8, y: p.y - 8 });
const heroAt = (f) => ({ x: 120, y: f < 50 ? 64 : f < 80 ? 64 - (26 * (f - 50)) / 30 : 38 });
const BANDS = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const NAMES = { clear: '막힘 없음', obstruction: '옵스트럭션: 직접 경로만 막힘', occlusion: '오클루전: 문까지 닫혀 전부 막힘' };
const dB = (g) => Math.round(20 * Math.log10(g)) || 0;

function firstHit(a, b, rects) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y));
  for (let i = 0; i <= n; i++) {
    const p = { x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n };
    if (rects.some((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h)) return p;
  }
  return null;
}

export default {
  id: 'audio-occlusion',
  keys: [],
  frames: 220,
  variants: [
    { label: '개념', color: D.C.off, sub: '처리 없음: 벽을 뚫고 그대로', params: { occl: false } },
    { label: '개념', color: D.C.on, sub: '오클루전/옵스트럭션 처리', params: { occl: true } },
  ],
  init: () => ({ f: 0, hero: heroAt(0), geo: occlude(RADIO, earOf(heroAt(0)), WALLS, [DOOR], false), closed: false }),
  update(s, inp, { frame }) {
    s.f = frame;
    s.hero = heroAt(frame);
    s.closed = frame >= CLOSE_AT;
    s.geo = occlude(RADIO, earOf(s.hero), WALLS, [DOOR], s.closed);
  },
  trace: (s) => ({ state: s.geo.state, gain: s.geo.gain, cutoff: s.geo.cutoff }),
  draw(ctx, s, { params, assets }) {
    U.panel(ctx, { sky: ['#d9e6cf', '#e7efdc'] });
    const r = params.occl ? s.geo : { state: 'clear', gain: 1, cutoff: 20000 };
    // 방 바닥과 벽
    ctx.fillStyle = '#efe3c8'; ctx.fillRect(194, 34, 92, 60);
    ctx.fillStyle = '#5b4636'; for (const w of WALLS) ctx.fillRect(w.x, w.y, w.w, w.h);
    if (s.closed) { ctx.fillStyle = '#a0522d'; ctx.fillRect(DOOR.x - 1, DOOR.y, DOOR.w + 2, DOOR.h); }
    U.label(ctx, s.closed ? '문 닫힘' : '문 열림', 172, 84, s.closed ? D.C.off : '#5b5f6b', 8, 'center');
    // 라디오
    ctx.fillStyle = U.INK; ctx.fillRect(RADIO.x - 9, RADIO.y - 6, 18, 12);
    ctx.fillStyle = D.C.accent; ctx.beginPath(); ctx.arc(RADIO.x - 3, RADIO.y, 3.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#ddd'; ctx.fillRect(RADIO.x + 2, RADIO.y - 3, 5, 2);
    U.label(ctx, '라디오', RADIO.x, RADIO.y + 14, U.INK, 8, 'center');
    // 소리 경로: 직선 광선, 막히면 빨간 X. 옵스트럭션이면 문틈으로 돌아가는 경로(노랑)
    const h = earOf(s.hero);
    const hit = firstHit(RADIO, h, s.geo.hits.length ? s.geo.hits : []);
    ctx.setLineDash([4, 3]);
    U.polyline(ctx, [RADIO, h], hit ? D.C.off : D.C.on, 1.5);
    ctx.setLineDash([]);
    if (hit) {
      ctx.strokeStyle = D.C.off; ctx.lineWidth = 2.5; ctx.beginPath();
      ctx.moveTo(hit.x - 5, hit.y - 5); ctx.lineTo(hit.x + 5, hit.y + 5); ctx.moveTo(hit.x + 5, hit.y - 5); ctx.lineTo(hit.x - 5, hit.y + 5); ctx.stroke(); ctx.lineWidth = 1;
    }
    if (params.occl && s.geo.via) U.polyline(ctx, [RADIO, s.geo.via, h], D.C.accent, 2);
    if (assets.hero) D.sprite(ctx, assets.hero, s.hero.x, s.hero.y + 12, 26);
    U.ear(ctx, h.x + 2, h.y, 4.5);
    // 상태 카드
    const blocked = s.geo.state !== 'clear';
    if (params.occl) U.card(ctx, NAMES[s.geo.state], 8, 96, s.geo.state === 'clear' ? D.C.on : s.geo.state === 'obstruction' ? '#c27c0e' : D.C.off, 8);
    else U.card(ctx, blocked ? '벽 뒤인데 그대로 들림' : '막힘 없음', 8, 96, blocked ? D.C.off : U.INK, 8);
    // 아래 1: 음량
    U.label(ctx, '들리는 음량', 8, 112, '#5b5f6b', 8);
    U.hbar(ctx, 8, 122, 84, 12, r.gain, params.occl && r.gain < 1 ? D.C.off : D.C.on);
    U.label(ctx, `${dB(r.gain)}dB`, 8, 146, U.INK, 10);
    U.label(ctx, r.cutoff < 20000 ? `${r.cutoff}Hz 위 깎임` : '고음까지 그대로', 8, 162, r.cutoff < 20000 ? D.C.off : '#5b5f6b', 8);
    // 아래 2: 주파수별 크기 (음량 × 저역 통과, −40~0dB)
    const SX = 112, SW = 22;
    U.label(ctx, '주파수별 크기 (고음이 깎이면 먹먹함)', SX, 112, '#5b5f6b', 8);
    BANDS.forEach((f, i) => {
      const g = r.gain * lowpassGain(f, r.cutoff);
      const frac = Math.max(0, (40 + 20 * Math.log10(g)) / 40);
      U.vbar(ctx, SX + i * SW, 166, 16, 46, frac, f > r.cutoff ? D.C.off : '#4a6fa5');
      U.label(ctx, f >= 1000 ? `${f / 1000}k` : `${f}`, SX + i * SW + 8, 173, '#5b5f6b', 6, 'center');
    });
  },
};
