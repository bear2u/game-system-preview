// 오디오 단위(audio)의 핵심 계산. 소리는 GIF에 담기지 않으므로 데모는 이 값으로 그래프를 그린다.

export const SPEED_OF_SOUND = 343;

// 도플러: 음원 속도 중 듣는 사람 쪽 성분 v_r(다가오면 +)으로 f' = f·c/(c − v_r)
export function dopplerFreq(f, srcPos, srcVel, listener, c = SPEED_OF_SOUND) {
  const dx = listener.x - srcPos.x, dy = listener.y - srcPos.y;
  const d = Math.hypot(dx, dy) || 1;
  const vr = (srcVel.x * dx + srcVel.y * dy) / d;
  return (f * c) / (c - vr);
}

// 주파수 기록으로 파형을 만든다. 위상을 누적하므로 주파수가 바뀌어도 끊기지 않는다.
export function waveFromFreqs(freqs, dt, phase0 = -Math.PI / 2) {
  let phase = phase0;
  return freqs.map((f) => { phase += 2 * Math.PI * f * dt; return Math.sin(phase); });
}

// 공간 오디오(HRTF): 방위각 az(도) 0=앞, +90=오른쪽, 180=뒤.
const rad = (deg) => (deg * Math.PI) / 180;
export const HEAD_RADIUS = 0.0875;

// 도달 시간차(ITD, 초). 양수면 오른쪽 귀가 먼저 듣는다. 뒤쪽은 옆 각도(asin(sin az))로 접는다.
export function itdSeconds(azDeg, r = HEAD_RADIUS, c = SPEED_OF_SOUND) {
  const lat = Math.asin(Math.sin(rad(azDeg)));
  return (r / c) * (lat + Math.sin(lat));
}

// 음원 방향 → 두 귀 출력. mode 'pan': 좌우 음량만(등전력 패닝), 앞뒤 구분 없음.
// mode 'hrtf': 머리 그림자 음량차(ILD 최대 15dB) + 도달 시간차(ITD) + 귓바퀴가 뒤쪽 고음을 깎는 단서(최대 −10dB).
export const MAX_ILD_DB = 15, BACK_HIGH_CUT_DB = 10;
export function spatialize(azDeg, mode) {
  const side = Math.sin(rad(azDeg));
  if (mode === 'pan') {
    const a = ((side + 1) * Math.PI) / 4;
    return { L: Math.cos(a), R: Math.sin(a), itd: 0, highDb: 0 };
  }
  const ild = MAX_ILD_DB * side;
  const quiet = 10 ** (-Math.abs(ild) / 20);
  return {
    L: ild > 0 ? quiet : 1,
    R: ild < 0 ? quiet : 1,
    itd: itdSeconds(azDeg),
    highDb: -BACK_HIGH_CUT_DB * Math.max(0, -Math.cos(rad(azDeg))),
  };
}

// 오클루전/옵스트럭션 (위에서 본 2D). 벽은 축 정렬 사각형 {x,y,w,h}.
// 선분 a→b가 사각형을 지나는가 (Liang–Barsky)
export function segmentHitsRect(a, b, r) {
  let t0 = 0, t1 = 1;
  const dx = b.x - a.x, dy = b.y - a.y;
  const clip = (p, q) => {
    if (p === 0) return q >= 0;
    const t = q / p;
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
    else { if (t < t0) return false; if (t < t1) t1 = t; }
    return true;
  };
  return clip(-dx, a.x - r.x) && clip(dx, r.x + r.w - a.x) && clip(-dy, a.y - r.y) && clip(dy, r.y + r.h - a.y) && t0 <= t1;
}

const blockedBy = (a, b, walls) => walls.filter((w) => segmentHitsRect(a, b, w));

// 결과: state 'clear' | 'obstruction'(직접 경로만 막히고 문틈으로 샘) | 'occlusion'(전부 막힘), gain(진폭 배수), cutoff(Hz)
export const OCCLUSION = {
  clear: { gain: 1, cutoff: 20000 },
  obstruction: { gain: 0.5, cutoff: 2000 }, // −6dB, 2kHz 위가 깎임
  occlusion: { gain: 0.15, cutoff: 500 }, // −16.5dB, 500Hz 위가 깎임 (완전히 끊기지는 않음)
};
const center = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
export function occlude(src, lis, walls, doors, doorClosed) {
  const solid = doorClosed ? [...walls, ...doors] : walls;
  const hits = blockedBy(src, lis, solid);
  if (!hits.length) return { state: 'clear', ...OCCLUSION.clear, hits };
  const via = doorClosed ? null : doors.map(center).find((g) => !blockedBy(src, g, walls).length && !blockedBy(g, lis, walls).length);
  if (via) return { state: 'obstruction', ...OCCLUSION.obstruction, hits, via };
  return { state: 'occlusion', ...OCCLUSION.occlusion, hits };
}

// 2차 저역 통과 필터의 크기 응답 |H(f)| = 1/sqrt(1+(f/fc)^4): fc 위의 고음이 깎인다
export function lowpassGain(f, cutoff) {
  return 1 / Math.sqrt(1 + (f / cutoff) ** 4);
}

