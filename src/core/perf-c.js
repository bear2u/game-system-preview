// 3단계 작업 단위 perf-c (성능) 핵심 계산. 캔버스 없이 돌아가는 순수 함수만 둔다.

// 격자 너비 우선 탐색. expanded는 실제로 꺼내 본 칸 수(작업량)다.
export function bfsPath(g, start, goal) {
  const key = (x, y) => y * g.w + x;
  const prev = new Int32Array(g.w * g.h).fill(-2);
  const queue = [key(start.x, start.y)];
  prev[queue[0]] = -1;
  let expanded = 0;
  for (let head = 0; head < queue.length; head++) {
    const k = queue[head];
    expanded++;
    const x = k % g.w, y = (k - x) / g.w;
    if (x === goal.x && y === goal.y) {
      const path = [];
      for (let c = k; c !== -1; c = prev[c]) path.push({ x: c % g.w, y: Math.floor(c / g.w) });
      return { path: path.reverse(), expanded };
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= g.w || ny >= g.h || g.wall(nx, ny)) continue;
      const nk = key(nx, ny);
      if (prev[nk] !== -2) continue;
      prev[nk] = k;
      queue.push(nk);
    }
  }
  return { path: null, expanded };
}

// 시간 분할: 쌓인 작업을 한 프레임에 perFrame개까지만 꺼낸다 (Infinity면 몰아서 전부).
export function createSlicedQueue(perFrame) {
  const jobs = [];
  return {
    push(list) { jobs.push(...list); },
    step() { return jobs.splice(0, Math.min(perFrame, jobs.length)); },
    get pending() { return jobs.length; },
  };
}

// 동적 해상도: 지난 프레임 GPU 시간을 보고 다음 프레임의 렌더 배율을 정한다.
// 픽셀 수는 배율의 제곱에 비례하므로 sqrt(목표/측정)만큼 배율을 바꾼다.
const BUDGET_MS = 1000 / 60;
export function nextScale(scale, gpuMs, { budget = BUDGET_MS, min = 0.5, max = 1 } = {}) {
  if (gpuMs <= budget && gpuMs >= budget * 0.7) return scale; // 사이에 있으면 그대로 (떨림 방지)
  const s = Math.floor(scale * Math.sqrt((budget * 0.85) / gpuMs) * 20) / 20;
  return Math.max(min, Math.min(max, s));
}

// 오버드로우: 도형마다 덮는 픽셀의 칠한 횟수를 1씩 올린다.
// 사각형 {x,y,w,h}는 투명한 모서리까지 전부 칠하고, 원 {x,y,r}은 안쪽만 칠한다.
export function overdrawMap(w, h, shapes) {
  const m = new Uint16Array(w * h);
  for (const s of shapes) {
    const round = s.r !== undefined;
    const x0 = Math.max(0, Math.floor(round ? s.x - s.r : s.x)), x1 = Math.min(w, Math.ceil(round ? s.x + s.r : s.x + s.w));
    const y0 = Math.max(0, Math.floor(round ? s.y - s.r : s.y)), y1 = Math.min(h, Math.ceil(round ? s.y + s.r : s.y + s.h));
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (round) { const dx = x + 0.5 - s.x, dy = y + 0.5 - s.y; if (dx * dx + dy * dy > s.r * s.r) continue; }
        m[y * w + x]++;
      }
    }
  }
  return m;
}

// painted: 칠한 픽셀 수 합(셰이딩 비용), covered: 한 번이라도 칠한 픽셀, avg: 칠한 곳의 평균 덧칠 횟수
export function overdrawStats(m) {
  let painted = 0, covered = 0, max = 0;
  for (const v of m) { painted += v; if (v) covered++; if (v > max) max = v; }
  return { painted, covered, avg: covered ? painted / covered : 0, max };
}

// 잡 시스템: 일꾼(코어)이 비는 대로 대기열의 다음 잡을 가져간다.
export function scheduleJobs(costs, workers) {
  const free = new Array(workers).fill(0);
  const spans = costs.map((cost, job) => {
    let w = 0;
    for (let i = 1; i < workers; i++) if (free[i] < free[w]) w = i;
    const start = free[w];
    free[w] = start + cost;
    return { job, worker: w, start, end: free[w] };
  });
  return { spans, makespan: Math.max(0, ...free) };
}

// 잡이 끝나는 순서대로 실행하되, 결과는 잡 번호 자리에 써서 순서가 꼬이지 않게 한다.
export function runInFinishOrder(spans, fn) {
  const order = [...spans].sort((a, b) => a.end - b.end || a.job - b.job);
  const results = new Array(spans.length);
  for (const s of order) results[s.job] = fn(s.job);
  return { finishOrder: order.map((s) => s.job), results };
}

// 메모리 풀: 시작할 때 size개를 한 번에 만들어 두고, 플레이 중에는 빈 칸만 돌려 쓴다.
export function createPool(size) {
  const slots = Array.from({ length: size }, () => ({ used: false }));
  const free = slots.map((_, i) => size - 1 - i);
  return {
    slots,
    allocs: size,
    acquire() { if (!free.length) return -1; const i = free.pop(); slots[i].used = true; return i; },
    release(i) { slots[i].used = false; free.push(i); },
  };
}

// 매번 새로 빌리는 방식: 다 쓴 객체는 쓰레기로 쌓이고, gcAt개가 되면 한꺼번에 치우며 멈춘다.
export function createHeap({ gcAt, baseMs, msPerObject }) {
  let next = 0;
  const h = {
    allocs: 0, live: 0, garbage: 0,
    alloc() { h.allocs++; h.live++; return next++; },
    free() { h.live--; h.garbage++; },
    collect() {
      if (h.garbage < gcAt) return 0;
      const ms = baseMs + h.garbage * msPerObject;
      h.garbage = 0;
      return ms;
    },
  };
  return h;
}

