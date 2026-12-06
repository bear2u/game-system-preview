// 인터페이스 단위 ui-b의 계산 로직. 데모(브라우저)와 테스트(node)가 함께 쓴다.

// ── 색각 이상 시뮬레이션 ──
// Machado, Oliveira, Fernandes (2009) "A Physiologically-based Model for Simulation of Color Vision Deficiency",
// 표 1의 제2색맹(deuteranopia) 심각도 1.0 행렬.
// 논문 페이지는 색 공간을 밝히지 않는다. 흔한 구현 관례대로 선형 RGB에 곱한다
// (sRGB 감마를 풀고 곱한 뒤 다시 감마를 씌운다).
export const CVD = {
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
};

const toLinear = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const toSrgb = (l) => {
  l = Math.min(1, Math.max(0, l));
  return Math.round((l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055) * 255);
};

export function simulateCvd(rgb, type = 'deutan') {
  const m = CVD[type];
  const l = rgb.map(toLinear);
  return m.map((r) => toSrgb(r[0] * l[0] + r[1] * l[1] + r[2] * l[2]));
}

// 캔버스 ImageData의 픽셀 배열에 그대로 적용한다 (256단계 표로 감마 변환을 미리 계산).
const LIN = Array.from({ length: 256 }, (_, i) => toLinear(i));
export function simulateCvdPixels(data, type = 'deutan') {
  const m = CVD[type];
  for (let i = 0; i < data.length; i += 4) {
    const r = LIN[data[i]], g = LIN[data[i + 1]], b = LIN[data[i + 2]];
    data[i] = toSrgb(m[0][0] * r + m[0][1] * g + m[0][2] * b);
    data[i + 1] = toSrgb(m[1][0] * r + m[1][1] * g + m[1][2] * b);
    data[i + 2] = toSrgb(m[2][0] * r + m[2][1] * g + m[2][2] * b);
  }
  return data;
}

// ── 키 재설정 ──
export function createBindings(defaults) {
  const map = { ...defaults }; // 행동 → 키
  return {
    remap(action, key) { map[action] = key; },
    keyFor: (action) => map[action],
    actionFor(key) { return Object.keys(map).find((a) => map[a] === key) || null; },
  };
}

// ── 자막: [from, to) 프레임 동안 보이는 대사 ──
export function subtitleAt(cues, frame) {
  return cues.find((c) => frame >= c.from && frame < c.to) || null;
}

// ── 모션 편안함: 설정값(0~1)만큼 흔들림 크기를 줄인다 ──
export function shakeAmplitude(base, comfortScale) {
  return base * Math.max(0, Math.min(1, comfortScale));
}

// ── 현지화 ──
// measure(text) → px 폭. 테스트는 가짜 측정 함수, 데모는 ctx.measureText를 넣는다.
export function labelOverflow(label, measure, width, pad) {
  return Math.max(0, Math.ceil(measure(label) + pad * 2 - width));
}

// 세로 메뉴의 버튼 폭을 가장 긴 글자에 맞춘다 (최소 폭 아래로는 줄이지 않는다)
export function fitButtonWidth(labels, measure, { pad, minW }) {
  return Math.max(minW, Math.ceil(Math.max(...labels.map(measure)) + pad * 2));
}

// 지역별 날짜 순서 (Intl 결과는 환경마다 다를 수 있어 표로 고정)
const DATE_FORMAT = {
  ko: ({ y, m, d }) => `${y}. ${m}. ${d}.`,
  en: ({ y, m, d }) => `${m}/${d}/${y}`,
  de: ({ y, m, d }) => `${d}.${m}.${y}`,
};
export const formatDate = (date, locale) => DATE_FORMAT[locale](date);

// ── 안전 영역/오버스캔 ──
// 가장자리에서 pct만큼 안쪽 사각형 (오버스캔으로 잘리는 부분도 같은 식으로 계산한다)
export function safeRect(w, h, pct) {
  const mx = Math.round(w * pct), my = Math.round(h * pct);
  return { x: mx, y: my, w: w - mx * 2, h: h - my * 2 };
}

