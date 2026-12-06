// 인터페이스 단위 ui-a의 계산 로직. 데모(브라우저)와 테스트(node)가 함께 쓴다.

// 피츠의 법칙 (섀넌 형식): 이동 시간 MT = a + b·log2(D/W + 1)  (ms)
export function fittsTime(distance, width, { a, b }) {
  return a + b * Math.log2(distance / width + 1);
}

// 힉의 법칙: 선택지 n개 중 하나를 고르는 결정 시간 RT = a + b·log2(n + 1)  (ms)
export function hickTime(n, { a, b }) {
  return a + b * Math.log2(n + 1);
}

// 일관성/표준: 화면 3개(인벤토리, 상점, 설정)의 버튼 배치. consistent면 모든 화면에서 B = 닫기
export function cancelScreens(consistent) {
  const std = (name) => ({ name, keys: { B: 'close' }, close: 'B' });
  if (consistent) return [std('인벤토리'), std('상점'), std('설정')];
  return [
    std('인벤토리'),
    { name: '상점', keys: { B: 'buy', Y: 'close' }, close: 'Y' },
    { name: '설정', keys: { B: 'reset', X: 'close' }, close: 'X' },
  ];
}

// 습관대로 key를 눌렀을 때: 닫히면 0ms, 아니면 그 키의 동작(실수)이 일어나고 닫기 버튼을 찾는 시간이 든다
export function cancelOutcome(screen, key, { searchMs }) {
  const action = screen.keys[key] || 'none';
  if (action === 'close') return { action, mistake: false, closeMs: 0 };
  return { action, mistake: action !== 'none', closeMs: searchMs };
}

// 회상보다 인식을: 단축키 칸(slots)에서 need를 쓰는 가상 플레이어.
// showIcons면 칸의 아이콘을 보고 바로 고른다(lookMs). 아니면 기억(memory: 아이템 → 칸 번호)에 기댄다.
export function useItem({ need, slots, showIcons, memory, lookMs, recallMs, helpMs }) {
  const right = slots.indexOf(need);
  if (showIcons) return { presses: [right], mistakes: 0, help: false, ms: lookMs };
  const guess = memory[need];
  if (guess === right) return { presses: [right], mistakes: 0, help: false, ms: recallMs };
  // 잘못 기억했으면 엉뚱한 아이템을 쓰고, 모르면 바로 도움말을 연 뒤 보고 고른다
  if (guess !== undefined) return { presses: [guess, right], mistakes: 1, help: true, ms: recallMs + helpMs + lookMs };
  return { presses: [right], mistakes: 0, help: true, ms: helpMs + lookMs };
}

// 점진적 정보 공개: unlocks(기능 → 열리는 스테이지)에서 지금 스테이지까지 열린 기능만 보인다
export function visibleFeatures(stage, { progressive, unlocks }) {
  return Object.keys(unlocks).filter((k) => !progressive || unlocks[k] <= stage);
}

// 정보 단서: 단서(소리) 세기는 거리 0에서 1, radius에서 0으로 줄어든다
export function cueStrength(dist, radius) {
  return Math.max(0, 1 - dist / radius);
}

// 시각적 계층: WCAG 상대 휘도로 두 색의 대비비를 구한다 (1 ~ 21)
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export function contrastRatio(fg, bg) {
  const [hi, lo] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

// 눈에 띄는 순서: 점수 = 글자/막대 크기(px) × 배경 대비비. 점수가 같으면 읽는 순서(목록 순서)를 지킨다
export function attentionOrder(elements, bg) {
  return elements
    .map((e, i) => ({ ...e, score: e.size * contrastRatio(e.color, bg), i }))
    .sort((a, b) => b.score - a.score || a.i - b.i);
}

// 게슈탈트 근접성: 왼쪽부터 놓인 버튼(x, w)을 사이 간격이 maxGap 이하인 것끼리 한 묶음으로 나눈다
export function groupByGap(items, maxGap) {
  const sorted = [...items].sort((a, b) => a.x - b.x);
  const groups = [];
  for (const it of sorted) {
    const g = groups[groups.length - 1];
    const prev = g && g[g.length - 1];
    if (prev && it.x - (prev.x + prev.w) <= maxGap) g.push(it);
    else groups.push([it]);
  }
  return groups;
}
