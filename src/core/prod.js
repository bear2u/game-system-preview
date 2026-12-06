// 제작 및 품질 단위(prod)의 핵심 로직. 데모는 이 함수들의 결과를 그린다.
import { rng } from '../engine/draw.js';

// 회귀 이분 탐색: 커밋 0(지난 출시)은 정상, 커밋 n(지금)은 버그. 처음 버그가 생긴 커밋을 찾는다.
export function bisect(n, isBad) {
  let lo = 0, hi = n;
  const checks = [];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    const bad = isBad(mid);
    checks.push({ commit: mid, bad, lo, hi });
    if (bad) hi = mid; else lo = mid;
  }
  return { culprit: hi, checks };
}

// 순차 탐색: 커밋 1부터 하나씩 확인한다.
export function linearSearch(n, isBad) {
  const checks = [];
  for (let i = 1; i <= n; i++) {
    const bad = isBad(i);
    checks.push({ commit: i, bad });
    if (bad) return { culprit: i, checks };
  }
  return { culprit: null, checks };
}

// 커밋 i까지 적용한 빌드 설정 (커밋 번호는 1부터, commits[0]이 커밋 1)
export function buildAt(base, commits, i) {
  let cfg = { ...base };
  for (let k = 0; k < i; k++) {
    const { note, ...patch } = commits[k];
    cfg = { ...cfg, ...patch };
  }
  return cfg;
}

// 빌드로 점프를 실제로 굴려 최고 높이가 턱(ledge px)을 넘는지 본다.
export function jumpApex({ jumpV, gravity }) {
  let y = 0, v = jumpV, apex = 0;
  while (v > 0) { y += v; v -= gravity; apex = Math.max(apex, y); }
  return apex;
}
export const jumpClears = (cfg, ledge) => jumpApex(cfg) >= ledge;

// 킬 스위치: 이벤트 기능이 눈송이를 지우지 않아 메모리가 샌다(버그).
// flagged면 원격 플래그를 매 프레임 읽어 꺼진 기능만 건너뛴다. 아니면 이벤트가 코드에 박혀 있다.
export function createGame({ mem = 30, memMax = 100, leak = 0.5 } = {}) {
  return { alive: true, t: 0, mem, memMax, leak, coins: 0, snow: 0, crashAt: null };
}

export function tickGame(g, flags, { flagged }) {
  if (!g.alive) return g;
  g.coins += 1; // 다른 기능(코인 줍기)은 늘 돈다
  const eventOn = flagged ? !!flags.snowEvent : true;
  if (eventOn) { g.snow += 1; g.mem += g.leak; }
  else if (g.snow) { g.mem -= g.snow * g.leak; g.snow = 0; } // 기능을 끄면 그 기능의 물체를 치운다
  if (g.mem >= g.memMax) { g.alive = false; g.crashAt = g.t; }
  g.t += 1;
  return g;
}

// 텔레메트리/히트맵: 기록된 위치를 격자 칸마다 센다.
export function createHeatmap({ w, h, cell }) {
  const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
  return { w, h, cell, cols, rows, counts: new Array(cols * rows).fill(0), total: 0 };
}

export function addEvent(heat, x, y) {
  if (x < 0 || y < 0 || x >= heat.w || y >= heat.h) return false;
  heat.counts[Math.floor(y / heat.cell) * heat.cols + Math.floor(x / heat.cell)] += 1;
  heat.total += 1;
  return true;
}

export function hottest(heat) {
  let best = 0;
  heat.counts.forEach((c, i) => { if (c > heat.counts[best]) best = i; });
  return { cx: best % heat.cols, cy: Math.floor(best / heat.cols), count: heat.counts[best] };
}

// 가상의 플레이어(규칙 기반)가 용암 방을 건너는 시뮬레이션. 지도 좌표는 300×110.
// 규칙: 70%는 가운데 다리(지름길), 30%는 위쪽으로 돌아간다. 걸음마다 옆으로 조금씩 흔들린다.
export const LAVA_ROOM = {
  heat: { w: 300, h: 110, cell: 10 },
  lava: { x0: 110, x1: 200, y0: 40, y1: 110 },
  bridgeY: 75,
  amp: 0.35, // 옆 흔들림 세기
  bridgeHalf: 7,
  narrow: { x0: 145, x1: 165, half: 2.5 },
  exit: { x: 292, y: 60 },
  routes: {
    bridge: [[100, 75], [210, 75], [292, 60]],
    top: [[100, 16], [210, 16], [292, 60]],
  },
};

