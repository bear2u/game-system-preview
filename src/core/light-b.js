// 빛 단위(light-b)의 2D 계산. 3D 렌더링 기법(몬테카를로 추정, 프로브, 서펠, 복셀, 화면 공간 GI, ReSTIR)을
// 2D 방 단면으로 옮긴 순수 함수들. 브라우저에서도 불러오므로 node: 모듈을 쓰지 않는다.

// ============================================================
// (A) 선분 방: 천장에 작은 전등이 달린 방. 몬테카를로 추정(중요도 샘플링·다음 이벤트 추정·러시안 룰렛)용.
// 좌표: x 0~100, y 0~56 (y는 아래로). 2D에서 밝기(조도) E = ½∫ L(θ) cosθ dθ (사방이 고르게 L이면 E = L).
// ============================================================

// 벽 선분 {x0,y0,x1,y1, albedo, emit}. emit이 있으면 전등(아래쪽 면만 빛을 낸다).
export function lampRoom() {
  const W = 100, H = 56;
  const wall = 0.7;
  const segs = [
    { x0: 0, y0: H, x1: W, y1: H, albedo: wall },        // 바닥
    { x0: 0, y0: 0, x1: W, y1: 0, albedo: wall },        // 천장
    { x0: 0, y0: 0, x1: 0, y1: H, albedo: wall },        // 왼쪽 벽
    { x0: W, y0: 0, x1: W, y1: H, albedo: wall },        // 오른쪽 벽
    { x0: 56, y0: 18, x1: 56, y1: H, albedo: wall },     // 바닥에서 솟은 칸막이 (위는 트여 있다)
  ];
  const lamp = { x0: 16, x1: 26, y: 4, Le: 10 };
  segs.push({ x0: lamp.x0, y0: lamp.y, x1: lamp.x1, y1: lamp.y, albedo: 0, emit: lamp.Le, lamp: true });
  return { W, H, segs, lamp };
}

// 광선 o + t·d 와 선분의 교차 t (없으면 Infinity)
function raySeg(ox, oy, dx, dy, s) {
  const ex = s.x1 - s.x0, ey = s.y1 - s.y0;
  const den = dx * ey - dy * ex;
  if (Math.abs(den) < 1e-12) return Infinity;
  const wx = s.x0 - ox, wy = s.y0 - oy;
  const t = (wx * ey - wy * ex) / den;
  const u = (wx * dy - wy * dx) / den;
  return t > 1e-6 && u >= 0 && u <= 1 ? t : Infinity;
}

// 가장 가까운 맞은 선분: {t, seg, x, y, nx, ny} (법선은 광선이 온 쪽을 향함). 없으면 null.
export function traceRay(scene, ox, oy, dx, dy) {
  let best = Infinity, hit = null;
  for (const s of scene.segs) {
    const t = raySeg(ox, oy, dx, dy, s);
    if (t < best) { best = t; hit = s; }
  }
  if (!hit) return null;
  const ex = hit.x1 - hit.x0, ey = hit.y1 - hit.y0, l = Math.hypot(ex, ey);
  let nx = -ey / l, ny = ex / l;
  if (nx * dx + ny * dy > 0) { nx = -nx; ny = -ny; }
  return { t: best, seg: hit, x: ox + dx * best, y: oy + dy * best, nx, ny };
}

// 광선이 받아 오는 빛: 전등 아래쪽 면에 맞으면 Le, 아니면 0 (직접광만)
export function emitted(hit, dy) {
  return hit && hit.seg.emit && dy < 0 ? hit.seg.emit : 0;
}

const rot = (n, a) => ({ x: n.x * Math.cos(a) - n.y * Math.sin(a), y: n.x * Math.sin(a) + n.y * Math.cos(a) });
// 법선 n에서 방향 d까지의 부호 있는 각도
const angleFrom = (n, dx, dy) => Math.atan2(n.x * dy - n.y * dx, n.x * dx + n.y * dy);