// 리버브: 사빈 식 RT60 = 0.161·V/(S·α). 방 치수는 m, α는 평균 흡음률(0~1).
export function sabineRT60({ w, d, h }, alpha) {
  const V = w * d * h, S = 2 * (w * d + w * h + d * h);
  return (0.161 * V) / (S * alpha);
}

// 임펄스 응답 포락선(진폭): t=RT60에서 10^(−60/20)=0.001
export function irEnvelope(t, rt60) {
  return 10 ** ((-3 * t) / rt60);
}

// 사운드 우선순위/보이스 제한: 동시에 울릴 수 있는 칸(voice)이 max개인 믹서.
// mode 'first-come': 꽉 차면 새 소리를 버린다. mode 'priority': 가장 약한 소리(우선순위 → 음량 → 먼저 시작한 순)와 비교해 이기면 뺏는다.
export function createMixer(max, mode) {
  return { max, mode, voices: [], stats: { played: 0, rejected: 0, stolen: 0 }, log: [] };
}

export function requestVoice(m, sound, now) {
  const v = { ...sound, start: now, end: now + sound.dur };
  if (m.voices.length < m.max) {
    m.voices.push(v); m.stats.played++;
    return { result: 'played' };
  }
  if (m.mode === 'priority') {
    const weakest = [...m.voices].sort(weaker)[0];
    if (weaker(weakest, v) < 0) {
      m.voices.splice(m.voices.indexOf(weakest), 1);
      m.voices.push(v); m.stats.played++; m.stats.stolen++;
      return { result: 'stole', victim: weakest };
    }
  }
  m.stats.rejected++;
  return { result: 'rejected' };
}

// 정렬 비교: 음수면 a가 더 약하다 (우선순위 낮음 → 음량 작음 → 먼저 시작함 → id 순)
function weaker(a, b) {
  return a.priority - b.priority || a.volume - b.volume || a.start - b.start || String(a.id).localeCompare(String(b.id));
}

// 끝난 소리(end ≤ now)의 칸을 반납한다
export function tickMixer(m, now) {
  m.voices = m.voices.filter((v) => v.end > now);
}

// 전투 장면의 소리 요청 목록 (데모와 테스트가 함께 쓴다). 종류별 우선순위·음량·길이(프레임).
export const SOUND_TYPES = {
  대사: { priority: 100, vol: [1, 1], dur: [80, 80] },
  경고음: { priority: 90, vol: [0.9, 0.9], dur: [90, 90] },
  폭발: { priority: 60, vol: [0.6, 1], dur: [40, 60] },
  총소리: { priority: 40, vol: [0.3, 1], dur: [14, 24] },
  발소리: { priority: 20, vol: [0.1, 0.5], dur: [10, 16] },
  파편: { priority: 10, vol: [0.05, 0.3], dur: [30, 50] },
};
const RANDOM_MIX = [['총소리', 0.4], ['파편', 0.3], ['발소리', 0.2], ['폭발', 0.1]];
export const SPECIAL = [{ frame: 100, type: '경고음' }, { frame: 124, type: '대사' }];

export function battleRequests(rand, frames = 230) {
  const out = [];
  let n = 0;
  const make = (type, frame, id) => {
    const t = SOUND_TYPES[type];
    const lerp = ([a, b]) => a + (b - a) * rand();
    return { frame, sound: { id: id || `${type}${n++}`, type, name: type, priority: t.priority, volume: lerp(t.vol), dur: Math.round(lerp(t.dur)) } };
  };
  for (let f = 0; f < frames; f++) {
    const rate = f < 30 ? 0.6 : 2.4;
    const k = Math.floor(rate + rand());
    for (let i = 0; i < k; i++) {
      let u = rand(), type = RANDOM_MIX[0][0];
      for (const [t, p] of RANDOM_MIX) { if (u < p) { type = t; break; } u -= p; }
      out.push(make(type, f));
    }
    for (const s of SPECIAL) if (s.frame === f) out.push(make(s.type, f, s.type));
  }
  return out;
}

// 요청 목록을 프레임마다 돌린다. outcome[id]: 'rejected' | 'cut'(도중에 뺏김) | 'playing' | 'played-to-end' (경고음·대사만 기록)
export function runMixer(reqs, max, mode, frames = 230) {
  const m = createMixer(max, mode);
  const outcome = {};
  const watched = new Set(SPECIAL.map((s) => s.type));
  const history = [];
  let peakDemand = 0;
  for (let f = 0; f < frames; f++) {
    tickMixer(m, f);
    for (const { sound } of reqs.filter((r) => r.frame === f)) {
      const r = requestVoice(m, sound, f);
      if (watched.has(sound.id)) outcome[sound.id] = r.result === 'rejected' ? 'rejected' : 'playing';
      if (watched.has(sound.id) && r.victim) outcome[`${sound.id}:뺏은 칸`] = r.victim.type;
      if (r.victim && watched.has(r.victim.id)) outcome[r.victim.id] = 'cut';
    }
    for (const id of watched) if (outcome[id] === 'playing' && !m.voices.some((v) => v.id === id)) outcome[id] = 'played-to-end';
    const demand = reqs.filter((r) => r.frame <= f && r.frame + r.sound.dur > f).length;
    peakDemand = Math.max(peakDemand, demand);
    history.push({ voices: m.voices.map((v) => ({ id: v.id, type: v.type, volume: v.volume })), demand, stats: { ...m.stats }, outcome: { ...outcome } });
  }
  for (const id of watched) if (outcome[id] === 'playing' && !m.voices.some((v) => v.id === id && v.end > frames)) outcome[id] = 'played-to-end';
  return { history, outcome, peakDemand, stats: m.stats };
}