// 요소 넓이 중 rect 안에 들어 있는 비율 (0~1)
export function visibleFraction(e, r) {
  const ix = Math.max(0, Math.min(e.x + e.w, r.x + r.w) - Math.max(e.x, r.x));
  const iy = Math.max(0, Math.min(e.y + e.h, r.y + r.h) - Math.max(e.y, r.y));
  return (ix * iy) / (e.w * e.h);
}

// ── 원거리 가독성 ──
// WCAG 2.x 상대 휘도와 명암비 (1~21)
const luminance = (rgb) => {
  const [r, g, b] = rgb.map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export function contrastRatio(fg, bg) {
  const a = luminance(fg), b = luminance(bg);
  return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100;
}

// 글자 높이(px)가 거리 distM에서 눈에 차지하는 각도 (분, ′)
export function textArcmin(px, tv, distM) {
  const h = (px / tv.px) * tv.heightM;
  return 2 * Math.atan(h / 2 / distM) * (180 / Math.PI) * 60;
}

// 기준: 글자 높이 16′ 이상(인간공학에서 흔히 쓰는 최소 글자 크기 값으로 가정), 명암비 4.5:1 이상(WCAG AA 본문)
export const MIN_ARCMIN = 16;
export const MIN_CONTRAST = 4.5;
export function legibility(style, tv, distM) {
  const arcmin = textArcmin(style.px, tv, distM);
  const contrast = contrastRatio(style.fg, style.bg);
  return { arcmin, contrast, sizeOk: arcmin >= MIN_ARCMIN, contrastOk: contrast >= MIN_CONTRAST, ok: arcmin >= MIN_ARCMIN && contrast >= MIN_CONTRAST };
}

// ── 포커스 상태/컨트롤러 탐색 ──
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const gap = (a0, a1, b0, b1) => Math.max(0, b0 - a1, a0 - b1); // 두 구간 사이 거리 (겹치면 0)

// 공간 탐색: 누른 방향 쪽(지금 버튼의 그 쪽 가장자리 너머)에 있는 버튼 중 가장 가까운 것.
// 옆으로 어긋난 거리는 2배로 친다. 점수가 같으면 목록에서 앞선 버튼.
export function spatialNext(buttons, idx, dir) {
  const [dx, dy] = DIRS[dir];
  const a = buttons[idx];
  let best = idx, bestScore = Infinity;
  buttons.forEach((b, i) => {
    if (i === idx) return;
    const along = dx > 0 ? b.x - (a.x + a.w) : dx < 0 ? a.x - (b.x + b.w) : dy > 0 ? b.y - (a.y + a.h) : a.y - (b.y + b.h);
    if (along < 0) return;
    const side = dx ? gap(a.y, a.y + a.h, b.y, b.y + b.h) : gap(a.x, a.x + a.w, b.x, b.x + b.w);
    const score = along + side * 2;
    if (score < bestScore) { bestScore = score; best = i; }
  });
  return best;
}

// 목록 순서 탐색: 방향과 상관없이 ↓/→는 다음, ↑/←는 이전 (끝에서 멈춘다)
export function listNext(n, idx, dir) {
  const step = dir === 'down' || dir === 'right' ? 1 : -1;
  return Math.max(0, Math.min(n - 1, idx + step));
}

// ── 상황별 안내 ──
// 어떤 상황(context)에 처음 들어가면 그 상황의 안내를 duration 프레임 동안 보여 준다.
// 상황을 벗어나면 바로 숨기고, 한 번 보여 준 안내는 다시 띄우지 않는다.
export function createContextHints(table, { duration }) {
  const shown = new Set();
  let current = null, left = 0;
  return {
    step(context) {
      if (current && (current !== context || left <= 0)) current = null;
      if (!current && table[context] && !shown.has(context)) { shown.add(context); current = context; left = duration; }
      if (!current) return null;
      left--;
      return table[current];
    },
  };
}

// ── 길 찾기 ──
// 가상의 플레이어: 갈림길에 표지판(signs[node] = 다음 노드)이 있으면 따르고,
// 없으면 아직 안 가 본 길을 목록 순서대로 고르며, 막다른 길이면 왔던 길로 되돌아간다(깊이 우선).
export function exploreRoute(graph, start, goal, signs) {
  const walk = [start];
  const visited = new Set([start]);
  const stack = [start];
  while (stack.length && stack.at(-1) !== goal) {
    const here = stack.at(-1);
    const signed = signs[here];
    const next = signed && !visited.has(signed) ? signed : graph[here].to.find((n) => !visited.has(n));
    if (next) { visited.add(next); stack.push(next); walk.push(next); }
    else { stack.pop(); if (stack.length) walk.push(stack.at(-1)); }
  }
  return walk;
}

export function routeLength(graph, walk) {
  let len = 0;
  for (let i = 1; i < walk.length; i++) {
    const a = graph[walk[i - 1]], b = graph[walk[i]];
    len += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return len;
}

// 들어갔다가 되돌아 나온 막다른 길 수 (연결이 하나뿐인 목표가 아닌 노드)
export function deadEnds(graph, walk, goal) {
  return new Set(walk.filter((n) => n !== goal && graph[n].to.length === 1 && n !== walk[0])).size;
}

// ── 미니맵/나침반 ──
// 화면 좌표(위가 북쪽)에서 a → b 방향. 북 0°, 동 90°, 시계 방향.
export function bearing(a, b) {
  const deg = (Math.atan2(b.x - a.x, -(b.y - a.y)) * 180) / Math.PI;
  return Math.round(((deg % 360) + 360) % 360 * 1000) / 1000;
}

// 나침반 띠: 바라보는 방향(heading)이 가운데, 좌우로 fov/2까지 보인다. 밖이면 가장자리에 붙인다.
export function compassX(target, heading, width, fov) {
  const rel = ((((target - heading) % 360) + 540) % 360) - 180;
  const half = fov / 2;
  const clamped = Math.abs(rel) > half;
  const r = Math.max(-half, Math.min(half, rel));
  return { x: Math.round(width / 2 + (r / half) * (width / 2)), clamped };
}

// 월드 좌표 → 미니맵 사각형 안 좌표 (비율 그대로 축소)
export function worldToMinimap(p, world, rect) {
  return { x: Math.round(rect.x + (p.x / world.w) * rect.w), y: Math.round(rect.y + (p.y / world.h) * rect.h) };
}

// ── 웨이포인트/마커 ──
// cam: 화면 왼쪽 위의 월드 좌표. 목표가 화면(margin 안쪽) 안이면 그 위에,
// 밖이면 화면 중심에서 목표 쪽으로 그은 선이 가장자리(margin 안쪽)에 닿는 곳에 둔다.
export function projectMarker(target, cam, view, margin) {
  const sx = target.x - cam.x, sy = target.y - cam.y;
  const cx = view.w / 2, cy = view.h / 2;
  const angle = Math.atan2(sy - cy, sx - cx);
  if (sx >= margin && sx <= view.w - margin && sy >= margin && sy <= view.h - margin) return { x: sx, y: sy, onScreen: true, angle };
  const dx = sx - cx, dy = sy - cy;
  const t = Math.min(dx ? (cx - margin) / Math.abs(dx) : Infinity, dy ? (cy - margin) / Math.abs(dy) : Infinity);
  return { x: Math.round(cx + dx * t), y: Math.round(cy + dy * t), onScreen: false, angle };
}

export function metersLabel(a, b, pxPerMeter) {
  return `${Math.round(Math.hypot(b.x - a.x, b.y - a.y) / pxPerMeter)}m`;
}