// 기준값: 반원을 등간격 각도 K개로 나눠 적분 (결정론)
export function irradianceReference(scene, p, n, K = 8192) {
  let sum = 0;
  for (let k = 0; k < K; k++) {
    const a = -Math.PI / 2 + ((k + 0.5) / K) * Math.PI;
    const d = rot(n, a);
    sum += emitted(traceRay(scene, p.x, p.y, d.x, d.y), d.y) * Math.cos(a);
  }
  return 0.5 * sum * (Math.PI / K);
}

// 고른 샘플링: 반원 각도를 균일하게(pdf 1/π). 한 광선의 몫 = ½·L·cosθ / pdf
export function estimateUniform(scene, p, n, N, rand, out) {
  let sum = 0;
  for (let k = 0; k < N; k++) {
    const a = (rand() - 0.5) * Math.PI;
    const d = rot(n, a);
    const L = emitted(traceRay(scene, p.x, p.y, d.x, d.y), d.y);
    if (out) out.push({ dx: d.x, dy: d.y, L });
    sum += 0.5 * L * Math.cos(a) * Math.PI;
  }
  return sum / N;
}

// 점 p에서 전등이 차지하는 각도 구간 [a0, a1] (법선 기준, 반원 안으로 자름)
export function lampInterval(scene, p, n) {
  const { lamp } = scene;
  const a = angleFrom(n, lamp.x0 - p.x, lamp.y - p.y);
  const b = angleFrom(n, lamp.x1 - p.x, lamp.y - p.y);
  const lo = Math.max(-Math.PI / 2, Math.min(a, b)), hi = Math.min(Math.PI / 2, Math.max(a, b));
  return hi > lo ? [lo, hi] : null;
}

// 중요도 샘플링: 광선의 (1-mix)는 전등 쪽 각도 구간에, mix는 반원 전체에 고르게.
// pdf(θ) = (1-mix)/구간폭 (구간 안) + mix/π. 반원 전체에 pdf가 0이 아닌 곳이 남아 편향이 없다.
export function estimateImportance(scene, p, n, N, rand, out, mix = 0.1) {
  const iv = lampInterval(scene, p, n);
  if (!iv) return estimateUniform(scene, p, n, N, rand, out);
  const w = iv[1] - iv[0];
  let sum = 0;
  for (let k = 0; k < N; k++) {
    const a = rand() < mix ? (rand() - 0.5) * Math.PI : iv[0] + rand() * w;
    const pdf = mix / Math.PI + (a >= iv[0] && a <= iv[1] ? (1 - mix) / w : 0);
    const d = rot(n, a);
    const L = emitted(traceRay(scene, p.x, p.y, d.x, d.y), d.y);
    if (out) out.push({ dx: d.x, dy: d.y, L });
    sum += (0.5 * L * Math.cos(a)) / pdf;
  }
  return sum / N;
}

// 다음 이벤트 추정의 한 걸음: 전등 위 한 점을 골라 그림자 광선 하나로 직접광을 잰다.
// 2D 변환: dθ = cosθ_전등 · d(길이) / r. 전등 점을 길이에 고르게 뽑으면(pdf 1/len)
// E = ½ · Le · cosθ_점 · cosθ_전등 / r · len. 가려졌으면 0. 반환 {E, qx, qy, blocked}
export function directLightNee(scene, p, n, rand) {
  const { lamp } = scene;
  const len = lamp.x1 - lamp.x0;
  const qx = lamp.x0 + rand() * len, qy = lamp.y;
  const dx = qx - p.x, dy = qy - p.y, r = Math.hypot(dx, dy);
  const ux = dx / r, uy = dy / r;
  const cp = n.x * ux + n.y * uy, cl = -uy; // 전등은 아래(+y)를 향한다
  if (cp <= 0 || cl <= 0) return { E: 0, qx, qy, blocked: true };
  const hit = traceRay(scene, p.x, p.y, ux, uy);
  const blocked = !hit || !hit.seg.lamp || hit.t < r - 1e-4;
  return { E: blocked ? 0 : 0.5 * lamp.Le * cp * cl / r * len, qx, qy, blocked };
}

// 법선 n 쪽 반원에서 cos 가중으로 방향 하나 (pdf = cosθ/2 → 광선 하나의 몫이 L 그대로가 된다)
export function cosineDir(n, rand) {
  return rot(n, Math.asin(2 * rand() - 1));
}

