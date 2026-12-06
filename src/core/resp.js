// 반응성 단위의 계산 로직. 데모(브라우저)와 테스트(node)가 함께 쓴다.

// 디바운스: 입력이 멈추고 wait 프레임이 지나면 한 번만 처리한다 (뒤쪽 처리)
export function createDebounce(wait) {
  let last = null;
  return {
    step(frame, pressed) {
      if (pressed) last = frame;
      if (last !== null && frame - last === wait) { last = null; return true; }
      return false;
    },
  };
}

// 스로틀: 처리한 뒤 interval 프레임 동안 들어온 입력은 버린다 (앞쪽 처리)
export function createThrottle(interval) {
  let lastFire = -Infinity;
  return {
    step(frame, pressed) {
      if (!pressed || frame - lastFire < interval) return false;
      lastFire = frame;
      return true;
    },
  };
}

// n 프레임짜리 대기열: 이번 프레임에 넣은 값은 n 프레임 뒤에 나온다
export function createFrameQueue(n) {
  const items = Array(n).fill(null);
  return {
    push(value) {
      items.push(value);
      return items.shift();
    },
  };
}

// 입력 → 게임 로직 → 화면 순서를 흉내 낸 파이프라인.
// pollDelay: 입력을 몇 프레임 늦게 읽는가, hiddenWindup: 동작 앞부분 중 자세가 안 바뀌는 프레임 수,
// displayQueue: 그린 화면이 실제로 보이기까지 기다리는 프레임 수.
// step(pressed)은 지금 화면에 보이는 동작 프레임 번호(없으면 null)를 돌려준다.
export function createInputPipeline({ pollDelay = 0, hiddenWindup = 0, displayQueue = 0, length = 24 }) {
  const input = createFrameQueue(pollDelay);
  const display = createFrameQueue(displayQueue);
  let t = null;
  return {
    step(pressed) {
      if (input.push(pressed)) t = 0;
      else if (t !== null) t = t + 1 < length ? t + 1 : null;
      return display.push(t !== null && t >= hiddenWindup ? t : null);
    },
  };
}

// 누른 뒤 since 프레임째에 무엇이 보이는가. ack: '눌렸다'는 표시, result: 실제 결과.
export function pressFeedback(since, { immediate, resultDelay, ackFrames = 12 }) {
  const result = since >= resultDelay;
  const ack = immediate ? since < ackFrames || result : result;
  return { ack, result };
}

// 목록 화면: 칸마다 도착했는지(loaded)를 받아 무엇을 그릴지 정한다
export function listView(loaded, { skeleton }) {
  if (!skeleton) {
    const all = loaded.every(Boolean);
    return { spinner: !all, slots: loaded.map(() => (all ? 'content' : 'hidden')) };
  }
  return { spinner: false, slots: loaded.map((l) => (l ? 'content' : 'skeleton')) };
}

// 낙관적 UI: 요청하자마자 목록에 넣고(pending), 서버 답이 오면 확정하거나 되돌린다
export function createOptimisticList({ optimistic }) {
  let items = [];
  return {
    get items() { return items; },
    request(id) {
      if (optimistic) items = [...items, { id, status: 'pending' }];
    },
    resolve(id, ok) {
      if (!ok) items = items.filter((i) => i.id !== id);
      else if (items.some((i) => i.id === id)) items = items.map((i) => (i.id === id ? { id, status: 'confirmed' } : i));
      else items = [...items, { id, status: 'confirmed' }];
    },
  };
}

// 데이터 불러오기: start() 뒤 duration 프레임이 지나면 ready
export function createLoader(duration) {
  let done = 0, started = false;
  return {
    start() { started = true; },
    tick() { if (started && done < duration) done++; },
    get started() { return started; },
    get progress() { return done / duration; },
    get ready() { return done >= duration; },
  };
}

// 언제 다음 맵을 불러오기 시작하는가: 프리페칭이면 문에서 radius 안, 아니면 문에 닿았을 때
export function loadTrigger({ x, doorX, radius, prefetch }) {
  return doorX - x <= (prefetch ? radius : 0);
}

// 로딩 은폐: 가리는 연출(cover)이 로딩(load)보다 짧으면 모자란 만큼만 로딩 화면이 보인다
export function loadingScreenFrames({ load, cover }) {
  return Math.max(0, load - cover);
}

// 우아한 성능 저하: 덜 중요한 것부터 끈다 (그림자 → 파티클 → 해상도)
const QUALITY = [
  { shadows: true, particles: true, scale: 1 },
  { shadows: false, particles: true, scale: 1 },
  { shadows: false, particles: false, scale: 1 },
  { shadows: false, particles: false, scale: 0.75 },
];
export const MAX_QUALITY_LEVEL = QUALITY.length - 1;
export function qualityAt(level) {
  return { ...QUALITY[level] };
}

// 프레임 시간이 예산(16.7ms)을 넘으면 한 단계 낮추고, 예산의 low배 아래로 여유가 생기면 한 단계 올린다
export function nextQualityLevel(level, frameMs, { budget = 1000 / 60, low = 0.6 } = {}) {
  if (frameMs > budget) return Math.min(MAX_QUALITY_LEVEL, level + 1);
  if (frameMs < budget * low) return Math.max(0, level - 1);
  return level;
}

// 점진적 향상: 기본 기능(needs 없음)은 항상, 나머지는 기기가 지원할 때만 얹는다.
// 'high-only' 방식은 모든 기능이 다 되는 기기를 전제로 만들어, 하나라도 없으면 실행되지 않는다.
export function buildFor(device, features, strategy) {
  const ok = (f) => !f.needs || device[f.needs];
  if (strategy === 'high-only' && !features.every(ok)) return { runs: false, features: [] };
  return { runs: true, features: features.filter(ok).map((f) => f.name) };
}
