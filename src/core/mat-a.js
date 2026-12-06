// 재질 및 표면(mat-a) 계산: 프레넬, GGX, 다중 산란 보상, 클리어 코트, 쉰, 이방성, SSS, 투과, 박막 간섭, 노멀 맵, POM.
// 벡터는 [x, y, z] 배열. 법선 n, 시선 v(표면 → 눈), 빛 l(표면 → 광원)은 모두 단위 벡터.

// ---------- 프레넬 (Schlick 근사) ----------
// cos: 시선과 법선 사이 각의 코사인(정면 1, 스칠 때 0). f0: 정면 반사율.
export const fresnel = (cos, f0) => f0 + (1 - f0) * (1 - Math.max(0, Math.min(1, cos))) ** 5;

// ---------- 벡터 ----------
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ---------- 노멀 매핑 ----------
// 높이 지도 hm = { w, h, at(x, y) } 에서 (x, y) 칸의 법선을 만든다. 화면 좌표: x 오른쪽, y 아래, 법선은 [x 오른쪽, y 위, z 화면 밖].
// 가장자리는 안쪽 값을 쓴다. strength가 클수록 요철이 가파르다.
export function normalFromHeight(hm, x, y, strength = 1) {
  const at = (i, j) => hm.at(Math.max(0, Math.min(hm.w - 1, i)), Math.max(0, Math.min(hm.h - 1, j)));
  const dx = (at(x + 1, y) - at(x - 1, y)) / 2 * strength;
  const dy = (at(x, y + 1) - at(x, y - 1)) / 2 * strength;
  return norm([-dx, dy, 1]);
}

// 벽돌 벽 높이 지도: 벽돌 bw×bh 칸(줄눈 1칸 포함), 줄마다 반 칸 어긋남. 벽돌 면 1, 줄눈 0, 가장자리 bevel칸은 비탈. noise: 표면 잔요철 크기.
export function brickWall(w, h, { bw = 16, bh = 8, bevel = 2, noise = 0 } = {}) {
  const hash = (x, y) => { let t = Math.imul(x * 73856093 ^ y * 19349663, 0x9e3779b1); t ^= t >>> 15; return (t >>> 0) / 4294967296; };
  const at = (x, y) => {
    const row = Math.floor(y / bh);
    const sx = x + (row % 2) * (bw >> 1);
    const lx = ((sx % bw) + bw) % bw, ly = y % bh;
    const d = Math.min(lx - 1, bw - 1 - lx, ly - 1, bh - 1 - ly);
    if (d < 0) return 0;
    return Math.min(1, (d + 1) / (bevel + 1)) - hash(x, y) * noise;
  };
  return { w, h, at };
}

// 점광원 확산광: 법선 n, 표면 점 p, 광원 위치 lp. 거리 r에서 밝기가 절반으로 준다.
export function pointDiffuse(n, p, lp, r = 40) {
  const d = [lp[0] - p[0], lp[1] - p[1], lp[2] - p[2]];
  const dist2 = dot(d, d);
  return Math.max(0, dot(n, norm(d))) / (1 + dist2 / (r * r));
}

// ---------- GGX / 마이크로패싯 ----------
// 거칠기 r(0~1) → α = r². nh: 법선과 하프 벡터 사이 각의 코사인.
// D(h): 작은 거울 조각들 가운데 법선이 h를 향한 조각의 밀도(GGX/Trowbridge-Reitz).
export function ggxD(nh, r) {
  const a2 = (r * r) ** 2;
  const d = nh * nh * (a2 - 1) + 1;
  return a2 / (Math.PI * d * d);
}

// 비교용 블린-퐁 분포(정규화). 지수 n이 클수록 하이라이트가 작다.
export const blinnD = (nh, n) => (n + 2) / (2 * Math.PI) * Math.max(0, nh) ** n;
// GGX 거칠기 r과 꼭대기(nh=1) 밝기가 같은 블린-퐁 지수
export const phongExponentFor = (r) => 2 / (r * r) ** 2 - 2;