// 경로 하나로 점 p의 밝기(E)를 추정한다. 벽에 튕길 때마다 남은 빛(beta)에 반사율을 곱한다.
// nee=false: 튕기던 광선이 우연히 전등에 닿을 때만 빛을 더한다.
// nee=true : 머무는 점마다 전등 쪽 그림자 광선으로 직접광을 더하고, 튕긴 광선이 전등에 닿으면 (이미 셌으니) 끝낸다.
// maxDepth: 직접광을 세는 점의 최대 수(p 포함). roulette: {start, mode:'rr'|'cut'}
//   'cut': start번 튕긴 뒤 그냥 끝냄(보정 없음), 'rr': start번 튕긴 뒤부터 매번 확률 q로 이어 가고 살면 beta/q.
//   q를 주지 않으면 q = min(0.95, beta) (남은 빛이 적을수록 일찍 끝냄).
// 반환 {value, bounces, rays, verts:[{x,y}], shadows:[{x,y,qx,qy,blocked}], found, killed(룰렛으로 끝남)}
export function tracePath(scene, p, n, rand, { nee, maxDepth = 3, roulette = null }) {
  let x = p.x, y = p.y, nn = n, beta = 1, value = 0, rays = 0, found = 0, killed = false;
  const verts = [{ x, y }], shadows = [];
  const limit = roulette?.mode === 'cut' ? roulette.start + 1 : roulette?.mode === 'rr' ? 64 : maxDepth;
  for (let k = 0; k < limit; k++) {
    if (nee) {
      const d = directLightNee(scene, { x, y }, nn, rand);
      rays++;
      shadows.push({ x, y, qx: d.qx, qy: d.qy, blocked: d.blocked });
      if (d.E > 0) { value += beta * d.E; found++; }
      if (k === limit - 1) break;
    }
    const dir = cosineDir(nn, rand);
    const hit = traceRay(scene, x, y, dir.x, dir.y);
    rays++;
    if (!hit) break;
    verts.push({ x: hit.x, y: hit.y });
    if (hit.seg.emit) {
      if (!nee) { const Le = emitted(hit, dir.y); if (Le > 0) { value += beta * Le; found++; } }
      break;
    }
    if (k === limit - 1) break;
    beta *= hit.seg.albedo;
    if (roulette?.mode === 'rr' && k + 1 >= roulette.start) {
      const q = roulette.q ?? Math.min(0.95, beta);
      if (rand() >= q) { killed = true; break; }
      beta /= q;
    }
    x = hit.x; y = hit.y; nn = { x: hit.nx, y: hit.ny };
  }
  return { value, bounces: verts.length - 1, rays, verts, shadows, found, killed };
}

// ============================================================
// (B) 광원이 많은 방: 바닥 픽셀마다 광원 하나를 골라 그림자 광선 1개로 직접광을 추정한다 (ReSTIR).
// ============================================================

// 저장소(reservoir): 후보를 하나씩 흘려보내며 무게 비례로 하나만 남긴다. 메모리는 후보 수와 상관없이 일정.
export function createReservoir() { return { y: -1, wsum: 0, M: 0, W: 0 }; }
export function reservoirUpdate(res, y, w, rand, m = 1) {
  res.wsum += w; res.M += m;
  if (w > 0 && rand() * res.wsum < w) res.y = y;
  return res;
}

// 코어 전용 결정론 난수 (장면 배치용)
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 천장 아래 작은 등 40개(대부분 어둡고 몇 개만 밝음)와 선반 2개. 바닥 y=56, 폭 100.
export function manyLights(count = 40, seed = 21) {
  const r = seeded(seed);
  const occ = [{ x0: 18, y0: 30, x1: 40, y1: 30 }, { x0: 58, y0: 24, x1: 82, y1: 24 }];
  const lights = [];
  while (lights.length < count) {
    const x = 3 + r() * 94, y = 4 + r() * 38;
    if (occ.some((o) => x > o.x0 - 2 && x < o.x1 + 2 && Math.abs(y - o.y0) < 3)) continue;
    lights.push({ x, y, power: 0.3 + 9 * r() ** 6 });
  }
  return { W: 100, floorY: 56, lights, occ };
}