export function inLava(room, x, y) {
  const { lava, narrow } = room;
  if (x < lava.x0 || x > lava.x1 || y < lava.y0 || y > lava.y1) return false;
  const half = x >= narrow.x0 && x <= narrow.x1 ? narrow.half : room.bridgeHalf;
  return Math.abs(y - room.bridgeY) > half;
}

export function createWalker(room, rand, id = 0) {
  const route = rand() < 0.7 ? 'bridge' : 'top';
  return { id, x: 4, y: 45 + rand() * 30, speed: 1 + rand() * 0.5, route, wp: 0, drift: 0, state: 'walk' };
}

export function stepWalker(w, room, rand) {
  if (w.state !== 'walk') return w;
  const pts = room.routes[w.route];
  const [tx, ty] = pts[w.wp];
  const dx = tx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy);
  if (d < 2) {
    w.wp += 1;
    if (w.wp >= pts.length) w.state = 'arrived';
    return w;
  }
  w.drift = w.drift * 0.9 + (rand() - 0.5) * room.amp; // 옆으로 흔들림
  const ux = dx / d, uy = dy / d;
  w.x += ux * w.speed - uy * w.drift;
  w.y += uy * w.speed + ux * w.drift;
  if (inLava(room, w.x, w.y)) w.state = 'dead';
  return w;
}

// 플레이어마다 따로 난수를 둔다(seed*1000 + 번호). 데모처럼 여러 명을 섞어 돌려도 결과가 같다.
export const walkerRng = (seed, i) => rng(seed * 1000 + i);

export function runCrowd(room, n, seed) {
  const deaths = [];
  let arrived = 0;
  for (let i = 0; i < n; i++) {
    const rand = walkerRng(seed, i);
    const w = createWalker(room, rand, i);
    for (let t = 0; t < 2000 && w.state === 'walk'; t++) stepWalker(w, room, rand);
    if (w.state === 'dead') deaths.push({ x: w.x, y: w.y });
    else arrived += 1;
  }
  return { deaths, arrived };
}

// 시각적 회귀 테스트: RGBA 픽셀 버퍼를 직접 다룬다(캔버스 없이 Node에서도 돈다).
export function makeImage(w, h, rgb = [0, 0, 0]) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set([rgb[0], rgb[1], rgb[2], 255], i * 4);
  return { w, h, data };
}

export function setPixel(img, x, y, rgb) {
  if (x < 0 || y < 0 || x >= img.w || y >= img.h) return;
  img.data.set([rgb[0], rgb[1], rgb[2], 255], (y * img.w + x) * 4);
}

// 채널 차이의 최댓값이 tol보다 큰 픽셀을 센다. cell 크기 칸마다 묶어 달라진 칸 목록을 낸다.
export function diffImages(a, b, { tol = 0, cell = 8 } = {}) {
  const cols = Math.ceil(a.w / cell);
  const byCell = new Map();
  let changed = 0;
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
    const i = (y * a.w + x) * 4;
    const d = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]));
    if (d <= tol) continue;
    changed += 1;
    const k = Math.floor(y / cell) * cols + Math.floor(x / cell);
    byCell.set(k, (byCell.get(k) || 0) + 1);
  }
  const cells = [...byCell.entries()].sort((p, q) => p[0] - q[0]).map(([k, count]) => ({ cx: k % cols, cy: Math.floor(k / cols), count }));
  return { changed, ratio: changed / (a.w * a.h), cells };
}

// 96×54 게임 화면을 사각형으로 직접 그린다. build 1=기준, 2=드라이버 업데이트(±3 잡음), 3=HUD 배치 버그(+잡음).
export const VR_W = 96, VR_H = 54;
export const VR_EXACT = { tol: 0, threshold: 0, cell: 8 };
export const VR_TUNED = { tol: 8, threshold: 0.005, cell: 8 };
const PAL = { sky: [143, 211, 255], hill: [148, 209, 164], ground: [108, 192, 74], dirt: [138, 90, 59], hero: [62, 99, 221], skin: [255, 214, 170], coin: [255, 178, 36], hp: [229, 72, 77], hpBg: [27, 31, 39], white: [255, 255, 255], trunk: [107, 67, 41], leaf: [48, 164, 108] };

function rect(img, x, y, w, h, rgb) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) setPixel(img, i, j, rgb);
}

