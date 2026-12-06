// 빛 단위(light-a)의 2D 계산. 3D 렌더링 원리를 2D 격자/평면으로 옮긴 순수 함수들.
// 브라우저에서도 불러오므로 node: 모듈을 쓰지 않는다.

// ---------- 격자 방 ----------
// solid[i] = 0 이면 빈 공간(공기), 그 밖은 materials 인덱스(반사율 rgb).
export function createRoom({ w, h, materials, rects, sun }) {
  const solid = new Uint8Array(w * h);
  for (const r of rects) {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      if (x >= 0 && y >= 0 && x < w && y < h) solid[y * w + x] = r.m;
    }
  }
  const len = Math.hypot(sun.x, sun.y);
  const room = { w, h, solid, materials, sun: { x: sun.x / len, y: sun.y / len } };
  room.idx = (x, y) => y * w + x;
  room.isSolid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && solid[y * w + x] > 0;
  room.normal = surfaceNormals(room);
  return room;
}

// 표면 칸(빈 이웃이 있는 벽 칸)의 법선: 빈 이웃 쪽 방향의 합. 공기 칸과 속 칸은 null.
function surfaceNormals(room) {
  const { w, h, solid } = room;
  const out = new Array(w * h).fill(null);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!solid[y * w + x]) continue;
    let nx = 0, ny = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ax = x + dx, ay = y + dy;
      if (ax >= 0 && ay >= 0 && ax < w && ay < h && !solid[ay * w + ax]) { nx += dx; ny += dy; }
    }
    const l = Math.hypot(nx, ny);
    if (l > 0) out[y * w + x] = { x: nx / l, y: ny / l };
  }
  return out;
}

// 격자 DDA: (ox,oy)에서 (dx,dy) 방향으로 가며 처음 만나는 벽 칸 인덱스. 격자 밖으로 나가면 -1.
export function march(room, ox, oy, dx, dy, skip = -1) {
  const { w, h, solid } = room;
  let cx = Math.floor(ox), cy = Math.floor(oy);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const tdx = dx === 0 ? Infinity : Math.abs(1 / dx);
  const tdy = dy === 0 ? Infinity : Math.abs(1 / dy);
  let tx = dx === 0 ? Infinity : (dx > 0 ? cx + 1 - ox : ox - cx) * tdx;
  let ty = dy === 0 ? Infinity : (dy > 0 ? cy + 1 - oy : oy - cy) * tdy;
  for (;;) {
    if (cx < 0 || cy < 0 || cx >= w || cy >= h) return -1;
    const i = cy * w + cx;
    if (solid[i] && i !== skip) return i;
    if (tx < ty) { tx += tdx; cx += sx; } else { ty += tdy; cy += sy; }
  }
}

// 칸에서 광선을 쏠 시작점: 공기 칸은 가운데, 표면 칸은 법선 쪽으로 조금 나간 곳.
export function rayOrigin(room, i) {
  const x = (i % room.w) + 0.5, y = Math.floor(i / room.w) + 0.5;
  const n = room.normal[i];
  return n ? { x: x + n.x * 0.75, y: y + n.y * 0.75 } : { x, y };
}

// 직접광: 해 쪽으로 광선 하나. 막히지 않고 방 밖으로 나가면 빛을 받는다(표면은 cos 배).
export function directLight(room, intensity = 1) {
  const { w, h, solid, sun } = room;
  const E = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const n = room.normal[i];
    if (solid[i] && !n) continue;
    const cos = n ? Math.max(0, n.x * sun.x + n.y * sun.y) : 1;
    if (cos <= 0) continue;
    const o = rayOrigin(room, i);
    if (march(room, o.x, o.y, sun.x, sun.y, i) === -1) E[i] = intensity * cos;
  }
  return E;
}

// 칸마다 광선 방향을 조금씩 돌려 줄무늬를 깬다(결정론).
const cellTurn = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };

// 한 번 모으기: 각 칸에서 rays개 광선을 쏴 맞은 표면의 밝기(L, rgb)를 평균한다.
// 공기 칸은 사방 평균, 표면 칸은 법선 쪽 반원을 cos 가중 평균(고른 밝기 L이면 결과도 L).
export function gather(room, L, rays) {
  const { w, h, solid } = room;
  const out = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    const n = room.normal[i];
    if (solid[i] && !n) continue;
    const o = rayOrigin(room, i);
    const turn = cellTurn(i);
    let r = 0, g = 0, b = 0, wsum = 0;
    for (let k = 0; k < rays; k++) {
      const a = ((k + turn) / rays) * Math.PI * 2;
      const dx = Math.cos(a), dy = Math.sin(a);
      const wt = n ? dx * n.x + dy * n.y : 1;
      if (wt <= 0) continue;
      wsum += wt;
      const j = march(room, o.x, o.y, dx, dy, i);
      if (j < 0) continue;
      r += L[j * 3] * wt; g += L[j * 3 + 1] * wt; b += L[j * 3 + 2] * wt;
    }
    if (wsum > 0) { out[i * 3] = r / wsum; out[i * 3 + 1] = g / wsum; out[i * 3 + 2] = b / wsum; }
  }
  return out;
}

// 표면이 내보내는 밝기 = 반사율 × 받은 빛
export function surfaceRadiance(room, E3) {
  const { w, h, solid, materials } = room;
  const L = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    if (!solid[i] || !room.normal[i]) continue;
    const a = materials[solid[i]];
    for (let c = 0; c < 3; c++) L[i * 3 + c] = a[c] * E3[i * 3 + c];
  }
  return L;
}

// 전역 조명: 직접광 + bounces 번 튕긴 간접광. steps[k] = k번까지 튕긴 결과(rgb).
export function solveGI(room, { bounces, rays, intensity = 1 }) {
  const n = room.w * room.h;
  const direct = directLight(room, intensity);
  const total0 = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) total0[i * 3] = total0[i * 3 + 1] = total0[i * 3 + 2] = direct[i];
  const steps = [total0];
  let total = total0;
  for (let b = 1; b <= bounces; b++) {
    const ind = gather(room, surfaceRadiance(room, total), rays);
    const next = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) next[i] = direct[Math.floor(i / 3)] + ind[i];
    steps.push(next);
    total = next;
  }
  return { direct, total, steps };
}

// 데모용 방 단면 80x45 (칸 하나 = 화면 4px).
// 왼쪽 벽 창문(8~20줄)으로 해가 들어와 빨간 깔개에 닿고, 천장에 매달린 칸막이 오른쪽 방은 해가 직접 닿지 않는다.
export const MAT = { wall: 1, floor: 2, rug: 3, wood: 4 };
export function defaultRoom() {
  return createRoom({
    w: 80, h: 45,
    materials: [null, [0.78, 0.76, 0.72], [0.55, 0.4, 0.26], [0.85, 0.18, 0.12], [0.5, 0.33, 0.2]],
    rects: [
      { x: 0, y: 0, w: 80, h: 5, m: MAT.wall },
      { x: 0, y: 39, w: 80, h: 6, m: MAT.floor },
      { x: 0, y: 0, w: 3, h: 8, m: MAT.wall }, { x: 0, y: 21, w: 3, h: 24, m: MAT.wall },
      { x: 77, y: 0, w: 3, h: 45, m: MAT.wall },
      { x: 48, y: 5, w: 3, h: 19, m: MAT.wall },
      { x: 16, y: 39, w: 26, h: 1, m: MAT.rug },
      { x: 58, y: 31, w: 14, h: 2, m: MAT.wood }, { x: 64, y: 33, w: 2, h: 6, m: MAT.wood },
    ],
    sun: { x: -1, y: -0.92 },
  });
}