// 광원 i가 바닥 x에 주는 빛, 가림 무시(목표 함수 p̂): power · cosθ / r (2D에서는 거리에 반비례)
export function lightTarget(scene, px, i) {
  const l = scene.lights[i];
  const dx = l.x - px, dy = l.y - scene.floorY, r = Math.hypot(dx, dy);
  return (l.power * (-dy / r)) / r;
}

// 그림자 광선 하나로 가림까지 본 실제 빛 f
export function lightContrib(scene, px, i) {
  const l = scene.lights[i];
  const dx = l.x - px, dy = l.y - scene.floorY;
  for (const o of scene.occ) {
    const t = raySeg(px, scene.floorY, dx, dy, o);
    if (t < 1) return 0;
  }
  return lightTarget(scene, px, i);
}

// 기준값: 모든 광원의 합 (광원 수만큼 그림자 광선)
export function directReference(scene, px) {
  let s = 0;
  for (let i = 0; i < scene.lights.length; i++) s += lightContrib(scene, px, i);
  return s;
}

// 아무 광원 하나를 고르게 골라 그림자 광선 1개: N · f
export function estimateOneLight(scene, px, rand) {
  const N = scene.lights.length;
  const i = Math.min(N - 1, Math.floor(rand() * N));
  return N * lightContrib(scene, px, i);
}

// RIS: 후보 M개를 고르게 뽑아 p̂(가림 무시, 광선 없이 계산) 비례로 저장소에 하나 남긴다.
// W = wsum / (M · p̂(y)) 가 그 샘플의 보정 무게. 그림자 광선은 남은 하나에만 쏜다.
export function risReservoir(scene, px, M, rand) {
  const N = scene.lights.length;
  const res = createReservoir();
  for (let k = 0; k < M; k++) {
    const i = Math.min(N - 1, Math.floor(rand() * N));
    reservoirUpdate(res, i, lightTarget(scene, px, i) * N, rand);
  }
  finalize(scene, px, res);
  return res;
}
function finalize(scene, px, res) {
  const t = res.y < 0 ? 0 : lightTarget(scene, px, res.y);
  res.W = t > 0 && res.M > 0 ? res.wsum / (res.M * t) : 0;
  return res;
}
export const shadeReservoir = (scene, px, res) => (res.y < 0 ? 0 : lightContrib(scene, px, res.y) * res.W);
export const estimateRis = (scene, px, M, rand) => shadeReservoir(scene, px, risReservoir(scene, px, M, rand));

export const floorPixels = (scene, n) => Array.from({ length: n }, (_, i) => ((i + 0.5) * scene.W) / n);

// 다른 저장소들을 내 픽셀 기준으로 합친다: 무게 = 내 p̂(그 샘플) · W · M. M은 더해진다.
function combine(scene, px, list, rand) {
  const out = createReservoir();
  for (const q of list) {
    if (q.y < 0) { out.M += q.M; continue; }
    reservoirUpdate(out, q.y, lightTarget(scene, px, q.y) * q.W * q.M, rand, q.M);
  }
  return finalize(scene, px, out);
}

// ReSTIR 한 프레임: 픽셀마다 후보 M개 RIS → (이전 프레임 같은 픽셀과 합침) → (이웃 spatial개와 합침) → 그림자 광선 1개.
// 이전 프레임 저장소의 M은 20·M까지로 자른다(오래된 값이 영원히 남지 않게).
export function restirFrame(scene, pixels, prev, { M, spatial = 0, temporal = false }, rand) {
  let res = pixels.map((x) => risReservoir(scene, x, M, rand));
  if (temporal && prev) {
    res = res.map((r, i) => {
      const p = { ...prev[i], M: Math.min(prev[i].M, 20 * M) };
      return combine(scene, pixels[i], [r, p], rand);
    });
  }
  if (spatial > 0) {
    const n = pixels.length;
    res = res.map((r, i) => {
      const list = [r];
      for (let k = 0; k < spatial; k++) {
        const j = Math.max(0, Math.min(n - 1, i + Math.round((rand() * 2 - 1) * 4)));
        list.push(res[j]);
      }
      return combine(scene, pixels[i], list, rand);
    });
  }
  // 그림자 광선 1개로 칠하고, 가려진 샘플은 다음 프레임에 물려주지 않는다(W=0, 가시성 재사용).
  const est = res.map((r, i) => shadeReservoir(scene, pixels[i], r));
  res = res.map((r, i) => (est[i] > 0 || r.y < 0 ? r : { ...r, W: 0 }));
  return { res, est, shadowRays: pixels.length };
}

