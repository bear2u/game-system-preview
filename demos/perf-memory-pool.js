import { createPool, createHeap } from '../src/core/perf-c.js';
import * as D from '../src/engine/draw.js';
import { card, frameGraph, tag, BUDGET, MUTED } from '../src/engine/perf-c-ui.js';

const GROUND = 96, FIRE_EVERY = 5, LIFE = 44, POOL = 12;
const BASE_MS = 7; // 탄환 말고 나머지 게임 비용
const GC = { gcAt: 14, baseMs: 4, msPerObject: 2.2 }; // 쓰레기 수집 멈춤 비용 모델

export default {
  id: 'perf-memory-pool',
  keys: ['fire'],
  frames: 230,
  variants: [
    { label: 'OFF', sub: '탄환마다 새로 할당', params: { pool: false } },
    { label: 'ON', sub: '미리 만든 12칸을 돌려 씀', params: { pool: true } },
  ],
  // OFF의 쓰레기 수집은 108, 183프레임에 일어난다 (simulate로 확인). 그 둘레만 0.25배 슬로모
  speed: (f) => ([108, 183].some((g) => f >= g - 4 && f < g + 10) ? 0.25 : 1),
  input: () => ({ fire: true }),
  init: ({ params }) => ({
    pool: params.pool ? createPool(POOL) : null,
    heap: params.pool ? null : createHeap(GC),
    bullets: [], ms: BASE_MS, hist: [], hold: 0, gcCount: 0, max: BASE_MS, used: new Set(), reuse: 0,
  }),
  update(s, inp, { frame, params }) {
    s.hist.push(s.ms); if (s.hist.length > 80) s.hist.shift();
    if (s.hold > 0) { s.hold--; return; } // 앞 프레임이 길면 화면이 멈춘다
    if (inp.fire && frame % FIRE_EVERY === 0) {
      const id = params.pool ? s.pool.acquire() : s.heap.alloc();
      if (params.pool && s.used.has(id)) s.reuse++;
      s.used.add(id);
      if (id >= 0) s.bullets.push({ id, x: 66, t: 0 });
    }
    for (const b of s.bullets) { b.t++; b.x += 5; }
    for (const b of s.bullets.filter((b) => b.t >= LIFE)) params.pool ? s.pool.release(b.id) : s.heap.free(b.id);
    s.bullets = s.bullets.filter((b) => b.t < LIFE);
    let ms = BASE_MS;
    if (!params.pool) {
      const gc = s.heap.collect();
      if (gc) { ms += gc; s.gcCount++; D.popup(s, `쓰레기 수집 멈춤 ${gc.toFixed(0)}ms`, 160, 70, D.C.off, 60); }
    }
    s.ms = ms;
    s.max = Math.max(s.max, ms);
    s.hold = Math.ceil(ms / BUDGET) - 1;
  },
  trace: (s) => ({ n: s.bullets.length, ms: s.ms, allocs: s.heap ? s.heap.allocs : s.pool.allocs - POOL, reuse: s.reuse }),
  draw(ctx, s, { assets, params }) {
    ctx.fillStyle = '#eef1f6'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = D.C.grass; ctx.fillRect(0, GROUND, 320, 14);
    if (assets.hero) D.sprite(ctx, assets.hero, 44, GROUND + 1, 40);
    ctx.fillStyle = D.C.accent;
    for (const b of s.bullets) ctx.fillRect(b.x, GROUND - 22, 9, 4);
    // 아래: 메모리 칸
    card(ctx, 4, 112, 200, 64);
    if (params.pool) {
      D.text(ctx, `풀 ${POOL}칸 (시작할 때 한 번 할당)`, 10, 121, { size: 9, color: MUTED });
      s.pool.slots.forEach((c, i) => {
        ctx.fillStyle = c.used ? D.C.info : '#d9dde5';
        ctx.fillRect(10 + i * 15, 130, 12, 12);
      });
      const fresh = s.pool.allocs - POOL;
      D.text(ctx, `플레이 중 새 할당 ${fresh}회 · 재사용 ${s.reuse}회`, 10, 160, { size: 10, color: fresh ? D.C.off : D.C.on, weight: 800 });
    } else {
      const h = s.heap;
      D.text(ctx, '힙: 파랑 사용 중 · 회색 쓰레기', 10, 121, { size: 9, color: MUTED });
      const cells = h.live + h.garbage;
      for (let i = 0; i < cells; i++) {
        ctx.fillStyle = i < h.garbage ? '#9aa1ae' : D.C.info;
        ctx.fillRect(10 + (i % 24) * 8, 129 + Math.floor(i / 24) * 8, 6, 6);
      }
      D.text(ctx, `플레이 중 새 할당 ${h.allocs}회`, 10, 160, { size: 10, color: D.C.off, weight: 800 });
    }
    card(ctx, 208, 112, 108, 64);
    D.text(ctx, `프레임 ${s.ms.toFixed(1)}ms`, 214, 121, { size: 9, color: s.ms > BUDGET ? D.C.off : D.C.on });
    frameGraph(ctx, { x: 214, y: 128, w: 96, h: 26, hist: s.hist, top: 50 });
    D.text(ctx, `최대 ${s.max.toFixed(0)}ms`, 214, 165, { size: 9, color: s.max > BUDGET ? D.C.off : D.C.on });
    tag(ctx, 320, '멈춤 시간은 비용 모델 (시뮬레이션)', 30);
    D.drawPopups(ctx, s);
  },
};
