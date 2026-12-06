// 그림자 및 어둠 단위의 2D 계산. 3D 렌더링 원리를 2D 평면으로 옮긴 순수 함수들.
// 브라우저에서도 불러오므로 node: 모듈을 쓰지 않는다.

// 광선 o + t*d 가 선분 ab 와 만나는 t (t >= 0). 안 만나면 Infinity.
export function raySegment(o, d, a, b) {
  const ex = b.x - a.x, ey = b.y - a.y;
  const den = d.x * ey - d.y * ex;
  if (Math.abs(den) < 1e-12) return Infinity;
  const wx = a.x - o.x, wy = a.y - o.y;
  const t = (wx * ey - wy * ex) / den;
  const s = (wx * d.y - wy * d.x) / den;
  return t >= 0 && s >= 0 && s <= 1 ? t : Infinity;
}

// 사각형 {x,y,w,h} 의 네 변
export function rectSegs({ x, y, w, h }) {
  const p = [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
  return p.map((a, i) => [a, p[(i + 1) % 4]]);
}

// 여러 선분 중 가장 가까운 충돌 거리. maxT 보다 멀면 Infinity.
export function castRay(o, d, segs, maxT = Infinity) {
  let best = Infinity;
  for (const [a, b] of segs) {
    const t = raySegment(o, d, a, b);
    if (t < best) best = t;
  }
  return best <= maxT ? best : Infinity;
}

// 방향광 섀도 맵: 빛 쪽에서 내려다본 1D 깊이 줄.
// angle 은 수직 아래에서 기운 각(라디안, +면 빛이 오른쪽으로 진행).
// u = 빛과 수직인 축 위치, d = 빛 진행 방향 깊이.
export function createShadowMap({ angle, u0, u1, res, segs, back = 1000 }) {
  const L = { x: Math.sin(angle), y: Math.cos(angle) };
  const P = { x: Math.cos(angle), y: -Math.sin(angle) };
  const w = (u1 - u0) / res;
  const depth = [];
  for (let i = 0; i < res; i++) {
    const uc = u0 + (i + 0.5) * w;
    const o = { x: uc * P.x - back * L.x, y: uc * P.y - back * L.y };
    depth.push(castRay(o, L, segs) - back);
  }
  const toLight = (x, y) => ({ u: x * P.x + y * P.y, d: x * L.x + y * L.y });
  const texelAt = (x, y) => Math.floor((toLight(x, y).u - u0) / w);
  return { angle, u0, u1, res, w, depth, L, P, toLight, texelAt };
}

// 깊이 비교 한 번: 점의 깊이가 지도에 적힌 깊이(+바이어스)보다 깊으면 그림자.
export function shadowLit(map, x, y, bias = 0, texelOffset = 0) {
  const i = map.texelAt(x, y) + texelOffset;
  if (i < 0 || i >= map.res) return true;
  return map.toLight(x, y).d <= map.depth[i] + bias;
}

// PCF: 주변 칸(±radius) 깊이와 각각 비교해 빛 받은 비율(0~1)을 평균낸다.
export function pcfLit(map, x, y, bias, radius) {
  let lit = 0;
  for (let k = -radius; k <= radius; k++) lit += shadowLit(map, x, y, bias, k) ? 1 : 0;
  return lit / (2 * radius + 1);
}

// PCSS: 막는 물체까지의 평균 깊이를 찾고, 받는 면이 멀수록 PCF 반경을 넓힌다.
// lightSize 는 광원의 겉보기 크기(거리 1당 번지는 폭).
export function penumbraWidth(dReceiver, dBlocker, lightSize) {
  return Math.max(0, lightSize * (dReceiver - dBlocker));
}

export function pcssLit(map, x, y, { bias, lightSize, search, maxRadius = 8 }) {
  const i = map.texelAt(x, y);
  const d = map.toLight(x, y).d;
  let sum = 0, n = 0;
  for (let k = -search; k <= search; k++) {
    const j = i + k;
    if (j < 0 || j >= map.res) continue;
    if (map.depth[j] < d - bias) { sum += map.depth[j]; n++; }
  }
  if (!n) return 1;
  const radius = Math.min(maxRadius, Math.round(penumbraWidth(d, sum / n, lightSize) / map.w));
  return pcfLit(map, x, y, bias, radius);
}

// 레이 트레이싱 그림자: 이 점에서 빛 쪽으로 광선 하나를 쏴서 막히면 그림자.
// angle 은 방향광 각도(섀도 맵과 같은 정의). eps 만큼 띄워서 자기 표면에 맞지 않게 한다.
export function rayLit(x, y, angle, segs, eps = 0.5) {
  const d = { x: -Math.sin(angle), y: -Math.cos(angle) };
  return castRay({ x: x + d.x * eps, y: y + d.y * eps }, d, segs) === Infinity;
}

// 반구(2D에서는 반원) 방향으로 고르게 퍼진 샘플 방향들. n 은 표면 법선(단위 벡터).
export function hemisphereDirs(n, samples) {
  const base = Math.atan2(n.y, n.x);
  const out = [];
  for (let i = 0; i < samples; i++) {
    const a = base - Math.PI / 2 + ((i + 0.5) * Math.PI) / samples;
    out.push({ x: Math.cos(a), y: Math.sin(a) });
  }
  return out;
}

// 앰비언트 오클루전: radius 안에서 막힌 샘플 비율 (0 = 탁 트임, 1 = 완전히 막힘).
export function occlusion(x, y, n, segs, { samples = 8, radius = 30 } = {}) {
  let hit = 0;
  for (const d of hemisphereDirs(n, samples)) if (castRay({ x, y }, d, segs, radius) !== Infinity) hit++;
  return hit / samples;
}

// 벤트 노멀: 막히지 않은 샘플 방향들의 평균 (모두 막히면 원래 법선).
export function bentNormal(x, y, n, segs, { samples = 8, radius = 30 } = {}) {
  let sx = 0, sy = 0;
  for (const d of hemisphereDirs(n, samples)) {
    if (castRay({ x, y }, d, segs, radius) === Infinity) { sx += d.x; sy += d.y; }
  }
  const len = Math.hypot(sx, sy);
  return len < 1e-9 ? { x: n.x, y: n.y } : { x: sx / len, y: sy / len };
}

// 스펙큘러 오클루전: 반사 방향 R 주변 좁은 부채꼴로 광선을 쏴서 열린 비율 (0~1).
export function specularVisibility(x, y, R, segs, { radius = 40, spread = 0.3, samples = 5 } = {}) {
  const base = Math.atan2(R.y, R.x);
  let open = 0;
  for (let i = 0; i < samples; i++) {
    const a = base + (samples === 1 ? 0 : (i / (samples - 1) - 0.5) * 2 * spread);
    if (castRay({ x, y }, { x: Math.cos(a), y: Math.sin(a) }, segs, radius) === Infinity) open++;
  }
  return open / samples;
}

// 접점 그림자 세기: 닿아 있으면 1, 틈(gap)이 maxGap 이상 벌어지면 0.
export function contactShadow(gap, maxGap) {
  return Math.max(0, Math.min(1, 1 - gap / maxGap));
}

// 캡슐 그림자: 캐릭터를 세로 알약(아래·위 원 + 반지름)으로 보고 점광원에서 바닥에 투영한 범위.
// 반환: 바닥 위 x0~x1 구간, 진하기 alpha(바닥에서 뜰수록 옅어짐).
export function capsuleShadow({ x, bottom, top, radius, groundY, light, fade = 50, maxAlpha = 0.6 }) {
  const proj = (py) => {
    const k = (groundY - light.y) / Math.max(1, py - light.y);
    return { x: light.x + (x - light.x) * k, r: radius * k };
  };
  const a = proj(bottom - radius), b = proj(top + radius);
  const x0 = Math.min(a.x - a.r, b.x - b.r), x1 = Math.max(a.x + a.r, b.x + b.r);
  const alpha = maxAlpha * Math.max(0, Math.min(1, 1 - (groundY - bottom) / fade));
  return { x0, x1, cx: (x0 + x1) / 2, alpha, feet: a.x };
}