// 무작위 변형: 피치는 ±semis 반음 안에서(배수 2^(st/12)), 음량은 ±db 안에서 고르게 뽑는다.
export function varyPlayback(rand, { semis, db }) {
  const st = (rand() * 2 - 1) * semis || 0;
  const g = (rand() * 2 - 1) * db || 0;
  return { semis: st, pitch: 2 ** (st / 12), gainDb: g };
}

// 오디오 LOD: 듣는 사람과의 거리로 음원마다 단계를 정한다.
// 비용(믹싱 부담): 온전 3, 단순 1, 묶음 하나 1, 끔 0. off면 LOD 없이 모두 온전.
export const LOD_COST = { full: 3, simple: 1, cluster: 1 };
export function audioLod(sources, lis, { near, mid, far, cell, off = false }) {
  const tiers = sources.map((s) => {
    if (off) return 'full';
    const d = Math.hypot(s.x - lis.x, s.y - lis.y);
    return d < near ? 'full' : d < mid ? 'simple' : d < far ? 'cluster' : 'culled';
  });
  const counts = { full: 0, simple: 0, cluster: 0, culled: 0 };
  for (const t of tiers) counts[t]++;
  const cells = new Map();
  sources.forEach((s, i) => {
    if (tiers[i] !== 'cluster') return;
    const key = `${Math.floor(s.x / cell)},${Math.floor(s.y / cell)}`;
    const c = cells.get(key) || { x: 0, y: 0, n: 0, members: [] };
    c.x += s.x; c.y += s.y; c.n++; c.members.push(i);
    cells.set(key, c);
  });
  const clusters = [...cells.values()].map((c) => ({ x: c.x / c.n, y: c.y / c.n, n: c.n, members: c.members }));
  const voices = counts.full + counts.simple + clusters.length;
  const cost = LOD_COST.full * counts.full + LOD_COST.simple * counts.simple + LOD_COST.cluster * clusters.length;
  return { tiers, counts, clusters, voices, cost };
}

// 앰비언스: 한 번 소리(새 울음 등)를 min~max 프레임 사이 무작위 간격으로 배치한다
export function oneShotTimes(rand, { min, max, until, start = 0 }) {
  const out = [];
  for (let t = start + Math.round(min + rand() * (max - min)); t < until; t += Math.round(min + rand() * (max - min))) out.push(t);
  return out;
}

// 층 하나의 음량(0~1). bed: base ± depth로 천천히 숨쉬듯 변함. shots: 시작 순간 peak에서 e^(−Δt/decay)로 줄어듦.
export function layerLevel(t, layer) {
  if (layer.kind === 'bed') return layer.base + layer.depth * Math.sin((2 * Math.PI * t) / layer.period);
  let v = 0;
  for (const t0 of layer.times) if (t >= t0) v = Math.max(v, layer.peak * Math.exp(-(t - t0) / layer.decay));
  return v;
}

// 섞인 음량: 층 음량을 더하고 1로 자른다
export function mixLevel(t, layers) {
  return Math.min(1, layers.reduce((a, l) => a + layerLevel(t, l), 0));
}

// 음량이 threshold보다 작은 시간 비율
export function silenceFraction(levels, threshold) {
  return levels.filter((v) => v < threshold).length / levels.length;
}

// 적응형 음악: 스템마다 켜지는 강도. 패드는 항상.
export const STEMS = [{ name: '패드', on: 0 }, { name: '퍼커션', on: 0.3 }, { name: '베이스', on: 0.5 }, { name: '브라스', on: 0.75 }];
export function stemTargets(intensity) {
  return STEMS.map((s) => intensity >= s.on);
}

// 강도 변화는 마디 경계(frame % bar === 0)에서만 반영하고, 스템 음량은 fade 프레임에 걸쳐 0↔1로 옮긴다.
export function createMusic() {
  return { gains: STEMS.map((s, i) => (i === 0 ? 1 : 0)), targets: STEMS.map((s, i) => i === 0) };
}
export function stepMusic(m, intensity, frame, { bar, fade }) {
  if (frame % bar === 0) m.targets = stemTargets(intensity);
  m.gains = m.gains.map((g, i) => {
    const goal = m.targets[i] ? 1 : 0;
    const next = goal > g ? Math.min(goal, g + 1 / fade) : Math.max(goal, g - 1 / fade);
    return Math.abs(next - goal) < 1e-9 ? goal : next; // 부동소수 누적 오차로 0.999…에 멈추지 않게
  });
  return m;
}