// ============================================================
// (C) 격자 방: 칸 하나 = 화면 몇 px. DDGI·서펠·복셀 GI·SSGI가 같이 쓴다.
// solid[i] = 0 이면 공기, 그 밖은 materials 인덱스(반사율 rgb).
// ============================================================
export function gridRoom({ w, h, materials, rects }) {
  const solid = new Uint8Array(w * h);
  for (const r of rects) {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      if (x >= 0 && y >= 0 && x < w && y < h) solid[y * w + x] = r.m;
    }
  }
  const room = { w, h, solid, materials };
  room.idx = (x, y) => y * w + x;
  room.normal = new Array(w * h).fill(null);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!solid[y * w + x]) continue;
    let nx = 0, ny = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ax = x + dx, ay = y + dy;
      if (ax >= 0 && ay >= 0 && ax < w && ay < h && !solid[ay * w + ax]) { nx += dx; ny += dy; }
    }
    const l = Math.hypot(nx, ny);
    if (l > 0) room.normal[y * w + x] = { x: nx / l, y: ny / l };
  }
  return room;
}

// 격자 DDA: (ox,oy)에서 (dx,dy)로 가며 처음 만나는 벽 칸. 격자 밖이면 -1. maxT를 넘으면 -2.
export function marchGrid(room, ox, oy, dx, dy, maxT = Infinity, skip = -1) {
  const { w, h, solid } = room;
  let cx = Math.floor(ox), cy = Math.floor(oy);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const tdx = dx === 0 ? Infinity : Math.abs(1 / dx);
  const tdy = dy === 0 ? Infinity : Math.abs(1 / dy);
  let tx = dx === 0 ? Infinity : (dx > 0 ? cx + 1 - ox : ox - cx) * tdx;
  let ty = dy === 0 ? Infinity : (dy > 0 ? cy + 1 - oy : oy - cy) * tdy;
  let t = 0;
  for (;;) {
    if (cx < 0 || cy < 0 || cx >= w || cy >= h) return -1;
    if (t > maxT) return -2;
    const i = cy * w + cx;
    if (solid[i] && i !== skip) return i;
    if (tx < ty) { t = tx; tx += tdx; cx += sx; } else { t = ty; ty += tdy; cy += sy; }
  }
}

// 칸 중심 (표면 칸은 법선 쪽으로 조금 나간 곳: 자기 칸에 바로 막히지 않게)
export function cellPoint(room, i) {
  const x = (i % room.w) + 0.5, y = Math.floor(i / room.w) + 0.5;
  const n = room.normal[i];
  return n ? { x: x + n.x * 0.75, y: y + n.y * 0.75 } : { x, y };
}

// 점 전등의 직접광: 보이면 power / 거리 (2D), 표면은 cos 배. 공기 칸(뒷벽)은 cos 없이.
export function lampDirect(room, lamp) {
  const { w, h, solid } = room;
  const E = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const n = room.normal[i];
    if (solid[i] && !n) continue;
    const o = cellPoint(room, i);
    const dx = lamp.x - o.x, dy = lamp.y - o.y, r = Math.hypot(dx, dy);
    const cos = n ? (n.x * dx + n.y * dy) / r : 1;
    if (cos <= 0) continue;
    if (marchGrid(room, o.x, o.y, dx / r, dy / r, r, i) !== -2) continue;
    E[i] = (lamp.power * cos) / Math.max(1, r);
  }
  return E;
}