// 화면 표시용: 공기 칸은 뒷벽 색 × 빛, 표면 칸은 반사율 × 빛, 벽 속은 null.
export const BACK_WALL = [0.8, 0.78, 0.72];
export function cellColor(room, total, i) {
  const m = room.solid[i];
  if (m && !room.normal[i]) return null;
  const a = m ? room.materials[m] : BACK_WALL;
  return [a[0] * total[i * 3], a[1] * total[i * 3 + 1], a[2] * total[i * 3 + 2]];
}

// ---------- 색 공간 ----------
// sRGB 0~1 <-> 선형 0~1 (표준 변환식)
export const srgbToLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const linearToSrgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

// 0~255 숫자를 그대로 섞기 (틀린 순서)
export const mixSrgb = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

// 선형으로 바꿔 섞고 화면에 보낼 때만 sRGB로 (맞는 순서)
export const mixLinear = (a, b, t) => a.map((v, i) => {
  const la = srgbToLinear(v / 255), lb = srgbToLinear(b[i] / 255);
  return Math.round(linearToSrgb(la + (lb - la) * t) * 255);
});

// ---------- HDR ----------
const clamp01 = (v) => Math.max(0, Math.min(1, v));
// 8비트 화면 버퍼에 담기: 0~1로 잘리고 256단계로 반올림된다
export const storeLdr = (v) => Math.round(clamp01(v) * 255) / 255;
// 라인하르트 톤 매핑: 아무리 밝아도 1에 다가갈 뿐 넘지 않는다
export const reinhard = (v) => v / (1 + v);

// 선형 밝기 v를 화면 숫자(0~255)로. hdr=false: 먼저 8비트에 담고 노출을 곱함. hdr=true: 실수로 담고 노출 후 톤 매핑.
export function present(v, { hdr, exposure }) {
  const lin = hdr ? reinhard(v * exposure) : clamp01(storeLdr(v) * exposure);
  return Math.round(linearToSrgb(lin) * 255);
}

// ---------- 경로 추적 ----------
// 칸 하나의 밝기를 무작위 경로 하나로 추정한다: 직접광 + (무작위 방향으로 튕겨 맞은 표면의 밝기 × 반사율, depth번까지).
// 공기 칸은 사방 고르게, 표면 칸은 cos 가중으로 방향을 뽑는다(가중치가 1이 되어 모으기 결과와 같은 값을 노린다).
function pathSample(room, direct, i, rand, depth, out) {
  const d0 = direct[i];
  out[0] = d0; out[1] = d0; out[2] = d0;
  if (depth <= 0) return out;
  const n = room.normal[i];
  let dx, dy;
  if (n) {
    const t = Math.asin(2 * rand() - 1);
    const c = Math.cos(t), s = Math.sin(t);
    dx = n.x * c - n.y * s; dy = n.y * c + n.x * s;
  } else {
    const a = rand() * Math.PI * 2;
    dx = Math.cos(a); dy = Math.sin(a);
  }
  const o = rayOrigin(room, i);
  const j = march(room, o.x, o.y, dx, dy, i);
  if (j < 0) return out;
  const sub = pathSample(room, direct, j, rand, depth - 1, [0, 0, 0]);
  const a = room.materials[room.solid[j]];
  out[0] += a[0] * sub[0]; out[1] += a[1] * sub[1]; out[2] += a[2] * sub[2];
  return out;
}

