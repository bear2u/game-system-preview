// 하늘, 공기 및 물 단위(sky)의 계산. 화면(y 아래로 증가) 좌표를 쓴다.

// ── 굴절 (스넬 법칙: n1 sin t1 = n2 sin t2) ──
export function refractAngle(t1, n1, n2) {
  const s = (n1 * Math.sin(t1)) / n2;
  return Math.abs(s) > 1 ? NaN : Math.asin(s);
}

// 눈(공기)에서 물속 점 p를 볼 때: 실제 빛이 지나는 수면 점 sx를 스넬 법칙으로 찾고,
// 눈이 믿는 직선(눈 → 수면 점)을 p의 수직선까지 늘린 겉보기 점을 돌려준다.
export function apparentPoint(eye, p, surfaceY, n = 1.33) {
  const mis = (sx) => {
    const ax = sx - eye.x, ay = surfaceY - eye.y, wx = p.x - sx, wy = p.y - surfaceY;
    return ax / Math.hypot(ax, ay) - n * (wx / Math.hypot(wx, wy));
  };
  let lo = Math.min(eye.x, p.x), hi = Math.max(eye.x, p.x);
  const up = mis(hi) > mis(lo);
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if ((mis(mid) > 0) === up) hi = mid; else lo = mid;
  }
  const sx = (lo + hi) / 2;
  const ax = sx - eye.x, ay = surfaceY - eye.y;
  const y = Math.abs(ax) < 1e-9 ? surfaceY + (p.y - surfaceY) / n : surfaceY + ((p.x - sx) * ay) / ax;
  return { x: p.x, y, sx };
}

// ── 참여 매질 공통: Beer-Lambert 투과율 T = e^(-σd) (색 채널마다) ──
export function transmittance(sigma, d) {
  return sigma.map((s) => Math.exp(-s * d));
}

// 물속 거리 d만큼 빛이 지나온 물체 색: 남은 빛 + 흩어져 들어온 물빛(1-T)
export function underwater(color, d, sigma, waterColor) {
  const t = transmittance(sigma, d);
  return color.map((c, i) => c * t[i] + waterColor[i] * (1 - t[i]));
}

// ── 대기 산란 (레일리, 평평한 지구 + 높이에 따라 지수로 옅어지는 공기, 한 번 산란) ──
export const WAVELENGTHS = [680, 550, 440]; // 빨강, 초록, 파랑 (nm)

// 지상에서 수직으로 올려다본 광학 두께. 550nm에서 0.097, 파장의 -4제곱에 비례.
export function rayleighTau(lambdaNm) {
  return 0.097 * (550 / lambdaNm) ** 4;
}

// 공기 질량(지평선 쪽으로 볼수록 공기층을 길게 지난다). Kasten-Young 근사, 고도 라디안.
export function airmass(elev) {
  const e = Math.max(elev, -0.03);
  const ed = (e * 180) / Math.PI;
  return 1 / (Math.sin(e) + 0.50572 * (ed + 6.07995) ** -1.6364);
}

// 에어로졸(미 산란): 파장과 거의 무관하고 앞쪽(해 쪽)으로 강하게 흩는다. 헤니-그린스타인 위상 함수.
export const MIE_TAU = 0.02;
const MIE_G = 0.7;
const hg = (cos, g) => (1 - g * g) / (1 + g * g - 2 * g * cos) ** 1.5;

// 시선 고도 ev, 해 고도 es, 시선과 해 사이 각의 cos. 해 세기 1, 채널 [빨,초,파] 선형 값.
// 높이 h에서 산란된 빛은 해에서 h까지 τ(1-x)m_s, h에서 눈까지 τx·m_v 만큼 줄어든다(x: h 아래 공기 비율).
// x로 적분하면 L = Σ P(θ)·τ_산란/τ_전체 · m_v/(m_v-m_s) · (e^{-τ m_s} - e^{-τ m_v}).
export function skyRadiance(ev, es, cosTheta) {
  const mv = airmass(ev), ms = airmass(es);
  const pR = 0.75 * (1 + cosTheta * cosTheta);
  const pM = hg(cosTheta, MIE_G);
  return WAVELENGTHS.map((l) => {
    const tR = rayleighTau(l);
    const tau = tR + MIE_TAU;
    const dm = mv - ms;
    const path = Math.abs(dm) < 1e-6 ? mv * Math.exp(-tau * mv) : (mv / dm) * (Math.exp(-tau * ms) - Math.exp(-tau * mv)) / tau;
    return (pR * tR + pM * MIE_TAU) * path;
  });
}

