// perf-a 단위(성능 1/3): 결정론적 프레임 비용 모델과 통계. 실제 시간을 재지 않는다.
export const VSYNC = 1000 / 60;
const EPS = 1e-6;

// 비용 ms짜리 프레임이 화면에 몇 번의 새로고침(60Hz) 동안 머무는가 (수직 동기 켬)
export function refreshesFor(ms) {
  return Math.max(1, Math.ceil(ms / VSYNC - EPS));
}

// 수직 동기 켬, 버퍼 둘: 앞 프레임이 화면에 나온 새로고침에서 다음 프레임 계산을 시작한다.
// start/shown은 새로고침 번호, cost는 그 프레임의 작업 시간(ms), t는 그 프레임이 시뮬레이션한 시각(ms).
function vsyncFrame(at, cost) {
  const refreshes = refreshesFor(cost);
  return { start: at, shown: at + refreshes, refreshes, cost, t: at * VSYNC };
}

export function vsyncTimeline(costs) {
  let at = 0;
  return costs.map((cost) => {
    const f = vsyncFrame(at, cost);
    at = f.shown;
    return f;
  });
}

// 비용이 "계산을 시작한 새로고침"에 따라 정해질 때: costAt(start) → ms. frames번째 새로고침 전까지 시작한 프레임만.
export function vsyncRun(frames, costAt) {
  const out = [];
  for (let at = 0; at < frames; at = out[out.length - 1].shown) out.push(vsyncFrame(at, costAt(at)));
  return out;
}

// 같은 그림을 minRefreshes번 이상 보여 준 프레임 (히치)
export function findHitches(timeline, minRefreshes = 3) {
  return timeline.filter((f) => f.refreshes >= minRefreshes);
}

// 새로고침 r에 화면에 떠 있는 프레임 번호 (아직 하나도 안 나왔으면 -1)
export function shownIndex(timeline, r) {
  let idx = -1;
  for (let i = 0; i < timeline.length && timeline[i].shown <= r; i++) idx = i;
  return idx;
}

// 항목별 비용을 더해 60fps 예산(16.7ms)과 비교한다.
export function budgetReport(parts, budget = VSYNC) {
  const total = parts.reduce((a, p) => a + p.ms, 0);
  return { total, over: total - budget, fits: total <= budget + EPS, refreshes: refreshesFor(total) };
}

// 페이싱 없음: 같은 비용의 프레임을 쉬지 않고 이어서 계산하고, 끝나는 대로 다음 새로고침에 내보낸다.
export const asapTimeline = (cost, n) => freeTimeline(Array(n).fill(cost));

// 새 그림이 나온 간격(ms)
export function displayIntervals(timeline) {
  return timeline.slice(1).map((f, i) => (f.shown - timeline[i].shown) * VSYNC);
}

export const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;

// 백분위(최근접 순위): 작은 값부터 줄 세워 p% 위치의 값. p99 = 99%의 프레임이 이 시간 안에 끝난다.
export function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)];
}

// 하위 1% fps: 가장 느린 1%(최소 1개) 프레임 시간의 평균을 fps로 바꾼 값
export function lowOnePercentFps(ms) {
  const slow = [...ms].sort((a, b) => b - a).slice(0, Math.max(1, Math.floor(ms.length / 100)));
  return 1000 / mean(slow);
}

// 수직 동기 끔: 프레임을 쉬지 않고 이어서 계산하고, 새로고침마다 그때까지 끝난 가장 새 그림을 보여 준다.
export function freeTimeline(costs) {
  let t = 0;
  return costs.map((cost) => {
    const f = { t, start: t / VSYNC, cost, shown: Math.ceil((t + cost) / VSYNC - EPS) };
    t += cost;
    return f;
  });
}

// CPU가 그리기를 부탁하는 데 쓰는 시간(ms): 기본 + 드로우 콜마다 + 상태 변경마다 + 개체마다
export function submitMs({ calls = 0, changes = 0, objects = 0 }, { base = 0, perCall = 0, perChange = 0, perObject = 0 }) {
  return base + calls * perCall + changes * perChange + objects * perObject;
}