// 칸마다 샘플을 누적한다. mean(): 지금까지 평균(rgb), noise(): 칸별 표준 오차(밝기)의 제곱평균제곱근.
export function createPathTracer(room, { depth = 3, rand, intensity = 1 }) {
  const n = room.w * room.h;
  const direct = directLight(room, intensity);
  const live = [];
  for (let i = 0; i < n; i++) if (!room.solid[i] || room.normal[i]) live.push(i);
  const sum = new Float64Array(n * 3), sq = new Float64Array(n);
  const tmp = [0, 0, 0];
  const pt = {
    spp: 0,
    addSamples(k) {
      for (let r = 0; r < k; r++) {
        for (const i of live) {
          pathSample(room, direct, i, rand, depth, tmp);
          sum[i * 3] += tmp[0]; sum[i * 3 + 1] += tmp[1]; sum[i * 3 + 2] += tmp[2];
          const y = (tmp[0] + tmp[1] + tmp[2]) / 3;
          sq[i] += y * y;
        }
        pt.spp++;
      }
    },
    mean() {
      const m = new Float32Array(n * 3);
      for (let i = 0; i < n * 3; i++) m[i] = sum[i] / Math.max(1, pt.spp);
      return m;
    },
    noise() {
      const N = pt.spp;
      if (N < 2) return Infinity;
      let acc = 0;
      for (const i of live) {
        const mu = (sum[i * 3] + sum[i * 3 + 1] + sum[i * 3 + 2]) / 3 / N;
        const v = Math.max(0, sq[i] / N - mu * mu) * N / (N - 1);
        acc += v / N;
      }
      return Math.sqrt(acc / live.length);
    },
  };
  return pt;
}

// ---------- 이러디언스 캐시 ----------
// 간접광을 필요한 자리에서 한 번 계산해(compute, 광선 raysPerRecord개) 기록으로 저장하고,
// 반경 안에 기록이 있으면 광선 없이 가까운 기록들을 거리 가중 평균해 재사용한다.
export function createIrradianceCache({ radius, raysPerRecord, compute }) {
  const cache = {
    records: [], rays: 0,
    query(x, y) {
      const near = cache.records.filter((r) => Math.hypot(r.x - x, r.y - y) < radius);
      if (!near.length) {
        const rec = { x, y, value: compute(x, y) };
        cache.records.push(rec);
        cache.rays += raysPerRecord;
        return { value: rec.value, reused: false, used: [rec] };
      }
      let wsum = 0;
      const v = [0, 0, 0];
      for (const r of near) {
        const w = 1 / (Math.hypot(r.x - x, r.y - y) + 1e-3);
        wsum += w;
        for (let c = 0; c < 3; c++) v[c] += r.value[c] * w;
      }
      return { value: v.map((c) => c / wsum), reused: true, used: near };
    },
  };
  return cache;
}

// ---------- PBR ----------
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const norm3 = (a) => { const l = Math.hypot(a.x, a.y, a.z); return { x: a.x / l, y: a.y / l, z: a.z / l }; };

// 쿡-토런스 반사(GGX 분포, 슐릭 프레넬, 스미스 가림) × cos. 금속은 F0가 바탕색, 비금속은 0.04(흰 반사).
export function pbrSpecular({ n, v, l, base, metallic, roughness }) {
  const nl = dot(n, l), nv = dot(n, v);
  if (nl <= 0 || nv <= 0) return [0, 0, 0];
  const h = norm3({ x: l.x + v.x, y: l.y + v.y, z: l.z + v.z });
  const nh = Math.max(0, dot(n, h)), vh = Math.max(0, dot(v, h));
  const a2 = roughness ** 4;
  const dd = nh * nh * (a2 - 1) + 1;
  const Dg = a2 / (Math.PI * dd * dd);
  const k = (roughness + 1) ** 2 / 8;
  const G = (nl / (nl * (1 - k) + k)) * (nv / (nv * (1 - k) + k));
  const fw = (1 - vh) ** 5;
  return base.map((b) => {
    const f0 = 0.04 + (b - 0.04) * metallic;
    const F = f0 + (1 - f0) * fw;
    return ((Dg * F * G) / (4 * nl * nv)) * nl;
  });
}

// 주변(하늘/바닥) 빛: 방향 r의 y가 위(+)일수록 하늘색
const envAt = (r) => { const t = (r.y + 1) / 2; return [0.1 + 0.16 * t, 0.09 + 0.17 * t, 0.08 + 0.2 * t]; };
const ENV_AVG = envAt({ y: 0 });