// Smith 가림 함수(GGX). 조각끼리 서로 가리고 그림자 지는 비율.
export function smithG1(nx, r) {
  const a2 = (r * r) ** 2;
  return (2 * nx) / (nx + Math.sqrt(a2 + (1 - a2) * nx * nx));
}

// 쿡-토런스 반사 BRDF: D·G·F / (4 nl nv). f0는 숫자(정면 반사율). 화면 밝기 = 반환값 × nl × 빛.
// D: 조각 기울기 분포(기본 GGX). 비교용으로 블린-퐁 분포를 넣을 수 있다.
export function ggxSpec(n, v, l, r, f0 = 1, D = ggxD) {
  const nl = dot(n, l), nv = dot(n, v);
  if (nl <= 0 || nv <= 0) return 0;
  const h = norm([v[0] + l[0], v[1] + l[1], v[2] + l[2]]);
  return D(Math.max(0, dot(n, h)), r) * smithG1(nv, r) * smithG1(nl, r) * fresnel(dot(v, h), f0) / (4 * nl * nv);
}
// 꼭대기 밝기를 GGX와 맞춘 블린-퐁 분포 (D 자리에 넣는다)
export const blinnMatchedD = (nh, r) => blinnD(nh, phongExponentFor(r));

// 반구 적분: 시선 cosV에서 brdf(n, v, l) × nl 을 들어오는 모든 방향 l에 대해 더한다(흰 하늘 아래 되돌려 보내는 비율).
// 매끈한 재질은 하이라이트가 좁아서, 하프 벡터 h 공간에서 꼭대기 근처를 촘촘히(θ = π/2·u²) 나눠 적분한다. dω_l = 4(v·h) dω_h.
export function hemisphereAlbedo(cosV, brdf, steps = 64) {
  const n = [0, 0, 1], v = [Math.sqrt(1 - cosV * cosV), 0, cosV];
  let sum = 0;
  const du = 1 / steps, dp = Math.PI / steps; // φ는 0~π만 돌고 대칭으로 두 배
  for (let i = 0; i < steps; i++) {
    const u = (i + 0.5) * du, t = Math.PI / 2 * u * u, dt = Math.PI * u * du;
    const st = Math.sin(t), ct = Math.cos(t);
    for (let j = 0; j < steps; j++) {
      const p = (j + 0.5) * dp;
      const h = [st * Math.cos(p), st * Math.sin(p), ct];
      const vh = dot(v, h);
      if (vh <= 0) continue;
      const l = [2 * vh * h[0] - v[0], 2 * vh * h[1] - v[1], 2 * vh * h[2] - v[2]];
      if (l[2] <= 0) continue;
      sum += brdf(n, v, l) * l[2] * 4 * vh * st * dt * dp;
    }
  }
  return sum * 2;
}

// 한 번 튕김 GGX(F=1)의 방향 알베도 E(cosV, r)
export const directionalAlbedo = (cosV, r) => hemisphereAlbedo(cosV, (n, v, l) => ggxSpec(n, v, l, r, 1), 96);

// 다중 산란 보상(Kulla-Conty): 거칠기 r의 E(μ) 표와 평균 Eavg = 2∫E(μ)μ dμ 를 만든다.
export function energyLut(r, size = 32) {
  const E = [];
  for (let i = 0; i < size; i++) E.push(directionalAlbedo((i + 0.5) / size, r));
  let avg = 0;
  for (let i = 0; i < size; i++) avg += 2 * E[i] * ((i + 0.5) / size) / size;
  const at = (mu) => {
    const x = Math.max(0, Math.min(size - 1, mu * size - 0.5));
    const i = Math.min(size - 2, Math.floor(x)), t = x - i;
    return E[i] * (1 - t) + E[i + 1] * t;
  };
  return { r, E, avg, at };
}
// 요철 사이에서 여러 번 튕겨 나오는 빛(잃어버린 1-E를 되돌려 주는 넓은 로브). cosV, cosL: 시선·빛과 법선의 코사인.
export const multiScatter = (lut, cosV, cosL) => (1 - lut.at(cosV)) * (1 - lut.at(cosL)) / (Math.PI * (1 - lut.avg));