// 표면이 내보내는 빛(rgb) = 반사율 × 받은 빛. 공기와 벽 속은 0.
export function surfaceRadiance(room, E) {
  const { w, h, solid, materials } = room;
  const L = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    if (!solid[i] || !room.normal[i]) continue;
    const a = materials[solid[i]];
    for (let c = 0; c < 3; c++) L[i * 3 + c] = a[c] * E[i];
  }
  return L;
}

// 점 (x,y)에서 광선 rays개로 주변 표면 빛을 모은다(rgb). n이 있으면 반원 cos 가중, 없으면 사방 평균.
// turn: 광선 방향을 돌리는 값(0~1). skip: 무시할 자기 칸. accept(j)가 false인 맞은 칸은 빛 0으로 센다(SSGI의 화면 밖).
export function gatherAt(room, L, x, y, n, rays, turn = 0, skip = -1, accept = null) {
  let r = 0, g = 0, b = 0, ws = 0;
  for (let k = 0; k < rays; k++) {
    const a = ((k + turn) / rays) * Math.PI * 2;
    const dx = Math.cos(a), dy = Math.sin(a);
    const wt = n ? dx * n.x + dy * n.y : 1;
    if (wt <= 0) continue;
    ws += wt;
    const j = marchGrid(room, x, y, dx, dy, Infinity, skip);
    if (j < 0 || (accept && !accept(j, x, y, dx, dy))) continue;
    r += L[j * 3] * wt; g += L[j * 3 + 1] * wt; b += L[j * 3 + 2] * wt;
  }
  return ws > 0 ? [r / ws, g / ws, b / ws] : [0, 0, 0];
}

// ---------- DDGI ----------
// spacing칸 간격 격자에 프로브를 둔다(벽 속에 떨어진 프로브는 끈다).
export function createProbes(room, spacing) {
  const list = [];
  const nx = Math.floor(room.w / spacing), ny = Math.floor(room.h / spacing);
  for (let gy = 0; gy < ny; gy++) for (let gx = 0; gx < nx; gx++) {
    const x = (gx + 0.5) * spacing, y = (gy + 0.5) * spacing;
    const on = !room.solid[room.idx(Math.floor(x), Math.floor(y))];
    list.push({ gx, gy, x, y, on, E: [0, 0, 0], rays: [] });
  }
  return { spacing, nx, ny, list };
}

// 프로브마다 광선 rays개(프레임마다 방향을 돌림)로 새 값을 재고, 이전 값과 섞는다.
// E = hysteresis·이전 + (1-hysteresis)·새 값. 반환: 이번에 쏜 광선 수.
export function updateProbes(room, probes, L, rays, hysteresis, frame) {
  const turn = (frame * 0.618034) % 1;
  let count = 0;
  for (const p of probes.list) {
    if (!p.on) continue;
    const fresh = gatherAt(room, L, p.x, p.y, null, rays, turn);
    for (let c = 0; c < 3; c++) p.E[c] = hysteresis * p.E[c] + (1 - hysteresis) * fresh[c];
    count += rays;
  }
  return count;
}

// 점 (x,y)의 간접광 = 둘러싼 프로브 4개의 이중 선형 보간. visibility: 점에서 프로브까지 벽에 막히면 그 프로브는 뺀다
// (DDGI는 프로브마다 거리 정보를 저장해 같은 일을 한다. 여기서는 광선 하나로 대신한다).
export function sampleProbes(room, probes, x, y, { visibility = true } = {}) {
  const s = probes.spacing;
  const fx = x / s - 0.5, fy = y / s - 0.5;
  const gx = Math.max(0, Math.min(probes.nx - 2, Math.floor(fx)));
  const gy = Math.max(0, Math.min(probes.ny - 2, Math.floor(fy)));
  const u = Math.max(0, Math.min(1, fx - gx)), v = Math.max(0, Math.min(1, fy - gy));
  const out = [0, 0, 0];
  let ws = 0;
  for (const [ox, oy, w] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) {
    const p = probes.list[(gy + oy) * probes.nx + gx + ox];
    if (!p.on || w <= 0) continue;
    if (visibility) {
      const dx = p.x - x, dy = p.y - y, r = Math.hypot(dx, dy);
      if (r > 1e-6 && marchGrid(room, x, y, dx / r, dy / r, r) !== -2) continue;
    }
    for (let c = 0; c < 3; c++) out[c] += w * p.E[c];
    ws += w;
  }
  return ws > 0 ? out.map((c) => c / ws) : out;
}