// PBR 한 점: 에너지 보존(반사한 만큼 확산 줄임) + 금속은 확산 없음 + 주변 반사는 거칠수록 흐려짐
export function pbrShade({ n, v, l, base, metallic, roughness, light }) {
  const spec = pbrSpecular({ n, v, l, base, metallic, roughness });
  const nl = Math.max(0, dot(n, l)), nv = Math.max(0, dot(n, v));
  const r = { x: 2 * nv * n.x - v.x, y: 2 * nv * n.y - v.y, z: 2 * nv * n.z - v.z };
  const env = envAt(r);
  const fw = (1 - nv) ** 5;
  return base.map((b, c) => {
    const f0 = 0.04 + (b - 0.04) * metallic;
    const F = f0 + (1 - f0) * fw * (1 - roughness);
    const diffuse = (1 - F) * (1 - metallic) * b;
    const envSpec = F * (env[c] * (1 - roughness) + ENV_AVG[c] * roughness);
    return light[c] * (diffuse * nl + Math.PI * spec[c]) + diffuse * ENV_AVG[c] * 0.6 + envSpec;
  });
}

// 옛 방식(퐁): 바탕색 확산 + 흰 하이라이트를 재질마다 손으로 정한 지수로. 에너지 보존 없음.
export function phongShade({ n, v, l, base, shininess, light }) {
  const nl = Math.max(0, dot(n, l));
  const r = { x: 2 * nl * n.x - l.x, y: 2 * nl * n.y - l.y, z: 2 * nl * n.z - l.z };
  const s = nl > 0 ? Math.max(0, dot(r, v)) ** shininess : 0;
  return base.map((b, c) => light[c] * (b * nl + s) + b * 0.08);
}

// ---------- BVH (2D 상자 계층) ----------
// 광선 o + t*d 가 상자 {x0,y0,x1,y1} 에 들어가는 t (슬랩 방식). 안 맞으면 Infinity.
export function rayBox(o, d, b) {
  let t0 = 0, t1 = Infinity;
  for (const [oa, da, lo, hi] of [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.y1]]) {
    if (Math.abs(da) < 1e-12) { if (oa < lo || oa > hi) return Infinity; continue; }
    let ta = (lo - oa) / da, tb = (hi - oa) / da;
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    if (t0 > t1) return Infinity;
  }
  return t0;
}

const unionBox = (bs) => ({ x0: Math.min(...bs.map((b) => b.x0)), y0: Math.min(...bs.map((b) => b.y0)), x1: Math.max(...bs.map((b) => b.x1)), y1: Math.max(...bs.map((b) => b.y1)) });
const shift = (b, p) => ({ x0: b.x0 + p.x, y0: b.y0 + p.y, x1: b.x1 + p.x, y1: b.y1 + p.y });

// 항목 [{box, ...}] 으로 이진 트리: 긴 축 기준 가운데에서 둘로 나눈다. 잎에는 항목 하나.
export function buildBvh(items) {
  if (items.length === 1) return { box: items[0].box, item: items[0] };
  const box = unionBox(items.map((it) => it.box));
  const axis = box.x1 - box.x0 >= box.y1 - box.y0 ? 'x' : 'y';
  const c = (it) => (axis === 'x' ? it.box.x0 + it.box.x1 : it.box.y0 + it.box.y1);
  const sorted = [...items].sort((a, b) => c(a) - c(b));
  const mid = sorted.length >> 1;
  return { box, left: buildBvh(sorted.slice(0, mid)), right: buildBvh(sorted.slice(mid)) };
}