// ---------- 클리어 코트 ----------
// 바탕층 반사 위에 투명 코팅 한 겹. 코팅이 반사한 몫(Fc)만큼 바탕에 닿는 빛이 줄어든다.
// base, coat: { rough, f0 }. 반환: BRDF 값 { base, coat, total }.
export function clearCoat(n, v, l, base, coat) {
  const h = norm([v[0] + l[0], v[1] + l[1], v[2] + l[2]]);
  const fc = fresnel(dot(v, h), coat.f0);
  const b = ggxSpec(n, v, l, base.rough, base.f0) * (1 - fc);
  const c = ggxSpec(n, v, l, coat.rough, coat.f0);
  return { base: b, coat: c, total: b + c };
}

// ---------- 쉰 ----------
// 천의 잔털이 비스듬한 빛을 되돌려 보내는 BRDF(Charlie 분포 + Neubelt 가시성). 하프 벡터가 법선과 멀수록(스칠수록) 밝다.
export function sheen(n, v, l, r) {
  const nl = dot(n, l), nv = dot(n, v);
  if (nl <= 0 || nv <= 0) return 0;
  const h = norm([v[0] + l[0], v[1] + l[1], v[2] + l[2]]);
  const nh = dot(n, h), inv = 1 / Math.max(0.07, r * r);
  const D = (2 + inv) * Math.pow(Math.max(0, 1 - nh * nh), inv * 0.5) / (2 * Math.PI);
  const V = 1 / (4 * (nl + nv - nl * nv));
  return D * V;
}

// ---------- 이방성 ----------
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// 결 방향 t를 따라 거칠기 rt, 결을 가로지르는 방향(b = n × t)으로 거칠기 rb인 GGX 분포.
export function ggxAnisoD(n, t, h, rt, rb) {
  const b = cross(n, t);
  const at = rt * rt, ab = rb * rb;
  const x = dot(h, t) / at, y = dot(h, b) / ab, z = dot(h, n);
  const d = x * x + y * y + z * z;
  return 1 / (Math.PI * at * ab * d * d);
}
// 이방성 반사 BRDF(가림 함수는 두 거칠기의 기하 평균으로 근사)
export function anisoSpec(n, t, v, l, rt, rb, f0) {
  const nl = dot(n, l), nv = dot(n, v);
  if (nl <= 0 || nv <= 0) return 0;
  const h = norm([v[0] + l[0], v[1] + l[1], v[2] + l[2]]);
  const r = Math.sqrt(rt * rb);
  return ggxAnisoD(n, t, h, rt, rb) * smithG1(nv, r) * smithG1(nl, r) * fresnel(dot(v, h), f0) / (4 * nl * nv);
}

// ---------- 서브서피스 산란 ----------
export const lambert = (nl) => Math.max(0, nl);
// 감싼 확산광(wrap lighting): 빛이 살 속으로 들어가 퍼진 만큼 명암 경계 너머까지 밝다.
// 빨강은 멀리(w 0.6), 초록은 조금(0.25), 파랑은 거의 안(0.08) 퍼진다. (nl + w)/(1 + w) 로 빛을 정면으로 받는 곳의 밝기는 1로 둔다.
export const SSS_WRAP = [0.6, 0.25, 0.08];
export const sssDiffuse = (nl, wrap = SSS_WRAP) => wrap.map((w) => Math.max(0, nl + w) / (1 + w));

