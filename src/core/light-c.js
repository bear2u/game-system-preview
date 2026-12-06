// 빛 단위 light-c: 면광원, 라이트 클러스터링, 발광 표면, 코스틱스, 프로브, IBL, IES, 태양/하늘 노출 계산.

// 면광원(가로 선분 light {x, y, w})을 바닥 점(px, py)에서 볼 때, 가로 가림판 {x0, x1, y}에 가리지 않은 비율.
// 점에서 광원 위 점 x로 가는 직선이 가림판 높이를 지나는 x는 x에 대해 1차식이라, 가려지는 광원 구간을 바로 구한다.
export function areaVisibility(light, plank, px, py) {
  const t = (py - plank.y) / (py - light.y); // 0..1: 가림판 높이까지 간 비율
  if (t <= 0 || t >= 1) return 1;
  // px + (x - px) * t ∈ [x0, x1]  →  x ∈ [px + (x0 - px)/t, px + (x1 - px)/t]
  const b0 = px + (plank.x0 - px) / t, b1 = px + (plank.x1 - px) / t;
  const l0 = light.x - light.w / 2, l1 = light.x + light.w / 2;
  if (light.w <= 0) return light.x >= b0 && light.x <= b1 ? 0 : 1;
  const blocked = Math.max(0, Math.min(l1, b1) - Math.max(l0, b0));
  return 1 - blocked / light.w;
}

// 바닥(y = floorY)의 x0..x1 칸마다 빛이 닿는 비율과, 반그림자 폭(0과 1 사이인 칸이 가장 길게 이어진 구간 = 한쪽 가장자리).
// 한쪽 가장자리가 범위 밖으로 잘려도 다른 쪽으로 잰다.
export function floorShadow(light, plank, floorY, x0, x1) {
  const vis = [];
  let run = 0, best = 0;
  for (let x = x0; x < x1; x++) {
    const v = areaVisibility(light, plank, x + 0.5, floorY);
    vis.push(v);
    run = v > 1e-6 && v < 1 - 1e-6 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { vis, penumbra: best };
}

// 라이트 클러스터링(2D 타일): 화면 w×h를 tile 크기로 나누고, 반경 r 원이 타일 사각형에 닿는 빛 번호만 타일 목록에 넣는다.
// 닿는지는 원 중심에서 사각형의 가장 가까운 점(clamp)까지 거리로 본다.
export function tileLights(lights, w, h, tile) {
  const cols = Math.ceil(w / tile), rows = Math.ceil(h / tile);
  const lists = [];
  for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) {
    const x0 = tx * tile, y0 = ty * tile, x1 = Math.min(w, x0 + tile), y1 = Math.min(h, y0 + tile);
    const list = [];
    lights.forEach((l, i) => {
      const cx = Math.max(x0, Math.min(x1, l.x)), cy = Math.max(y0, Math.min(y1, l.y));
      if ((cx - l.x) ** 2 + (cy - l.y) ** 2 <= l.r * l.r) list.push(i);
    });
    lists.push(list);
  }
  return { cols, rows, tile, lists };
}

// 픽셀마다 빛을 더한다. tiles가 없으면 모든 빛을, 있으면 그 픽셀 타일 목록의 빛만 계산한다.
// evals는 루프에서 실제로 계산한 (픽셀, 빛) 쌍의 수다. 빛 감쇠: (1 - d²/r²)², 반경 밖은 0.
export function shadeLights(lights, w, h, tiles) {
  const img = new Float32Array(w * h * 3);
  const all = lights.map((_, i) => i);
  let evals = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const list = tiles ? tiles.lists[Math.floor(y / tiles.tile) * tiles.cols + Math.floor(x / tiles.tile)] : all;
    const px = x + 0.5, py = y + 0.5, o = (y * w + x) * 3;
    for (const i of list) {
      evals++;
      const l = lights[i];
      const q = 1 - ((px - l.x) ** 2 + (py - l.y) ** 2) / (l.r * l.r);
      if (q <= 0) continue;
      const a = q * q;
      img[o] += l.c[0] * a; img[o + 1] += l.c[1] * a; img[o + 2] += l.c[2] * a;
    }
  }
  return { img, evals };
}

// 2D 굴절(스넬). d: 들어오는 방향(단위), n: 들어오는 쪽을 향한 법선(단위), eta = n1/n2. 전반사면 null.
export function refract2(d, n, eta) {
  const cosi = -(d[0] * n[0] + d[1] * n[1]);
  const k = 1 - eta * eta * (1 - cosi * cosi);
  if (k < 0) return null;
  const a = eta * cosi - Math.sqrt(k);
  return [eta * d[0] + a * n[0], eta * d[1] + a * n[1]];
}