// 땅에 닿는 햇빛 색 (해 쪽으로 공기층을 지나며 줄어든 만큼)
export function sunColor(es) {
  const m = airmass(es);
  return WAVELENGTHS.map((l) => Math.exp(-(rayleighTau(l) + MIE_TAU) * m));
}

// ── 대기 원근: 거리 d를 지나는 동안 공기가 하늘색을 더한다 ──
export function fogAmount(d, density) {
  return 1 - Math.exp(-density * d);
}

export function applyFog(color, fogColor, f) {
  return color.map((c, i) => c + (fogColor[i] - c) * f);
}

// ── 높이 포그: 밀도 ρ(h) = base·e^(-k·h). 카메라 높이 hc에서 높이 ht 점까지 거리 d의 광학 두께 ──
// 시선이 높이를 고르게 지난다고 보면 ∫ρ ds = base·d·(e^{-k·hc} - e^{-k·ht}) / (k·(ht-hc)).
export function heightFogDepth(hc, ht, d, base, k) {
  const dh = ht - hc;
  if (Math.abs(k * dh) < 1e-6) return base * d * Math.exp(-k * hc);
  return (base * d * (Math.exp(-k * hc) - Math.exp(-k * ht))) / (k * dh);
}

export function fogFromDepth(tau) {
  return 1 - Math.exp(-tau);
}

// ── 갓 레이: 작은 해상도 가림 지도(1 = 막힘). 공기 칸마다 해 (sx, sy) 쪽으로 steps 걸음 걸으며
// 남은 빛(1 - 가림)을 곱한다. 결과는 칸마다 해빛을 받는 정도(0~1). 가림막 칸 자체는 0.
export function godRays(mask, w, h, sx, sy, { steps = 24 } = {}) {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (mask[y * w + x] >= 1) continue;
    let t = 1;
    for (let i = 1; i <= steps && t > 0; i++) {
      const px = Math.round(x + ((sx - x) * i) / steps), py = Math.round(y + ((sy - y) * i) / steps);
      if (px < 0 || py < 0 || px >= w || py >= h) break;
      t *= 1 - mask[py * w + px];
    }
    out[y * w + x] = t;
  }
  return out;
}

// ── 비: 빗방울 이동, 표면에 닿으면 물보라 입자를 만들고 위에서 다시 떨어진다 ──
// 빗방울은 rand만 쓰고 물보라는 난수를 쓰지 않아서, 물보라를 켜도 빗방울 움직임은 같다.
export function stepRain(state, rand, { surfaceAt, top = 0, width = 320, splash = 0, gravity = 0.25 }) {
  for (const p of state.splashes) { p.x += p.vx; p.y += p.vy; p.vy += gravity; p.t++; }
  state.splashes = state.splashes.filter((p) => p.t < p.life);
  for (const d of state.drops) {
    d.x += d.vx; d.y += d.vy;
    const sy = surfaceAt(d.x);
    if (d.y >= sy) {
      for (let k = 0; k < splash; k++) {
        const side = k - (splash - 1) / 2;
        state.splashes.push({ x: d.x, y: sy, vx: side * 0.9 + d.vx * 0.2, vy: -1.6 - (k % 2) * 0.6, t: 0, life: 12 });
      }
      d.x = rand() * (width + 40);
      d.y = top - rand() * 20;
    }
  }
}

// 셔터가 열린 동안(프레임 수) 움직인 거리 = 빗줄기 길이
export function streakLength(v, shutter) {
  return Math.hypot(v.vx, v.vy) * shutter;
}

// ── FFT 바다 (1D 옆모습) ──
const G = 9.81;

// 기수 2 FFT (제자리). inverse면 e^{+i}를 쓰고 나누지 않는다(파 합 그대로).
export function fft(re, im, inverse = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = ((inverse ? 2 : -2) * Math.PI) / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const wr = Math.cos(a * k), wi = Math.sin(a * k);
      const ur = re[i + k], ui = im[i + k];
      const vr = re[i + k + len / 2] * wr - im[i + k + len / 2] * wi;
      const vi = re[i + k + len / 2] * wi + im[i + k + len / 2] * wr;
      re[i + k] = ur + vr; im[i + k] = ui + vi;
      re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
    }
  }
}

// 바람 바다 스펙트럼(필립스 스펙트럼의 1D 단면)에서 파 n/2-1개를 뽑는다. 깊은 물 분산 ω = √(g k).
export function oceanSpectrum({ n = 64, length = 160, seed = 1, wind = 10, maxAmp = 4 }) {
  let s = seed >>> 0;
  const rand = () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0; return s / 4294967296; };
  const L = (wind * wind) / G;
  const waves = [];
  for (let m = 1; m < n / 2; m++) {
    const k = (2 * Math.PI * m) / length;
    const p = Math.exp(-1 / (k * L) ** 2) / k ** 3;
    waves.push({ m, k, omega: Math.sqrt(G * k), amp: Math.sqrt(p), phase: rand() * Math.PI * 2 });
  }
  const top = Math.max(...waves.map((w) => w.amp));
  for (const w of waves) w.amp *= maxAmp / top;
  return waves;
}