export function renderHud(build) {
  const img = makeImage(VR_W, VR_H, PAL.sky);
  rect(img, 0, 34, VR_W, 6, PAL.hill);
  rect(img, 0, 40, VR_W, 3, PAL.ground);
  rect(img, 0, 43, VR_W, 11, PAL.dirt);
  rect(img, 70, 22, 4, 18, PAL.trunk); rect(img, 64, 12, 16, 12, PAL.leaf);
  rect(img, 30, 26, 8, 14, PAL.hero); rect(img, 31, 22, 6, 5, PAL.skin);
  // HUD: 왼쪽 위 코인, 오른쪽 위 체력바
  const hudY = build === 3 ? 12 : 3; // 버그: HUD 기준점을 화면 비율로 잘못 계산해 아래로 밀림
  rect(img, 3, hudY, 6, 6, PAL.coin); rect(img, 11, hudY + 1, 2, 4, PAL.white); rect(img, 14, hudY + 1, 2, 4, PAL.white);
  rect(img, 60, hudY, 33, 6, PAL.hpBg); rect(img, 61, hudY + 1, 24, 4, PAL.hp);
  if (build >= 2) {
    // 드라이버가 바뀌어 모든 픽셀이 0~3 정도 다르게 섞인다(눈에는 같음)
    for (let i = 0; i < VR_W * VR_H; i++) {
      const n = ((i * 7919) % 7) - 3;
      for (let c = 0; c < 3; c++) img.data[i * 4 + c] += n;
    }
  }
  return img;
}

export function visualCheck(base, cur, { tol, threshold, cell }) {
  const d = diffImages(base, cur, { tol, cell });
  return { ...d, pass: d.ratio <= threshold };
}

// 크래시 리포팅: 맨 위 스택 프레임의 함수 이름과 오류 종류로 지문을 만들고(줄·열 번호는 버림) 같은 지문끼리 묶는다.
export const crashSig = (r) => `${r.error} @ ${r.stack[0].replace(/\s*\(.*\)$/, '')}`;

export function groupCrashes(reports) {
  const map = new Map();
  for (const r of reports) {
    const sig = crashSig(r);
    if (!map.has(sig)) map.set(sig, { sig, count: 0, builds: {}, devices: {}, first: r });
    const g = map.get(sig);
    g.count += 1;
    g.builds[r.build] = (g.builds[r.build] || 0) + 1;
    g.devices[r.device] = (g.devices[r.device] || 0) + 1;
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}

// 플레이테스트: 관찰 기록에서 구간마다 막힌 사람 수(retries ≥ stuckAt)를 세어 많이 막힌 순으로.
export function rankStuckZones(obs, stuckAt = 3) {
  const map = new Map();
  for (const o of obs) {
    if (!map.has(o.zone)) map.set(o.zone, { zone: o.zone, stuck: 0, retries: 0 });
    const z = map.get(o.zone);
    z.retries += o.retries;
    if (o.retries >= stuckAt) z.stuck += 1;
  }
  return [...map.values()].sort((a, b) => b.stuck - a.stuck || b.retries - a.retries);
}

// 블라인드 리뷰: 이름을 보면 평가자의 선입견(bias)이 점수에 더해진다. 가리면 결과물 품질만 남는다.
export function reviewScores(entries, { blind, bias = {} }) {
  return entries
    .map((e) => ({ ...e, score: e.quality + (blind ? 0 : bias[e.author] || 0) }))
    .sort((a, b) => b.score - a.score);
}

// 참조 매칭: 화면 평균색이 사진 평균색에 가까워지도록 채널별 게인을 고친다(한 번에 차이의 절반 정도).
export const grade = (rgb, gain) => rgb.map((v, i) => Math.max(0, Math.min(255, v * gain[i])));
export const colorGap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function matchGain(gain, sceneMean, photoMean, k = 0.5) {
  const cur = grade(sceneMean, gain);
  return gain.map((g, i) => g * Math.pow(photoMean[i] / Math.max(1, cur[i]), k));
}

// 룩 개발: 모든 에셋 색에 같은 룩(채도·색조·대비)을 입힌다.
const luma = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
export function applyLook(rgb, { tint, amount, sat, contrast }) {
  const L = luma(rgb);
  return rgb.map((v, i) => {
    let c = L + (v - L) * sat;                       // 채도
    c = c * (1 - amount) + tint[i] * (L / 255) * amount * 1.6; // 색조(밝기는 유지)
    c = 128 + (c - 128) * contrast;                  // 대비
    return Math.round(Math.max(0, Math.min(255, c)));
  });
}

// 색온도 편차: 에셋마다 (빨강 - 파랑)의 표준편차. 클수록 서로 다른 분위기가 섞여 있다.
export function warmSpread(colors) {
  const w = colors.map(([r, , b]) => r - b);
  const m = w.reduce((s, v) => s + v, 0) / w.length;
  return Math.sqrt(w.reduce((s, v) => s + (v - m) ** 2, 0) / w.length);
}
