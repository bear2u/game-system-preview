import * as D from '../src/engine/draw.js';
import { GROUND, tag, box } from '../src/engine/shadow-scene.js';
import { occlusion, hemisphereDirs, castRay, rectSegs } from '../src/core/shadow.js';

// 방 단면: 왼쪽 벽, 벽에 붙은 선반, 상자, 탁자, 오른쪽 벽
const wallL = { x: 0, y: 20, w: 22, h: GROUND - 20 };
const wallR = { x: 300, y: 20, w: 20, h: GROUND - 20 };
const shelf = { x: 22, y: 100, w: 46, h: 40 };
const crate = { x: 140, y: 116, w: 26, h: 24 };
const top = { x: 210, y: 102, w: 76, h: 6 };
const legs = [{ x: 214, y: 108, w: 4, h: 32 }, { x: 278, y: 108, w: 4, h: 32 }];
const solidsList = [wallL, wallR, shelf, crate, top, ...legs];
const segs = [...solidsList.flatMap(rectSegs), [{ x: -10, y: GROUND }, { x: 330, y: GROUND }]];
const OPTS = { samples: 12, radius: 40 };

// 표면 위 점들 (점, 법선, 띠 그리는 방향)
function surfacePoints() {
  const pts = [];
  const add = (x, y, n) => pts.push({ x, y, n, o: occlusion(x + n.x * 0.5, y + n.y * 0.5, n, segs, OPTS) });
  for (let x = 23; x < 300; x += 2) if (!(x >= shelf.x && x < shelf.x + shelf.w) && !(x >= crate.x && x < crate.x + crate.w)) add(x, GROUND, { x: 0, y: -1 });
  for (let x = shelf.x; x < shelf.x + shelf.w; x += 2) add(x, shelf.y, { x: 0, y: -1 });
  for (let x = crate.x; x < crate.x + crate.w; x += 2) add(x, crate.y, { x: 0, y: -1 });
  for (let y = 24; y < shelf.y; y += 2) add(22, y, { x: 1, y: 0 });
  for (let y = 24; y < GROUND; y += 2) add(300, y, { x: -1, y: 0 });
  for (let y = shelf.y; y < GROUND; y += 2) add(shelf.x + shelf.w, y, { x: 1, y: 0 });
  for (let y = crate.y; y < GROUND; y += 2) { add(crate.x, y, { x: -1, y: 0 }); add(crate.x + crate.w, y, { x: 1, y: 0 }); }
  for (let x = top.x; x < top.x + top.w; x += 2) add(x, top.y + top.h, { x: 0, y: 1 });
  return pts;
}
const PTS = surfacePoints();

export default {
  id: 'shadow-ao',
  keys: [],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '고른 주변광: 구석도 똑같이 밝음', params: { ao: false } },
    { label: 'ON', sub: '앰비언트 오클루전: 가린 만큼 어둡게', params: { ao: true } },
  ],
  init: () => ({ px: 80 }),
  update(s, inp, { frame }) {
    s.px = 70 + Math.round(Math.min(1, frame / 200) * 228);
    // 탐침이 상자·탁자 다리 속으로 들어가지 않게 바로 왼쪽에 세운다
    for (const r of [crate, ...legs]) if (s.px >= r.x - 1 && s.px <= r.x + r.w) s.px = r.x - 2;
  },
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#e9dcc4'; ctx.fillRect(0, 0, 320, GROUND);
    ctx.fillStyle = '#b9895a'; ctx.fillRect(0, GROUND, 320, 40);
    ctx.fillStyle = '#9c7048'; for (let x = 0; x < 320; x += 32) ctx.fillRect(x, GROUND, 1, 40);
    for (const r of solidsList) box(ctx, r, r === crate ? '#a0764c' : r === wallL || r === wallR ? '#cbbfa6' : '#8d6a4b');
    if (params.ao) {
      // 표면에서 빈 공간 쪽으로 12px 띠를 가림 정도만큼 어둡게
      for (const p of PTS) {
        const a = Math.round(p.o * 4) / 4;
        if (a <= 0) continue;
        const nx = p.n.x, ny = p.n.y;
        for (let k = 0; k < 6; k++) {
          ctx.fillStyle = `rgba(40,28,16,${(a * 0.85 * (1 - k / 6)).toFixed(2)})`;
          const x = nx > 0 ? p.x + k * 2 : nx < 0 ? p.x - (k + 1) * 2 : p.x;
          const y = ny > 0 ? p.y + k * 2 : ny < 0 ? p.y - (k + 1) * 2 : p.y;
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }
    // 탐침: 바닥 한 점에서 반원으로 12개 광선
    const p = { x: s.px, y: GROUND - 0.5 };
    let hit = 0;
    for (const d of hemisphereDirs({ x: 0, y: -1 }, OPTS.samples)) {
      const t = castRay(p, d, segs, OPTS.radius);
      const blocked = t !== Infinity;
      if (blocked) hit++;
      const len = blocked ? t : OPTS.radius;
      ctx.strokeStyle = blocked ? D.C.off : D.C.on;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + d.x * len, p.y + d.y * len); ctx.stroke();
    }
    ctx.fillStyle = D.C.ink; ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, 7); ctx.fill();
    const pct = Math.round((hit / OPTS.samples) * 100);
    const msg = params.ao ? `가림 ${hit}/${OPTS.samples} → ${pct}% 어둡게` : `가림 ${hit}/${OPTS.samples}이어도 밝기 그대로`;
    D.text(ctx, msg, 160, 160, { size: 10, color: D.C.white, bg: params.ao ? D.C.on : D.C.off, align: 'center' });
    tag(ctx, '시뮬레이션: 2D 광선 샘플(RTAO 방식)', 30);
  },
};
