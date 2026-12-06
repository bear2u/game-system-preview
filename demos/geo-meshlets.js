import { meshletPlan, inView } from '../src/core/geo.js';
import * as D from '../src/engine/draw.js';
import { card, tag } from '../src/engine/geo-ui.js';

const ROCK = { tris0: 1024, clusters0: 32, e0: 0.1, maxLevel: 4 };
const ROCKS = [
  { x: 150, y: 118, r: 11 }, { x: 196, y: 96, r: 12 }, { x: 120, y: 72, r: 11 }, { x: 230, y: 56, r: 12 },
  { x: 170, y: 40, r: 11 }, { x: 92, y: 36, r: 11 }, { x: 40, y: 104, r: 12 }, { x: 290, y: 120, r: 11 }, { x: 278, y: 30, r: 11 },
];
const camAt = (f) => ({ x: 160, y: 176 - Math.min(1, f / 200) * 46, dir: -Math.PI / 2 + Math.sin(f * 0.03) * 0.35, fov: (70 * Math.PI) / 180, focal: 160 });
const COLORS = [['#8a8f98', '#6c717a'], ['#a78b6d', '#8a7055']];

function rockPath(ctx, o, clusters, k0, k1) {
  const seg = clusters;
  ctx.beginPath(); ctx.moveTo(o.x, o.y);
  for (let k = k0; k <= k1; k++) {
    const a = (k / seg) * Math.PI * 2;
    const rr = o.r * (1 + 0.12 * Math.sin(a * 3 + o.x) + 0.06 * Math.sin(a * 7));
    ctx.lineTo(o.x + Math.cos(a) * rr, o.y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

export default {
  id: 'geo-meshlets',
  frames: 240,
  variants: [
    { label: '개념', color: D.C.off, sub: '바위마다 원본 1024개 전부', params: { virtualized: false } },
    { label: '개념', color: D.C.on, sub: '보이는 조각만, 멀수록 거친 조각', params: { virtualized: true } },
  ],
  init: () => ({}),
  update() {},
  draw(ctx, s, { frame, params }) {
    ctx.fillStyle = '#e3e8df'; ctx.fillRect(0, 0, 320, 180);
    const cam = camAt(frame);
    // 시야 부채꼴
    ctx.fillStyle = 'rgba(255,178,36,0.18)';
    ctx.beginPath(); ctx.moveTo(cam.x, cam.y);
    ctx.arc(cam.x, cam.y, 260, cam.dir - cam.fov / 2, cam.dir + cam.fov / 2); ctx.closePath(); ctx.fill();
    const plan = meshletPlan(ROCKS, cam, { ...ROCK, virtualized: params.virtualized });
    let outside = 0;
    ROCKS.forEach((o, i) => {
      const it = plan.items[i];
      const vis = inView(o, cam);
      if (!vis) outside++;
      if (!it.visible) {
        ctx.setLineDash([2, 2]); ctx.strokeStyle = 'rgba(27,31,39,0.45)';
        ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        return;
      }
      // 클러스터(조각)마다 색을 번갈아 칠한다
      const pal = COLORS[i % 2];
      for (let c = 0; c < it.clusters; c++) {
        rockPath(ctx, o, it.clusters, c, c + 1);
        ctx.fillStyle = vis ? pal[c % 2] : (c % 2 ? '#e09a9a' : '#c97b7b');
        ctx.fill();
      }
      D.text(ctx, it.level === 0 ? `${it.tris}` : `L${it.level} ${it.tris}`, o.x, o.y + o.r + 7, { size: 8, align: 'center', color: vis ? D.C.ink : D.C.off });
    });
    // 카메라
    ctx.fillStyle = D.C.ink;
    ctx.save(); ctx.translate(cam.x, cam.y); ctx.rotate(cam.dir + Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(6, 5); ctx.lineTo(-6, 5); ctx.closePath(); ctx.fill(); ctx.restore();
    card(ctx, `그린 삼각형 ${plan.tris.toLocaleString()}개`, 6, 155, params.virtualized);
    card(ctx, params.virtualized ? `화면 밖 바위 ${outside}개는 건너뜀` : `화면 밖 바위 ${outside}개도 그림(빨강)`, 6, 170, params.virtualized);
    tag(ctx, '개념 · 위에서 본 장면 · 숫자 = 삼각형', 320, 172);
  },
};
