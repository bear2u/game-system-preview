import * as D from '../src/engine/draw.js';
import { impostorFrame } from '../src/core/perf-b.js';
import { drawHouse3D, HOUSE_TRIS } from '../src/engine/perf-b-house3d.js';
import { card, tag, MUTED } from '../src/engine/perf-b-ui.js';

// 카메라가 마을 주위를 돈다(→ 입력). 가까운 집 2채는 언제나 진짜 3D 모델.
// ON은 먼 집 8채를 미리 8방향에서 찍어 둔 사진(임포스터) 중 가장 가까운 각도로 바꿔 세운다.
const SHOTS = 8, CELL = 26, FAR_SIZE = 15, NEAR_SIZE = 40, HORIZON = 92;
const FAR = Array.from({ length: SHOTS }, (_, i) => 30 + i * 37);
const NEAR = [92, 228];
let atlas = null;

// 사진첩: 집을 SHOTS 방향에서 한 번씩 찍어 둔다 (처음 그릴 때 한 번만)
function getAtlas() {
  if (atlas) return atlas;
  atlas = new OffscreenCanvas(CELL * SHOTS, CELL);
  const c = atlas.getContext('2d');
  for (let k = 0; k < SHOTS; k++) drawHouse3D(c, k * CELL + CELL / 2, CELL - 5, FAR_SIZE, (k * Math.PI * 2) / SHOTS);
  return atlas;
}

export default {
  id: 'perf-impostor',
  keys: ['right'],
  frames: 176,
  variants: [
    { label: 'OFF', sub: '먼 집 8채도 3D 모델로 매번 계산', params: { impostor: false } },
    { label: 'ON', sub: '먼 집은 8방향 사진 중 하나를 세움', params: { impostor: true } },
  ],
  input: (f) => ({ right: f >= 8 && f < 172 }),
  init: () => ({ th: 0.2, k: impostorFrame(0.2, SHOTS) }),
  update(s, inp) {
    if (inp.right) s.th += 0.04;
    s.k = impostorFrame(s.th, SHOTS);
  },
  trace: (s) => ({ deg: Math.round((s.th * 180) / Math.PI) % 360, shot: s.k }),
  draw(ctx, s, { params }) {
    const g = ctx.createLinearGradient(0, 0, 0, HORIZON);
    g.addColorStop(0, D.C.skyTop); g.addColorStop(1, D.C.skyBottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 320, HORIZON);
    ctx.fillStyle = '#a9d99a'; ctx.fillRect(0, HORIZON, 320, 180 - HORIZON);
    ctx.fillStyle = '#93cc84'; ctx.fillRect(0, HORIZON + 30, 320, 180 - HORIZON - 30);
    let tris = 0;
    for (const x of FAR) {
      if (params.impostor) {
        ctx.drawImage(getAtlas(), s.k * CELL, 0, CELL, CELL, x - CELL / 2, HORIZON + 18 - CELL + 5, CELL, CELL);
        ctx.strokeStyle = 'rgba(62,99,221,0.8)'; ctx.setLineDash([2, 2]);
        ctx.strokeRect(x - CELL / 2 + 0.5, HORIZON + 18 - CELL + 5.5, CELL - 1, CELL - 1); ctx.setLineDash([]);
        tris += 2; // 사진 판자 = 사각형 1장
      } else {
        drawHouse3D(ctx, x, HORIZON + 18, FAR_SIZE, s.th);
        tris += HOUSE_TRIS;
      }
    }
    for (const x of NEAR) { drawHouse3D(ctx, x, 168, NEAR_SIZE, s.th); tris += HOUSE_TRIS; }
    // 숫자 카드
    card(ctx, 6, 26, 116, 32);
    D.text(ctx, '이번 프레임 삼각형', 12, 35, { size: 8, color: MUTED });
    D.text(ctx, `${tris}개`, 12, 49, { size: 13, weight: 900, color: params.impostor ? D.C.on : D.C.off });
    D.text(ctx, `모델 1채 ${HOUSE_TRIS}개`, 64, 50, { size: 7, color: MUTED });
    const deg = Math.round(((s.th * 180) / Math.PI) % 360);
    if (params.impostor) {
      // 사진첩과 지금 고른 사진
      const ax = 128, ay = 26;
      card(ctx, ax, ay, SHOTS * CELL * 0.7 + 10, 32);
      ctx.drawImage(getAtlas(), ax + 5, ay + 3, SHOTS * CELL * 0.7, CELL * 0.7);
      ctx.strokeStyle = D.C.info; ctx.lineWidth = 2;
      ctx.strokeRect(ax + 5 + s.k * CELL * 0.7, ay + 3, CELL * 0.7, CELL * 0.7); ctx.lineWidth = 1;
      D.text(ctx, `미리 찍은 사진 ${SHOTS}장 · 지금 ${s.k * 45}° 사진 (실제 ${deg}°)`, ax + 5, ay + 27, { size: 7, color: D.C.info });
    } else {
      D.text(ctx, `보는 각도 ${deg}°`, 128, 42, { size: 9, color: D.C.ink, bg: 'rgba(255,255,255,0.85)' });
    }
    tag(ctx, '삼각형 비용 비교 (시뮬레이션)', 320, 70);
  },
};
