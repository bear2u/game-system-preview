// cam-c 시간 누적 데모(고스팅·모션 벡터·디스오클루전)가 함께 쓰는 작은 해상도 장면.
// 캔버스 없이 typed array만 쓴다(simulate.mjs가 node에서 update를 돌린다).
import { makeFrame, setColor, hash01 } from '../core/cam-c.js';

export const BW = 64, BH = 36, FLOOR = 29;
export const ID = { wall: 0, floor: 1, hero: 2 };

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const PAL = {
  o: hex('#1b1f27'), S: hex('#ffd2a8'), e: hex('#1b1f27'), B: hex('#e5484d'), b: hex('#ffe08a'), L: hex('#3e63dd'),
};
// 주인공 실루엣 (8 x 13). 몸통은 세로 줄무늬라 가로로 움직일 때 번지면 바로 보인다.
const HERO = [
  '..oooo..',
  '.oSSSSo.',
  '.oSeSeo.',
  '.oSSSSo.',
  '..oooo..',
  '.oBbBbo.',
  'oBbBbBbo',
  'oBbBbBbo',
  'oBbBbBbo',
  '.oooooo.',
  '.oL..Lo.',
  '.oL..Lo.',
  '.oo..oo.',
];
export const HERO_W = 8, HERO_H = HERO.length;

const WALL = hex('#5b6f9a'), WALL_D = hex('#4b5d86'), FLOOR_C = hex('#8a5a3b'), FLOOR_D = hex('#6b4329'), GRASS = hex('#6cc04a');

// 배경 색 (벽은 벽돌 줄눈, 바닥은 흙)
function bgColor(x, y) {
  if (y >= FLOOR) return y === FLOOR ? GRASS : ((x + y * 3) % 7 === 0 ? FLOOR_D : FLOOR_C);
  const row = Math.floor(y / 4);
  const joint = y % 4 === 3 || (x + (row % 2) * 4) % 8 === 7;
  return joint ? WALL_D : WALL;
}

// 주인공 왼쪽 위가 (hx, hy)인 정답 프레임. light: 칸마다 곱할 밝기(노이즈 없는 값).
export function sceneFrame(hx, hy = FLOOR - HERO_H) {
  const f = makeFrame(BW, BH);
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
    setColor(f, x, y, bgColor(x, y));
    f.id[y * BW + x] = y >= FLOOR ? ID.floor : ID.wall;
  }
  for (let j = 0; j < HERO_H; j++) for (let i = 0; i < HERO_W; i++) {
    const ch = HERO[j][i];
    const x = hx + i, y = hy + j;
    if (ch === '.' || x < 0 || y < 0 || x >= BW || y >= BH) continue;
    setColor(f, x, y, PAL[ch]);
    f.id[y * BW + x] = ID.hero;
  }
  return f;
}

// 정답에 밝기 노이즈(±amp)를 곱한 '표본 1개짜리' 프레임.
// 칸마다 시작 위상이 다른 황금비 수열이라 한 장은 무작위처럼 보이고, 오래 누적하면 빨리 정답에 붙는다.
export function noisy(truth, frame, amp, seed = 3) {
  const f = makeFrame(truth.w, truth.h);
  f.id.set(truth.id);
  for (let p = 0; p < truth.w * truth.h; p++) {
    const u = (hash01(p % truth.w, (p / truth.w) | 0, 0, seed) + frame * 0.6180339887) % 1;
    const k = 1 + ((u + 1) % 1 * 2 - 1) * amp;
    for (let c = 0; c < 3; c++) f.rgb[p * 3 + c] = truth.rgb[p * 3 + c] * k;
  }
  return f;
}

// 주인공 x: 6에서 48까지 every프레임마다 1칸 → 잠시 멈춤 → 되돌아옴 (정수 칸 이동이라 재투영이 정확하다)
export function heroX(frame, { from = 6, to = 48, start = 20, back = true, every = 2 } = {}) {
  const span = to - from;
  const t = Math.max(0, frame - start);
  const go = Math.floor(t / every);
  if (go <= span) return from + go;
  if (!back) return to;
  const t2 = go - span - 30;
  if (t2 <= 0) return to;
  return Math.max(from, to - t2);
}
