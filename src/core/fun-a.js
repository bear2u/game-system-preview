// 재미와 동기(fun-a) 단위의 계산 로직. 데모(브라우저)와 테스트(node)가 함께 쓴다.
// 난수는 밖에서 rand()로 넘겨받는다 (엔진을 불러오지 않는다).

// ---------- 가변 보상 ----------
export const FIXED_REWARD = { kind: '골드', amount: 10, value: 10 };

// 가변 보상표: 종류와 양이 다르고(보석 1개 = 10골드), 기대값(가치 평균)은 고정 보상과 같은 10골드
export const REWARD_TABLE = [
  { kind: '골드', amount: 5, value: 5, weight: 50 },
  { kind: '골드', amount: 10, value: 10, weight: 30 },
  { kind: '보석', amount: 2, value: 20, weight: 15 },
  { kind: '보석', amount: 3, value: 30, weight: 5 },
];

export function expectedValue(table) {
  const total = table.reduce((a, e) => a + e.weight, 0);
  return table.reduce((a, e) => a + (e.value * e.weight) / total, 0);
}

export function pickWeighted(table, r) {
  const total = table.reduce((a, e) => a + e.weight, 0);
  let x = r * total;
  for (const e of table) { if (x < e.weight) return e; x -= e.weight; }
  return table.at(-1);
}

// 상자 하나: open()마다 보상 하나를 돌려준다
export function createRewardBox({ variable, rand }) {
  return {
    open() {
      if (!variable) return { ...FIXED_REWARD };
      const { kind, amount, value } = pickWeighted(REWARD_TABLE, rand());
      return { kind, amount, value };
    },
  };
}

// ---------- 코어 루프 ----------
// 탐험 → 전투 → 획득 → 강화를 한 바퀴로 도는 고리. closed=false면 강화 단계가 없어
// 얻은 보석이 쌓이기만 하고 공격력은 그대로다. 적 체력은 바퀴마다 2씩 오른다.
export const LOOP_PHASES = ['탐험', '전투', '획득', '강화'];
export const enemyHpForLap = (lap) => 3 + 2 * (lap - 1);

export function createCoreLoop({ closed, explore = 24, hitFrames = 8, loot = 12, upgrade = 12 }) {
  const s = {
    lap: 1, power: 1, gems: 0, phase: '탐험', t: 0, hitsDone: 0, enemyHp: enemyHpForLap(1),
    lapsDone: 0, hitsLog: [], lapStart: 0, lapFrames: [], frame: 0, event: null,
  };
  s.hitsNeeded = () => Math.ceil(enemyHpForLap(s.lap) / s.power);
  const go = (phase) => { s.phase = phase; s.t = 0; };
  s.step = () => {
    s.frame++; s.t++; s.event = null;
    if (s.phase === '탐험' && s.t >= explore) { go('전투'); s.hitsDone = 0; s.enemyHp = enemyHpForLap(s.lap); }
    else if (s.phase === '전투' && s.t % hitFrames === 0) {
      s.hitsDone++; s.enemyHp = Math.max(0, s.enemyHp - s.power); s.event = 'hit';
      if (s.enemyHp === 0) { s.hitsLog.push(s.hitsDone); go('획득'); }
    } else if (s.phase === '획득' && s.t >= loot) {
      s.gems++; s.event = 'loot';
      if (closed) go('강화'); else endLap();
    } else if (s.phase === '강화' && s.t >= upgrade) {
      s.gems--; s.power++; s.event = 'upgrade';
      endLap();
    }
  };
  function endLap() {
    s.lapFrames.push(s.frame - s.lapStart);
    s.lapStart = s.frame;
    s.lapsDone++; s.lap++;
    go('탐험');
  }
  return s;
}

