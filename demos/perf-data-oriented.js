import { fieldAddresses, cacheLines } from '../src/core/perf-c.js';
import * as D from '../src/engine/draw.js';
import { card, tag, MUTED } from '../src/engine/perf-c-ui.js';

const N = 16, LINE = 64, FIELD = 8, STRUCT = 64; // 적 16마리, 필드 8개(각 8바이트), 캐시 줄 64바이트
const FIELDS = ['위치', '속도', '체력', '이름', 'AI', '애니', '소리', '기타'];
const MISS = 10, HIT = 2; // 가상의 시간: 메모리에서 줄 가져오기 10, 캐시에 있으면 2
const SLOT = 8, LX = 12, LY = 52;

// 바이트 주소 → 그 자리에 어떤 필드의 몇 번째 적이 있는가
const cellAt = (layout, addr) => (layout === 'aos'
  ? { field: (addr % STRUCT) / FIELD, ent: Math.floor(addr / STRUCT) }
  : { field: Math.floor(addr / (N * FIELD)), ent: (addr % (N * FIELD)) / FIELD });

function plan(layout) {
  const addrs = fieldAddresses(layout, N, { structBytes: STRUCT, fieldBytes: FIELD });
  const loaded = new Set();
  let t = 10;
  return addrs.map((a, ent) => {
    const line = Math.floor(a / LINE);
    const miss = !loaded.has(line);
    loaded.add(line);
    const loadAt = t;
    t += (miss ? MISS : 0) + HIT;
    return { ent, line, miss, loadAt, doneAt: t };
  });
}

export default {
  id: 'perf-data-oriented',
  keys: [],
  frames: 230,
  variants: [
    { label: '개념', color: D.C.off, sub: '적 하나에 필드가 다 붙어 있음', params: { layout: 'aos' } },
    { label: '개념', color: D.C.on, sub: '위치만 따로 모아 둠', params: { layout: 'soa' } },
  ],
  init: ({ params }) => {
    const steps = plan(params.layout);
    return { steps, lines: cacheLines(steps.map((s) => s.line * LINE), LINE), f: 0 };
  },
  update(s, inp, { frame }) { s.f = frame; },
  trace: (s) => ({ done: s.steps.filter((x) => x.doneAt <= s.f).length, fetched: s.steps.filter((x) => x.miss && x.loadAt <= s.f).length }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#eef1f6'; ctx.fillRect(0, 0, 320, 180);
    card(ctx, 4, 22, 312, 120);
    D.text(ctx, '할 일: 적 16마리의 위치만 읽어 이동시키기', 10, 32, { size: 9, color: MUTED });
    // 범례
    ctx.fillStyle = D.C.info; ctx.fillRect(220, 28, 8, 8); D.text(ctx, '위치', 231, 32, { size: 8 });
    ctx.fillStyle = '#c9ced8'; ctx.fillRect(256, 28, 8, 8); D.text(ctx, '다른 필드', 267, 32, { size: 8 });
    D.text(ctx, '메모리 (한 줄 = 캐시 줄 64바이트)', 10, 44, { size: 8, color: MUTED });
    const fetched = new Set(s.steps.filter((x) => x.miss && x.loadAt <= s.f).map((x) => x.line));
    const cur = s.steps.find((x) => s.f >= x.loadAt && s.f < x.doneAt);
    const done = s.steps.filter((x) => x.doneAt <= s.f).length;
    for (let line = 0; line < 16; line++) {
      const x = LX + (line % 4) * 76, y = LY + Math.floor(line / 4) * 20;
      for (let k = 0; k < 8; k++) {
        const c = cellAt(params.layout, line * LINE + k * FIELD);
        ctx.fillStyle = c.field === 0 ? (c.ent < done ? '#93a8f0' : D.C.info) : '#c9ced8';
        ctx.fillRect(x + k * SLOT, y, SLOT - 1, 12);
      }
      if (fetched.has(line)) { ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2; ctx.strokeRect(x - 1, y - 1, 8 * SLOT + 1, 14); ctx.lineWidth = 1; }
      if (cur && cur.line === line && cur.miss && s.f < cur.loadAt + MISS) { ctx.fillStyle = 'rgba(255,178,36,0.45)'; ctx.fillRect(x - 1, y - 1, 8 * SLOT + 1, 14); }
    }
    const nFetched = fetched.size, useful = params.layout === 'aos' ? FIELD : LINE;
    D.text(ctx, `노란 테두리 = 메모리에서 가져온 줄 · 가져온 64바이트 중 쓸모 ${useful}바이트`, 10, 134, { size: 8, color: MUTED });
    const finished = done === N;
    const total = s.steps[N - 1].doneAt - s.steps[0].loadAt;
    D.text(ctx, finished ? `캐시 줄 ${nFetched}번 가져옴 · 걸린 시간 ${total}` : `위치 ${done}/16 처리 · 캐시 줄 ${nFetched}번 가져옴`, 160, 160, { size: 11, color: D.C.white, bg: !finished ? D.C.ink : params.layout === 'aos' ? D.C.off : D.C.on, align: 'center' });
    tag(ctx, 314, '가상 시간: 줄 가져오기 10, 계산 2', 44);
  },
};
