import * as D from '../src/engine/draw.js';
import { countPermutations, usedPermutations } from '../src/core/perf-b.js';
import { card, MUTED } from '../src/engine/perf-b-ui.js';

// 셰이더에 옵션이 하나씩 늘어난다. 왼쪽은 가능한 조합을 전부 만들고, 오른쪽은 장면 재질이 쓰는 조합만 만든다.
const OPTS = [
  { key: 'shadow', name: '그림자', n: 2 }, { key: 'fog', name: '안개', n: 2 }, { key: 'skin', name: '스키닝', n: 2 },
  { key: 'normal', name: '노멀맵', n: 2 }, { key: 'lights', name: '조명 수', n: 4 }, { key: 'alpha', name: '투명', n: 2 },
  { key: 'wind', name: '바람', n: 2 }, { key: 'snow', name: '눈 덮임', n: 2 }, { key: 'quality', name: '품질', n: 3 },
  { key: 'platform', name: '기기', n: 2 },
];
const EVERY = 16, COMPILE_MS = 40, PER_DOT = 16;
// 장면 재질 14개(가정). 품질·기기는 모든 재질이 모든 값으로 쓰인다.
const r = D.rng(5);
const BASE = Array.from({ length: 14 }, () => Object.fromEntries(OPTS.slice(0, 8).map((o) => [o.key, Math.floor(r() * (o.key === 'lights' ? 3 : 1.6))])));
const MATS = BASE.flatMap((m) => [0, 1, 2].flatMap((q) => [0, 1].map((p) => ({ ...m, quality: q, platform: p }))));

function compute(s, frame, params) {
  s.k = Math.min(OPTS.length, 1 + Math.floor(frame / EVERY));
  const on = OPTS.slice(0, s.k);
  s.all = countPermutations(on.map((o) => o.n));
  s.used = usedPermutations(MATS, on.map((o) => o.key));
  s.count = params.prune ? s.used : s.all;
}

export default {
  id: 'perf-permutation',
  keys: [],
  frames: OPTS.length * EVERY + 40,
  variants: [
    { label: '개념', color: D.C.off, sub: '가능한 조합을 전부 만든다', params: { prune: false } },
    { label: '개념', color: D.C.on, sub: '재질이 쓰는 조합만 만든다', params: { prune: true } },
  ],
  init({ params }) { const s = {}; compute(s, 0, params); return s; },
  update(s, inp, { frame, params }) { compute(s, frame, params); },
  trace: (s) => ({ k: s.k, all: s.all, used: s.used }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#eef1f5'; ctx.fillRect(0, 0, 320, 180);
    // 옵션 목록
    card(ctx, 6, 26, 96, 150);
    OPTS.forEach((o, i) => {
      const on = i < s.k, y = 36 + i * 14;
      D.text(ctx, `${o.name}`, 12, y, { size: 9, weight: on ? 800 : 400, color: on ? D.C.ink : '#b7bcc6' });
      D.text(ctx, `×${o.n}`, 96, y, { size: 9, weight: 800, align: 'right', color: on ? D.C.info : '#b7bcc6' });
    });
    // 숫자
    const col = params.prune ? D.C.on : D.C.off;
    card(ctx, 108, 26, 206, 48);
    D.text(ctx, params.prune ? '만드는 변형 (장면 재질 14개가 쓰는 것)' : '만드는 변형 (가능한 조합 전부)', 114, 35, { size: 8, color: MUTED });
    D.text(ctx, `${s.count.toLocaleString()}개`, 114, 52, { size: 16, weight: 900, color: col });
    const sec = (s.count * COMPILE_MS) / 1000;
    D.text(ctx, `번역 ${sec >= 10 ? Math.round(sec) : sec.toFixed(1)}초`, 306, 52, { size: 10, weight: 900, align: 'right', color: col });
    D.text(ctx, params.prune ? `가능한 조합 ${s.all.toLocaleString()}개 중` : '', 114, 66, { size: 8, color: MUTED });
    D.text(ctx, `변형 1개 ${COMPILE_MS}ms 가정`, 306, 66, { size: 7, align: 'right', color: MUTED });
    // 점 하나 = 변형 16개
    card(ctx, 108, 80, 206, 96);
    const dots = Math.ceil(s.count / PER_DOT);
    for (let i = 0; i < Math.min(dots, 24 * 9); i++) {
      ctx.fillStyle = col;
      ctx.fillRect(116 + (i % 24) * 8, 88 + Math.floor(i / 24) * 8, 6, 6);
    }
    D.text(ctx, `■ 1칸 = 변형 ${PER_DOT}개`, 306, 168, { size: 7, align: 'right', color: MUTED });
  },
};