// 두 단계 장면: 물건마다 자기 좌표계의 BLAS(부품 상자 트리)를 한 번 만들고,
// TLAS는 물건들의 월드 상자로 만든다. 물건이 움직이면 TLAS만 다시 만든다.
export function createBvhScene(objects) {
  const objs = objects.map((o, k) => ({ id: k, pos: { ...o.pos }, parts: o.parts, blas: buildBvh(o.parts.map((b, j) => ({ box: b, part: j }))) }));
  const scene = {
    objects: objs, blasBuilds: objs.length, tlasBuilds: 0, tlas: null,
    rebuildTlas() { scene.tlas = buildBvh(objs.map((o) => ({ box: shift(o.blas.box, o.pos), obj: o }))); scene.tlasBuilds++; },
    move(k, pos) { objs[k].pos = { ...pos }; scene.rebuildTlas(); },
    // 가까운 쪽 자식부터, 지금까지 찾은 충돌보다 먼 상자는 건너뛴다. visited: 검사한 상자(월드 좌표)
    trace(o, d) {
      const res = { t: Infinity, obj: null, part: -1, tests: 0, visited: [] };
      const visit = (node, level, off, obj) => {
        const t = rayBox({ x: o.x - off.x, y: o.y - off.y }, d, node.box);
        res.tests++;
        res.visited.push({ box: shift(node.box, off), level, hit: t < Infinity });
        if (t === Infinity || t >= res.t) return;
        if (node.item) {
          if (level === 'tlas') visit(node.item.obj.blas, 'blas', node.item.obj.pos, node.item.obj);
          else { res.t = t; res.obj = obj; res.part = node.item.part; }
          return;
        }
        // 광선 방향으로 가까운 자식(상자 가운데 기준)을 먼저 본다
        const along = (b) => ((b.x0 + b.x1) / 2 + off.x - o.x) * d.x + ((b.y0 + b.y1) / 2 + off.y - o.y) * d.y;
        const [a, b] = along(node.left.box) <= along(node.right.box) ? [node.left, node.right] : [node.right, node.left];
        visit(a, level, off, obj); visit(b, level, off, obj);
      };
      visit(scene.tlas, 'tlas', { x: 0, y: 0 }, null);
      return res;
    },
  };
  scene.rebuildTlas();
  return scene;
}

// 계층 없이 모든 부품 상자를 하나씩 검사
export function bruteForceTrace(scene, o, d) {
  const res = { t: Infinity, obj: null, part: -1, tests: 0 };
  for (const ob of scene.objects) ob.parts.forEach((b, j) => {
    res.tests++;
    const t = rayBox(o, d, shift(b, ob.pos));
    if (t < res.t) { res.t = t; res.obj = ob; res.part = j; }
  });
  return res;
}

// ---------- 반사 광선: 화면 공간(대체 방식) vs 레이 쿼리 ----------
// view = 카메라 위치와 보이는 각도 범위(a0~a1). 화면 공간 방식은 광선을 화면(카메라가 본 범위) 안에서만
// 조금씩 따라가며 화면에 찍힌 물체만 찾고, 화면을 벗어나면 포기한다. 레이 쿼리는 장면의 모든 물체와 직접 검사한다.
export function inView(view, p) {
  const a = Math.atan2(p.y - view.eye.y, p.x - view.eye.x);
  return a >= view.a0 && a <= view.a1;
}

export function traceReflection(o, d, boxes, view, mode, { step = 1, maxT = 400 } = {}) {
  const len = Math.hypot(d.x, d.y);
  const u = { x: d.x / len, y: d.y / len };
  if (mode === 'ray') {
    let best = { obj: null, t: maxT };
    for (const b of boxes) { const t = rayBox(o, u, b); if (t < best.t) best = { obj: b, t }; }
    return { ...best, end: { x: o.x + u.x * best.t, y: o.y + u.y * best.t } };
  }
  for (let t = 0; t <= maxT; t += step) {
    const p = { x: o.x + u.x * t, y: o.y + u.y * t };
    if (!inView(view, p)) return { obj: null, t, end: p, left: true };
    const b = boxes.find((r) => p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1);
    if (b) return { obj: b, t, end: p };
  }
  return { obj: null, t: maxT, end: { x: o.x + u.x * maxT, y: o.y + u.y * maxT } };
}