// 표면 점에서 cos 가중 무작위 광선 하나가 가져온 빛(rgb). 기댓값은 gatherAt(반원 cos 가중 평균)과 같다.
export function surfaceSample(room, L, x, y, n, skip, rand) {
  const d = cosineDir(n, rand);
  const j = marchGrid(room, x, y, d.x, d.y, Infinity, skip);
  return { rgb: j < 0 ? [0, 0, 0] : [L[j * 3], L[j * 3 + 1], L[j * 3 + 2]], j, dx: d.x, dy: d.y };
}

// ---------- 서펠 ----------
// 화면에 보인 표면 칸(hits)마다 반경 안에 서펠이 있으면 그걸 쓰고, 없으면 새로 만든다.
// 이번 프레임에 보인 서펠은 광선 raysPerSurfel개를 더 쏴서 누적 평균에 보탠다(프레임이 지날수록 매끈해짐).
export function createSurfels(radius) { return { radius, list: [] }; }
export const surfelValue = (s) => (s.count ? s.sum.map((v) => v / s.count) : [0, 0, 0]);

export function observeSurfels(cache, room, L, hits, raysPerSurfel, rand) {
  const seen = new Set();
  let spawned = 0;
  const r2 = cache.radius * cache.radius;
  for (const i of hits) {
    const c = cellPoint(room, i);
    let s = cache.list.find((q) => (q.x - c.x) ** 2 + (q.y - c.y) ** 2 <= r2);
    if (!s) {
      s = { i, x: c.x, y: c.y, n: room.normal[i], sum: [0, 0, 0], count: 0, born: true };
      cache.list.push(s); spawned++;
    }
    seen.add(s);
  }
  let rays = 0;
  for (const s of seen) {
    for (let k = 0; k < raysPerSurfel; k++) {
      const { rgb } = surfaceSample(room, L, s.x, s.y, s.n, s.i, rand);
      for (let c = 0; c < 3; c++) s.sum[c] += rgb[c];
      s.count++; rays++;
    }
  }
  return { rays, spawned, seen };
}

// ---------- 복셀 GI ----------
// size×size 칸을 복셀 하나로 묶는다: alpha = 벽 칸 비율(가림 정도), rad = 벽 칸들이 내보내는 빛의 평균(rgb).
export function voxelize(room, L, size) {
  const vw = Math.ceil(room.w / size), vh = Math.ceil(room.h / size);
  const alpha = new Float32Array(vw * vh), rad = new Float32Array(vw * vh * 3);
  for (let vy = 0; vy < vh; vy++) for (let vx = 0; vx < vw; vx++) {
    let solid = 0, all = 0;
    const acc = [0, 0, 0];
    for (let y = vy * size; y < Math.min(room.h, (vy + 1) * size); y++) for (let x = vx * size; x < Math.min(room.w, (vx + 1) * size); x++) {
      const i = room.idx(x, y);
      all++;
      if (!room.solid[i]) continue;
      solid++;
      for (let c = 0; c < 3; c++) acc[c] += L[i * 3 + c];
    }
    const v = vy * vw + vx;
    alpha[v] = solid / all;
    for (let c = 0; c < 3; c++) rad[v * 3 + c] = solid ? acc[c] / solid : 0;
  }
  return { size, vw, vh, alpha, rad };
}