// 시간 t의 높이 n점: 계수 H_m = amp/2·e^{i(phase-ωt)}와 켤레를 놓고 역 FFT 한 번.
export function oceanHeights(waves, n, length, t) {
  const re = new Float64Array(n), im = new Float64Array(n);
  for (const w of waves) {
    const a = w.phase - w.omega * t;
    re[w.m] += (w.amp / 2) * Math.cos(a); im[w.m] += (w.amp / 2) * Math.sin(a);
    re[n - w.m] += (w.amp / 2) * Math.cos(a); im[n - w.m] -= (w.amp / 2) * Math.sin(a);
  }
  fft(re, im, true);
  return Array.from(re);
}

// ── 거품: 점마다 수면 경사(앞뒤 점 차이)를 보고, threshold를 넘으면 거품 1, 아니면 decay배로 옅어진다 ──
// 높이 배열은 바다처럼 끝이 처음과 이어져 있다고 본다.
export function slopeAt(h, j, dx) {
  const n = h.length;
  return (h[(j + 1) % n] - h[(j - 1 + n) % n]) / (2 * dx);
}

export function updateFoam(foam, h, dx, { threshold = 0.5, decay = 0.95 } = {}) {
  for (let j = 0; j < h.length; j++) {
    foam[j] = Math.abs(slopeAt(h, j, dx)) > threshold ? 1 : foam[j] * decay;
  }
  return foam;
}

// ── 해안선 젖음: 물 끝(waterEdge)보다 바다 쪽(x가 작은) 모래는 젖음 1, 나머지는 dry씩 마른다 ──
export function updateWetness(wet, xs, waterEdge, dry) {
  for (let i = 0; i < xs.length; i++) wet[i] = xs[i] < waterEdge ? 1 : Math.max(0, +(wet[i] - dry).toFixed(10));
  return wet;
}

// 젖은 모래는 물이 알갱이 사이를 채워 빛을 덜 흩어서 어둡고 채도가 짙다(파랑이 가장 많이 줄어든다).
const WET_DARKEN = [0.4, 0.44, 0.5];
export function sandColor(dry, w) {
  return dry.map((c, i) => Math.round(c * (1 - w * WET_DARKEN[i])));
}

// 참여 매질 한 걸음: 세기 I인 빛이 거리 ds를 지나면 e^{-(σs+σa)ds}만 통과하고,
// 줄어든 빛은 σs:σa 비율로 흩어짐(옆으로 퍼져 매질이 빛나 보임)과 흡수(열로 사라짐)로 나뉜다.
export function mediumStep(I, sigmaS, sigmaA, ds) {
  const ext = sigmaS + sigmaA;
  const transmitted = I * Math.exp(-ext * ds);
  const lost = I - transmitted;
  return { transmitted, scattered: ext ? (lost * sigmaS) / ext : 0, absorbed: ext ? (lost * sigmaA) / ext : 0 };
}

// ── 볼류메트릭 구름: 칸 (x, y)에서 해 방향 dir으로 한 칸씩 걸으며 밀도를 더하고 e^{-σ·합}만큼 해빛을 받는다 ──
export function cloudLight(dens, w, h, x, y, dir, sigma) {
  const len = Math.hypot(dir.x, dir.y);
  const dx = dir.x / len, dy = dir.y / len;
  let sum = 0;
  for (let i = 1; ; i++) {
    const px = Math.round(x + dx * i), py = Math.round(y + dy * i);
    if (px < 0 || py < 0 || px >= w || py >= h) break;
    sum += dens[py * w + px];
  }
  return Math.exp(-sigma * sum);
}

// ── 볼류메트릭 포그(프록셀): 안개를 칸(프록셀)으로 나누고 칸마다 등불에서 들어와 흩어지는 빛을 구한다 ──
// 들어오는 빛 = 밀도 × 세기 / (1 + 거리²/반경²) × (등불까지 막힘 없으면 1, 막히면 0)
export function froxelLight(mask, w, h, lx, ly, { density = 0.5, intensity = 1, radius = 6, steps = 32 } = {}) {
  const vis = godRays(mask, w, h, lx, ly, { steps });
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d2 = (x - lx) ** 2 + (y - ly) ** 2;
    out[y * w + x] = (density * intensity * vis[y * w + x]) / (1 + d2 / (radius * radius));
  }
  return out;
}