// ---------- 메타 루프 ----------
// 한 판: 층마다 층 번호만큼 체력이 깎이고, 체력이 0이 되는 층에서 끝난다.
export const BASE_HP = 6;
export const ARMOR_HP = 3;
export const ARMOR_COST = 3;
export const AREAS = [{ name: '숲', from: 1 }, { name: '동굴', from: 4 }, { name: '성', from: 6 }];
export const areaOf = (floor) => AREAS.filter((a) => floor >= a.from).at(-1).name;

export function runDepth(maxHp) {
  let hp = maxHp;
  for (let floor = 1; ; floor++) {
    hp -= floor;
    if (hp <= 0) return floor;
  }
}

// 여러 판을 잇는다. meta=true면 판 사이 캠프에서 보석으로 갑옷을 사고(영구), 다음 지역을 고른다.
export function playRuns({ meta, runs }) {
  let armor = 0, bank = 0;
  const out = [];
  for (let i = 0; i < runs; i++) {
    const maxHp = BASE_HP + armor * ARMOR_HP;
    const depth = runDepth(maxHp);
    const r = { run: i + 1, maxHp, armor, depth, coins: depth };
    if (meta) {
      bank += depth;
      const buy = Math.floor(bank / ARMOR_COST);
      armor += buy; bank -= buy * ARMOR_COST;
      Object.assign(r, { bought: buy, armorAfter: armor, nextArea: areaOf(depth + 1) });
    }
    out.push(r);
  }
  return out;
}

// ---------- 시스템 기반 설계 ----------
// 스크립트 방식: 설계자가 물체 하나와 원소 하나를 짝지어 장면을 하나씩 만든다.
export const SCRIPTED = [{ id: '장벽', element: '불', result: '탄다' }];

// 시스템 방식: 물체 이름이 아니라 재질과 원소의 짝으로 규칙을 정한다. 처음 보는 물체도 재질만 맞으면 반응한다.
export const MATERIAL_RULES = [
  { material: '나무', element: '불', result: '탄다' },
  { material: '불', element: '물', result: '꺼진다' },
  { material: '물', element: '전기', result: '감전' },
];

export function applyElement(target, element, { systemic }) {
  const hit = systemic
    ? MATERIAL_RULES.find((r) => r.material === target.material && r.element === element)
    : SCRIPTED.find((e) => e.id === target.id && e.element === element);
  return hit ? { result: hit.result } : null;
}

// ---------- 창발성 ----------
// 규칙 세 개: ① 불은 옆 풀 칸으로 번진다 ② 슬라임은 가까운 불을 피해 반대쪽으로 도망간다
// ③ 발판 끝을 넘으면 떨어진다. interact=false면 불과 슬라임 규칙이 서로의 상태를 모른다.
export function createEmergenceWorld({ interact, n = 18, cellW = 10, x0 = 60, spreadEvery = 6, burnFor = 36, ledgeX = 250, slimeX = 200, fleeRange = 34, fleeSpeed = 1.4 } = {}) {
  const w = {
    cells: Array.from({ length: n }, (_, i) => ({ x: x0 + i * cellW + cellW / 2, state: 'grass', t: 0 })),
    slime: { x: slimeX, y: 0, vy: 0, hp: 3, alive: true, fell: false },
    fired: new Set(), frame: 0,
  };
  w.ignite = (i) => { const c = w.cells[i]; if (c && c.state === 'grass') { c.state = 'fire'; c.t = 0; } };
  w.step = () => {
    w.frame++;
    const burning = w.cells.filter((c) => c.state === 'fire');
    for (const c of burning) c.t++;
    if (w.frame % spreadEvery === 0) {
      w.cells.forEach((c, i) => {
        if (c.state === 'fire' && burning.includes(c)) for (const j of [i - 1, i + 1]) if (w.cells[j]?.state === 'grass') { w.ignite(j); w.fired.add(1); }
      });
    }
    for (const c of burning) if (c.t >= burnFor) c.state = 'ash';
    const sl = w.slime;
    if (!sl.alive) return;
    if (interact && sl.y === 0) {
      const near = w.cells.filter((c) => c.state === 'fire' && Math.abs(c.x - sl.x) < fleeRange);
      if (near.length) {
        const fx = near.reduce((a, c) => a + c.x, 0) / near.length;
        sl.x += fx <= sl.x ? fleeSpeed : -fleeSpeed;
        w.fired.add(2);
      }
    }
    if (sl.x > ledgeX || sl.y > 0) {
      sl.vy += 0.35; sl.y += sl.vy; w.fired.add(3);
      if (sl.y > 60) { sl.alive = false; sl.fell = true; }
    }
  };
  return w;
}