// 코스틱스(2D 단면): 위에서 곧게 내려오는 광선을 x0..x1에 등간격으로 쏘고, 수면 surface(x) -> {y, slope}에서 굴절시켜
// 깊이 floorDepth의 바닥에 닿은 x를 bins칸 히스토그램으로 센다. 수영장 양끝은 이어 붙여 광선 수를 보존한다.
export function causticFloor(surface, { x0, x1, rays, bins, floorDepth, eta = 1 / 1.33 }) {
  const counts = new Array(bins).fill(0);
  const hits = [];
  const span = x1 - x0;
  for (let i = 0; i < rays; i++) {
    const x = x0 + ((i + 0.5) * span) / rays;
    const { y, slope } = surface(x);
    const len = Math.hypot(slope, 1);
    const t = refract2([0, 1], [slope / len, -1 / len], eta);
    const fx = x + (t[0] / t[1]) * (floorDepth - y);
    const wrapped = x0 + ((((fx - x0) % span) + span) % span);
    counts[Math.min(bins - 1, Math.floor(((wrapped - x0) / span) * bins))]++;
    hits.push({ x, y, fx });
  }
  const mean = rays / bins;
  return { bins: counts, peak: Math.max(...counts) / mean, hits };
}

// 발광 표면: emitters 칸({x, y, c:[r,g,b], e?})이 내는 빛을 격자(w×h, solid: 막힌 칸 1)의 모든 칸에 더한다.
// 세기 = c × e ÷ (1 + d²/range²). 두 칸 사이에 막힌 칸이 있으면 닿지 않는다(받는 칸 자신은 벽이어도 빛을 받음).
export function emissiveLight(solid, w, h, emitters, { range = 6 } = {}) {
  const E = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 3;
    for (const m of emitters) {
      const d2 = (x - m.x) ** 2 + (y - m.y) ** 2;
      if (d2 === 0 || !clearPath(solid, w, m.x, m.y, x, y)) continue;
      const a = (m.e ?? 1) / (1 + d2 / (range * range));
      E[o] += m.c[0] * a; E[o + 1] += m.c[1] * a; E[o + 2] += m.c[2] * a;
    }
  }
  return E;
}

// 칸 중심끼리 잇는 선이 (양 끝 칸을 빼고) 막힌 칸을 지나지 않는가
function clearPath(solid, w, x0, y0, x1, y1) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2);
  for (let i = 1; i < n; i++) {
    const cx = Math.round(x0 + ((x1 - x0) * i) / n), cy = Math.round(y0 + ((y1 - y0) * i) / n);
    if ((cx === x1 && cy === y1) || (cx === x0 && cy === y0)) continue;
    if (solid[cy * w + cx]) return false;
  }
  return true;
}

// 라이트 프로브(1D): x 순서로 놓인 프로브 {x, c} 중 양옆 두 개를 거리로 섞는다. 가중치 합은 1.
export function probeBlend(probes, x) {
  if (x <= probes[0].x) return { c: [...probes[0].c], weights: [{ i: 0, w: 1 }] };
  const last = probes.length - 1;
  if (x >= probes[last].x) return { c: [...probes[last].c], weights: [{ i: last, w: 1 }] };
  let i = 0;
  while (probes[i + 1].x < x) i++;
  const t = (x - probes[i].x) / (probes[i + 1].x - probes[i].x);
  const c = probes[i].c.map((v, k) => v * (1 - t) + probes[i + 1].c[k] * t);
  return { c, weights: [{ i, w: 1 - t }, { i: i + 1, w: t }] };
}

// 이미지 기반 조명(2D): env는 둘레 N방향(각도 (k+0.5)/N·2π, 화면 좌표)의 색. 법선 n 쪽 반원을 cos 가중 평균한다.
export function iblDiffuse(env, n) {
  const out = [0, 0, 0];
  let wsum = 0;
  env.forEach((c, k) => {
    const a = ((k + 0.5) / env.length) * Math.PI * 2;
    const w = Math.max(0, n[0] * Math.cos(a) + n[1] * Math.sin(a));
    wsum += w;
    for (let j = 0; j < 3; j++) out[j] += c[j] * w;
  });
  return out.map((v) => v / wsum);
}

// 광도 기반 광원(IES 배광표 예시): profile = [[각도°, cd], ...] 오름차순. 축 대칭이라 |각도|로 찾고 사이는 직선 보간.
export function iesCandela(profile, deg) {
  const a = Math.abs(deg);
  if (a >= profile[profile.length - 1][0]) return profile[profile.length - 1][1];
  let i = 0;
  while (profile[i + 1][0] < a) i++;
  const [a0, c0] = profile[i], [a1, c1] = profile[i + 1];
  return c0 + ((c1 - c0) * (a - a0)) / (a1 - a0);
}

// 아래(+y)를 향한 등 {x, y, depth}이 벽 평면(등에서 depth 떨어짐) 위 점 (px, py)에 주는 조도.
// E = I(축과의 각) × cos(벽에 들어오는 각) ÷ 거리²
export function iesIlluminance(profile, lamp, px, py) {
  const dx = px - lamp.x, dy = py - lamp.y, dz = lamp.depth;
  const d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2);
  const deg = (Math.acos(dy / d) * 180) / Math.PI;
  return (iesCandela(profile, deg) * (dz / d)) / d2;
}

// 물리 기반 태양과 하늘 강도: 입사광 노출계(ISO 100, 상수 2.5)로 조도(lx)에 맞는 EV를 고르고,
// 그 EV로 찍은 화면 값(선형, 1 넘으면 하얗게 날아감)을 낸다. 노출계로 잰 조도는 중간 회색 0.18이 된다.
export const meterEV = (lux) => Math.log2(lux / 2.5);
export const exposeLux = (lux, ev) => (0.18 * lux) / (2.5 * 2 ** ev);