// 같은 재질끼리 묶으면 재질 하나에 드로우 콜 하나
export const materialBatches = (materials) => new Set(materials).size;

// 그리는 순서대로 재질이 앞 물체와 다를 때마다 설정을 바꾼다 (첫 물체도 한 번)
export function countStateChanges(materials) {
  return materials.reduce((n, m, i) => n + (i === 0 || m !== materials[i - 1] ? 1 : 0), 0);
}

// 같은 재질끼리 이어지도록 정렬 (같은 재질 안에서는 원래 순서 유지)
export function sortByMaterial(objects, key) {
  return [...objects].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
}

// 인스턴싱: 메시가 같은 물체를 드로우 콜 하나로 묶고, 물체마다 다른 값(위치·크기·색)은 인스턴스 표로 넘긴다.
export function instancedDraws(objects, key) {
  const byMesh = new Map();
  for (const o of objects) {
    if (!byMesh.has(key(o))) byMesh.set(key(o), []);
    byMesh.get(key(o)).push(o);
  }
  return [...byMesh].map(([mesh, instances]) => ({ mesh, instances }));
}

// GPU 시간(ms) = 정점 처리 + 픽셀 칠하기(화면 픽셀 수 = 해상도 배율²에 비례) + 텍스처 읽기(텍스처 크기에 비례)
export function gpuMs({ vertex = 0, fill = 0, tex = 0 }, { scale = 1, texScale = 1 } = {}) {
  return vertex + fill * scale * scale + tex * texScale;
}

// CPU와 GPU가 앞뒤 프레임을 겹쳐 일하면 프레임 시간은 더 느린 쪽이 정한다
export const frameMs = (cpu, gpu) => Math.max(cpu, gpu);

// CPU가 그릴 것을 정함: 물체를 하나씩 검사하고, 보이는 물체마다 드로우 콜을 낸다
export function cpuDriven({ n, visible }, { perCheck, perCall }) {
  return { cpu: n * perCheck + visible * perCall, calls: visible };
}

// GPU가 그릴 것을 정함: lanes개씩 동시에 검사하고(웨이브), CPU는 부탁 한 번만 낸다
export function gpuDriven({ n }, { lanes, perWave, submit }) {
  const waves = Math.ceil(n / lanes);
  return { cpu: submit, gpu: waves * perWave, waves, calls: 1 };
}

// 간접 드로우 한 프레임의 CPU·GPU 줄(ms).
// 끔: GPU가 보이는 물체를 고른 뒤 개수를 CPU로 돌려보내고, CPU가 그 개수로 그리기를 부탁한다 (서로 기다림).
// 켬: GPU가 고른 결과(개수)를 메모(간접 인자 버퍼)에 적고, 그리기 명령이 그 메모를 바로 읽는다.
export function indirectFrame({ submit: s, cull: c, readback: rb, draw: d }, indirect) {
  const segs = indirect
    ? [
      { lane: 'cpu', kind: 'submit', from: 0, to: s },
      { lane: 'gpu', kind: 'cull', from: s, to: s + c },
      { lane: 'gpu', kind: 'draw', from: s + c, to: s + c + d },
    ]
    : [
      { lane: 'cpu', kind: 'submit', from: 0, to: s },
      { lane: 'gpu', kind: 'cull', from: s, to: s + c },
      { lane: 'cpu', kind: 'wait', from: s, to: s + c + rb },
      { lane: 'gpu', kind: 'wait', from: s + c, to: 2 * s + c + rb },
      { lane: 'cpu', kind: 'submit', from: s + c + rb, to: 2 * s + c + rb },
      { lane: 'gpu', kind: 'draw', from: 2 * s + c + rb, to: 2 * s + c + rb + d },
    ];
  const waitOf = (lane) => segs.filter((g) => g.lane === lane && g.kind === 'wait').reduce((a, g) => a + g.to - g.from, 0);
  return { segs, total: Math.max(...segs.map((g) => g.to)), cpuWait: waitOf('cpu'), gpuIdle: waitOf('gpu') };
}