// ---------- 어포던스 ----------
// 가상 플레이어가 물체 앞에서 해 볼 행동 순서. 모양에 사용법이 드러나지 않으면 늘 같은 순서로 하나씩 해 본다.
export const DEFAULT_TRY = ['밀기', '오르기', '누르기'];

// 모양이 사용법을 보여 주면(손잡이 홈 → 오르기, 볼록한 버튼 → 누르기) 그 행동부터 해 본다.
export function guessActions(obj, shapeShown) {
  if (!shapeShown) return [...DEFAULT_TRY];
  return [obj.use, ...DEFAULT_TRY.filter((a) => a !== obj.use)];
}

// ---------- 시그널 ----------
// 가상 플레이어가 물건을 조사하는 순서: 신호가 없으면 가까운 것부터 하나씩.
// 상호작용할 수 있는 물건이 빛나면(signal) 그것부터 간다.
export function visitOrder(props, fromX, signal) {
  const glow = (p) => (signal && p.interactive ? 0 : 1);
  return [...props].sort((a, b) => glow(a) - glow(b) || Math.abs(a.x - fromX) - Math.abs(b.x - fromX));
}

// ---------- 발견 가능성/비밀 ----------
// 가상 플레이어마다 주의력(0~1)이 다르다. 단서의 세기 hint(0: 없음, 1: 훤히 보임)
export function playerAttention(n, rand) {
  return Array.from({ length: n }, () => rand());
}

// 주의력이 (1 - 단서 세기) 이상인 플레이어만 알아챈다. 돌려주는 값은 알아챈 플레이어 번호 목록.
export function secretFinders(attention, hint) {
  return attention.map((a, i) => (a >= 1 - hint ? i : -1)).filter((i) => i >= 0);
}

// ---------- 몰입 상태 ----------
// 실력과 난이도가 FLOW_BAND 안으로 맞으면 몰입, 난이도가 훨씬 높으면 불안, 훨씬 낮으면 지루함.
export const FLOW_BAND = 1.5;
export function flowZone(skill, challenge) {
  if (challenge - skill > FLOW_BAND) return '불안';
  if (skill - challenge > FLOW_BAND) return '지루함';
  return '몰입';
}

// ---------- 내재적 동기 vs 외재적 동기 ----------
// 하고 싶은 마음 = 내재(하는 것 자체의 재미) + 외재(보상). 기준 이상이면 계속한다.
export const PLAY_THRESHOLD = 1;
export const motivation = ({ intrinsic, extrinsic }, rewardsOn) => intrinsic + (rewardsOn ? extrinsic : 0);
export function keepsPlaying(p, rewardsOn) {
  return motivation(p, rewardsOn) >= PLAY_THRESHOLD;
}

// ---------- 숙련도 곡선 ----------
// n번째 시도(0부터)의 성공 확률: 초반에 빠르게 오르고 0.95 근처에서 더디게 오른다
export const masteryCurve = (n) => 0.95 - 0.8 * Math.exp(-n / 6);

// 시도 결과(true/false)를 size개씩 묶어 구간별 성공률을 낸다 (마지막 덜 찬 구간도 그때까지의 비율)
export function segmentRates(results, size) {
  const out = [];
  for (let i = 0; i < results.length; i += size) {
    const seg = results.slice(i, i + size);
    out.push(seg.filter(Boolean).length / seg.length);
  }
  return out;
}
