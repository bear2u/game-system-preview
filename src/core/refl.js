// 반사 단위: 2D 옆모습 장면에서 바닥(수면) 반사를 계산하는 순수 로직.

// 수면 y=waterY 기준으로 뒤집은 픽셀 줄 (줄 y는 y..y+1을 덮으므로 waterY 바로 아래 줄은 바로 위 줄과 짝).
export const mirrorRow = (y, waterY) => 2 * waterY - 1 - y;

// 스크린 스페이스 반사: 반사 픽셀 줄 y가 읽을 화면 줄. 화면 위 끝(top)보다 위면 정보가 없어 null.
export function ssrSample(y, { waterY, top = 0 }) {
  const sy = mirrorRow(y, waterY);
  return sy >= top ? sy : null;
}

// 반사 영역(waterY..height-1)에서 SSR이 실패하는 줄의 비율.
export function ssrFailFraction({ waterY, top = 0, height }) {
  let total = 0, failed = 0;
  for (let y = waterY; y < height; y++) {
    total++;
    if (ssrSample(y, { waterY, top }) === null) failed++;
  }
  return { total, failed, fraction: total ? failed / total : 0 };
}

// 물체(세로 범위 y..y+h) 반사 중 SSR이 보여 줄 수 있는 몫. 화면 위 끝보다 위에 있는 부분은 잘린다.
export function ssrCoverage({ y, h }, { waterY, top = 0 }) {
  const y1 = Math.min(waterY, y + h);
  const full = Math.max(0, y1 - y);
  const visible = Math.max(0, y1 - Math.max(top, y));
  return { visible, cut: full - visible, fraction: full ? visible / full : 0 };
}

// 광택 반사: 표면이 거칠수록, 비친 점이 수면에서 멀수록 반사가 넓게 번진다 (흐림 반경 px).
export function glossyRadius(roughness, depth, { k = 0.15, max = 10 } = {}) {
  return Math.min(max, roughness * depth * k);
}

// 방(상자) 안의 점 p에서 방향 d로 쏜 광선이 벽에 닿는 점.
export function rayBoxExit(p, d, box) {
  const tx = d.x > 0 ? (box.x1 - p.x) / d.x : d.x < 0 ? (box.x0 - p.x) / d.x : Infinity;
  const ty = d.y > 0 ? (box.y1 - p.y) / d.y : d.y < 0 ? (box.y0 - p.y) / d.y : Infinity;
  const t = Math.max(0, Math.min(tx, ty));
  return { x: p.x + d.x * t, y: p.y + d.y * t, t };
}

// 반사 프로브 조회: 프로브는 자기 자리에서 본 방 사진이라 방향만으로 찾으면 다른 벽 점이 나온다.
// 박스 투영은 반사 광선이 방 상자에 닿는 점을 먼저 구하고, 프로브에서 그 점을 향하는 방향으로 찾는다.
export function probeLookup(p, d, box, probe, { boxProjection }) {
  if (!boxProjection) return rayBoxExit(probe, d, box);
  const hit = rayBoxExit(p, d, box);
  return rayBoxExit(probe, { x: hit.x - probe.x, y: hit.y - probe.y }, box);
}

// 광선 o + t·d 가 사각형에 들어가는 t (못 맞히면 Infinity).
function rayRect(o, d, r) {
  let t0 = 0, t1 = Infinity;
  for (const [p, v, lo, hi] of [[o.x, d.x, r.x, r.x + r.w], [o.y, d.y, r.y, r.y + r.h]]) {
    if (v === 0) { if (p < lo || p > hi) return Infinity; continue; }
    let a = (lo - p) / v, b = (hi - p) / v;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
  }
  return t0 <= t1 ? t0 : Infinity;
}

const clipRect = (r, b) => {
  const x0 = Math.max(r.x, b.x0), y0 = Math.max(r.y, b.y0), x1 = Math.min(r.x + r.w, b.x1), y1 = Math.min(r.y + r.h, b.y1);
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
};

// 반사 광선 추적. screen을 주면 스크린 스페이스처럼 화면 안에 보이는 부분만 알고, 화면을 벗어나면 실패한다.
// 레이 트레이싱(screen 없음)은 세계 전체의 물체를 맞힌다. 아무것도 안 맞으면 하늘(hit null).
export function traceReflection(o, d, rects, { screen = null } = {}) {
  let best = Infinity, hit = null;
  for (const r of rects) {
    const shape = screen ? clipRect(r, screen) : r;
    if (!shape) continue;
    const t = rayRect(o, d, shape);
    if (t < best) { best = t; hit = r; }
  }
  if (screen) {
    const exit = rayBoxExit(o, d, screen).t;
    if (best > exit) return { hit: null, offscreen: true, t: exit, point: { x: o.x + d.x * exit, y: o.y + d.y * exit } };
  }
  if (!hit) return { hit: null, offscreen: false, t: Infinity, point: null };
  return { hit, offscreen: false, t: best, point: { x: o.x + d.x * best, y: o.y + d.y * best } };
}

// 하이브리드 반사: 반사 픽셀 줄 y를 어디서 채울지 고른다.
// 화면에 있으면 SSR, 없으면 물체가 rtMax 안에 있을 때만 레이 트레이싱, 나머지는 미리 찍어 둔 프로브.
export function hybridSource(y, hitsGeometry, { waterY, top = 0, rtMax }) {
  if (ssrSample(y, { waterY, top }) !== null) return 'ssr';
  const rayLength = y - waterY + 0.5;
  return hitsGeometry && rayLength <= rtMax ? 'rt' : 'probe';
}

// 출처별 픽셀 비율. failed = SSR이 실패해 다른 방법으로 채운 몫.
export function hybridShares(sources) {
  const n = sources.length || 1;
  const count = (k) => sources.filter((s) => s === k).length / n;
  return { ssr: count('ssr'), rt: count('rt'), probe: count('probe'), failed: 1 - count('ssr') };
}