// 가변 레이트 셰이딩: 타일마다 rate×rate 픽셀 묶음을 한 번만 셰이딩한다.
export function shadingCount(rates, tile) {
  return rates.reduce((sum, r) => sum + (tile / r) ** 2, 0);
}

// 화면 가운데(타원 안)는 1×1, 가장자리는 2×2, 어두운 타일은 4×4로 칠한다.
export function vrsRates(tilesX, tilesY, isDark, { inner = 0.6 } = {}) {
  const rates = [];
  for (let ty = 0; ty < tilesY; ty++) {
    for (let tx = 0; tx < tilesX; tx++) {
      const dx = ((tx + 0.5) / tilesX) * 2 - 1, dy = ((ty + 0.5) / tilesY) * 2 - 1;
      rates.push(isDark(tx, ty) ? 4 : Math.hypot(dx, dy) < inner ? 1 : 2);
    }
  }
  return rates;
}

// 이미 그린 그림(src, RGBA)에서 묶음마다 가운데 한 점만 셰이딩한 것처럼 그 색을 묶음 전체에 채운다.
export function applyVrs(src, w, h, rates, tile) {
  const out = new Uint8ClampedArray(src.length);
  const tilesX = Math.ceil(w / tile);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const r = rates[Math.floor(y / tile) * tilesX + Math.floor(x / tile)];
      const sx = Math.min(w - 1, x - (x % r) + (r >> 1)), sy = Math.min(h - 1, y - (y % r) + (r >> 1));
      const o = (y * w + x) * 4, i = (sy * w + sx) * 4;
      out[o] = src[i]; out[o + 1] = src[i + 1]; out[o + 2] = src[i + 2]; out[o + 3] = src[i + 3];
    }
  }
  return out;
}

// 프로파일링: 구간별로 잰 시간을 큰 순서로 n개, 전체에서 차지하는 비율(%)과 함께 돌려준다.
export function topSections(sections, n) {
  const total = sections.reduce((a, s) => a + s.ms, 0);
  return [...sections].sort((a, b) => b.ms - a.ms).slice(0, n).map((s) => ({ ...s, pct: Math.round((s.ms / total) * 100) }));
}

// 비동기 컴퓨트: 그래픽 패스(util = GPU를 쓰는 비율)가 남긴 빈 자리에서 컴퓨트 작업이 같이 돈다.
// async가 아니면 컴퓨트는 그래픽이 다 끝난 뒤 같은 큐에서 차례로 돈다.
export function gpuTimeline(graphics, compute, async) {
  let t = 0;
  const gfx = graphics.map((g) => ({ ...g, start: t, end: (t += g.ms) }));
  const gEnd = t;
  if (!async) {
    const cmp = compute.map((c) => ({ ...c, start: t, end: (t += c.ms) }));
    return { graphics: gfx, compute: cmp, total: t };
  }
  // 구간마다 남는 비율(1 - util)만큼 컴퓨트가 진행된다. 그래픽이 끝난 뒤에는 GPU를 다 쓴다
  const slots = [...gfx.map((g) => ({ start: g.start, end: g.end, rate: 1 - g.util })), { start: gEnd, end: Infinity, rate: 1 }];
  let si = 0, now = 0;
  const cmp = compute.map((c) => {
    const start = now;
    let left = c.ms;
    while (left > 1e-12) {
      const sl = slots[si];
      if (sl.rate <= 0) { si++; now = slots[si].start; continue; }
      const can = (sl.end - now) * sl.rate;
      if (can >= left) { now += left / sl.rate; left = 0; } else { left -= can; si++; now = slots[si].start; }
    }
    return { ...c, start, end: now };
  });
  return { graphics: gfx, compute: cmp, total: Math.max(gEnd, now) };
}

// 데이터 지향 설계: 위치 필드 n개를 읽을 때의 바이트 주소.
// aos: 구조체(위치·속도·체력…)가 줄줄이, soa: 위치만 따로 모은 배열이 앞에 있다.
export function fieldAddresses(layout, n, { structBytes, fieldBytes }) {
  return Array.from({ length: n }, (_, i) => (layout === 'aos' ? i * structBytes : i * fieldBytes));
}

// 주소들을 읽을 때 메모리에서 가져오는 캐시 줄 번호 (처음 닿는 순서대로)
export function cacheLines(addrs, line) {
  const seen = [];
  for (const a of addrs) { const l = Math.floor(a / line); if (!seen.includes(l)) seen.push(l); }
  return seen;
}

// 열 스로틀링: 온도는 전력만큼 오르고 바깥 온도 쪽으로 식는다 (뉴턴 냉각, 분 단위).
// limit을 넘으면 클럭을 throttle 배로 낮추고, resume 아래로 식으면 되돌린다.
const THERMAL = { ambient: 25, heat: 0.18 * 3.4, cool: 0.18, limit: 42, resume: 40, throttle: 0.65, idleW: 0.5, fullW: 5.5 };
export function thermalRun({ minutes, fpsCap, dt = 0.1, ...o }) {
  const c = { ...THERMAL, ...o };
  let temp = c.ambient, clock = 1;
  const out = [];
  for (let t = 0; t <= minutes + 1e-9; t += dt) {
    const fps = Math.min(fpsCap, 60 * clock);
    const watts = c.idleW + c.fullW * (fps / 60);
    out.push({ t: +t.toFixed(2), temp, clock, fps, watts });
    temp += dt * (c.heat * watts - c.cool * (temp - c.ambient));
    if (temp > c.limit) clock = c.throttle;
    else if (temp < c.resume) clock = 1;
  }
  return out;
}