// ---------- 반투명 / 투과 ----------
// 얇은 잎: 뒤에서 온 빛(-n·l > 0)이 두께 thick만큼 흡수되며 앞으로 스며 나온다(베르-람베르트 exp(-σ·두께)).
// 잎의 엽록소는 빨강·파랑을 많이 먹고 초록을 덜 먹는다.
export const LEAF_SIGMA = [0.9, 0.35, 1.6];
export function transmit(n, l, thick, sigma = LEAF_SIGMA) {
  const back = Math.max(0, -dot(n, l));
  if (back === 0) return [0, 0, 0];
  return sigma.map((s) => back * Math.exp(-s * thick));
}

// ---------- 박막 간섭 ----------
// 공기 속 비누막(굴절률 nf, 두께 d nm). 앞면과 뒷면에서 반사된 두 빛이 겹친다.
// 위상차 δ = 4π·nf·d·cosθt / λ, 앞면 반사는 위상이 반 바퀴 뒤집혀 d → 0이면 서로 지운다(검은 막).
// cosI: 막에 들어오는 빛과 법선 사이 각의 코사인. 반환: 반사율(0~1).
export function thinFilm(lam, d, cosI, nf = 1.33) {
  const sinT = Math.sqrt(Math.max(0, 1 - cosI * cosI)) / nf;
  const cosT = Math.sqrt(1 - sinT * sinT);
  const r = (nf - 1) / (nf + 1);
  const c = Math.cos(4 * Math.PI * nf * d * cosT / lam);
  return 2 * r * r * (1 - c) / (1 + r ** 4 - 2 * r * r * c);
}
// 빨강·초록·파랑 대표 파장(610/540/465nm)의 반사율
export const thinFilmRGB = (d, cosI, nf) => [610, 540, 465].map((lam) => thinFilm(lam, d, cosI, nf));

// ---------- 러프니스/메탈니스 워크플로 ----------
// 바탕색 + 메탈니스 지도 값(0~1) → 확산색과 정면 반사율. 금속은 바탕색으로 반사하고 확산이 없다.
export function metalRough(base, metallic) {
  return {
    diffuse: base.map((c) => c * (1 - metallic)),
    f0: base.map((c) => 0.04 * (1 - metallic) + c * metallic),
  };
}

// ---------- 패럴랙스 오클루전 매핑 ----------
// 깊이 지도 depthAt(x, y)(0 = 표면, 1 = 가장 깊음 × scale)를 시선을 따라 걸어 들어가며 처음 닿는 자리 [x, y]를 찾는다.
// (sx, sy): 깊이 1만큼 들어갈 때 자리가 움직이는 양(시선이 비스듬할수록 크다). 마지막 두 걸음 사이는 직선으로 보간한다.
export function pomHit2(depthAt, x0, y0, sx, sy, scale = 1, steps = 48) {
  let prevT = 0, prevGap = depthAt(x0, y0) * scale; // gap = 지도 깊이 - 시선 깊이 (0 이하가 되면 닿음)
  if (prevGap <= 0) return [x0, y0];
  for (let i = 1; i <= steps; i++) {
    const t = (i / steps) * scale;
    const gap = depthAt(x0 + sx * t, y0 + sy * t) * scale - t;
    if (gap <= 0) {
      const tt = prevT + (t - prevT) * prevGap / (prevGap - gap);
      return [x0 + sx * tt, y0 + sy * tt];
    }
    prevT = t; prevGap = gap;
  }
  return [x0 + sx * scale, y0 + sy * scale];
}
// 1차원 단면용
export const pomHit = (depthAt, x0, slope, scale = 1, steps = 48) => pomHit2((x) => depthAt(x), x0, 0, slope, 0, scale, steps)[0];

// ---------- BRDF ----------
// 재질 { albedo, rough, f0 }: 램버트 확산(albedo/π) + GGX 반사. 빛 l에서 와서 시선 v로 나가는 비율.
export function brdf(m, n, v, l) {
  if (dot(n, l) <= 0 || dot(n, v) <= 0) return 0;
  return m.albedo / Math.PI + (m.f0 > 0 ? ggxSpec(n, v, l, m.rough, m.f0) : 0);
}