// 복셀 격자를 따라 광선 하나를 앞에서부터 합성한다(반투명 복셀은 빛을 일부만 막는다).
// 시작 복셀은 건너뛴다(자기 표면을 다시 보지 않게). 반환 {rgb, steps, a(막힌 정도), end:{x,y}}
export function voxelRay(vox, x, y, dx, dy) {
  const { size, vw, vh, alpha, rad } = vox;
  const ox = x / size, oy = y / size;
  let cx = Math.floor(ox), cy = Math.floor(oy);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const tdx = dx === 0 ? Infinity : Math.abs(1 / dx), tdy = dy === 0 ? Infinity : Math.abs(1 / dy);
  let tx = dx === 0 ? Infinity : (dx > 0 ? cx + 1 - ox : ox - cx) * tdx;
  let ty = dy === 0 ? Infinity : (dy > 0 ? cy + 1 - oy : oy - cy) * tdy;
  const rgb = [0, 0, 0];
  let a = 0, steps = 0, t = 0;
  for (;;) {
    if (tx < ty) { t = tx; tx += tdx; cx += sx; } else { t = ty; ty += tdy; cy += sy; }
    if (cx < 0 || cy < 0 || cx >= vw || cy >= vh) break;
    steps++;
    const v = cy * vw + cx, al = alpha[v];
    if (al > 0) {
      for (let c = 0; c < 3; c++) rgb[c] += (1 - a) * al * rad[v * 3 + c];
      a += (1 - a) * al;
      if (a > 0.99) break;
    }
  }
  return { rgb, steps, a, end: { x: x + dx * t * size, y: y + dy * t * size } };
}

// 점 (x,y)의 간접광: 광선 rays개(n이 있으면 반원 cos 가중)를 복셀로 합성해 평균. steps = 거친 복셀 걸음 합(비용)
export function voxelGather(vox, x, y, n, rays, turn = 0) {
  const out = [0, 0, 0];
  let ws = 0, steps = 0;
  for (let k = 0; k < rays; k++) {
    const ang = ((k + turn) / rays) * Math.PI * 2;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const wt = n ? dx * n.x + dy * n.y : 1;
    if (wt <= 0) continue;
    const r = voxelRay(vox, x, y, dx, dy);
    for (let c = 0; c < 3; c++) out[c] += wt * r.rgb[c];
    ws += wt; steps += r.steps;
  }
  return { rgb: ws > 0 ? out.map((v) => v / ws) : out, steps };
}

// ---------- 스크린 스페이스 GI ----------
// 화면(view 사각형, 칸 좌표 [x0,x1)×[y0,y1)) 안의 정보만 쓴다: 광선이 화면 밖 칸에 맞으면(= 화면 밖으로 나가면) 빛 0.
export const inView = (room, j, v) => {
  const x = j % room.w, y = Math.floor(j / room.w);
  return x >= v.x0 && x < v.x1 && y >= v.y0 && y < v.y1;
};
export function ssgiAt(room, L, x, y, n, rays, view, turn = 0, skip = -1) {
  return gatherAt(room, L, x, y, n, rays, turn, skip, (j) => inView(room, j, view));
}

// ---------- 데모용 격자 방들 (칸 하나 = 화면 4px, 80×45) ----------
// 천장에서 내려온 두꺼운 칸막이(x 39~40, 아래 트임)로 나뉜 두 방. 왼쪽 방 바닥엔 빨간 깔개, 오른쪽 방엔 청록 깔개.
export const GMAT = { wall: 1, floor: 2, red: 3, teal: 4 };
// partition=false 이면 칸막이 없는 한 방.
export function twoRooms({ partitionBottom = 29, partition = true, partitionX = 39 } = {}) {
  return gridRoom({
    w: 80, h: 45,
    materials: [null, [0.75, 0.74, 0.7], [0.55, 0.4, 0.26], [0.85, 0.15, 0.1], [0.15, 0.6, 0.55]],
    rects: [
      { x: 0, y: 0, w: 80, h: 3, m: GMAT.wall }, { x: 0, y: 41, w: 80, h: 4, m: GMAT.floor },
      { x: 0, y: 0, w: 3, h: 45, m: GMAT.wall }, { x: 77, y: 0, w: 3, h: 45, m: GMAT.wall },
      ...(partition ? [{ x: partitionX, y: 3, w: 2, h: partitionBottom - 2, m: GMAT.wall }] : []),
      { x: 8, y: 41, w: 24, h: 1, m: GMAT.red }, { x: 48, y: 41, w: 24, h: 1, m: GMAT.teal },
    ],
  });
}
