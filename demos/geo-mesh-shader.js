import { ringMeshlets, meshletSurvives, pipelineCounts } from '../src/core/geo.js';
import * as D from '../src/engine/draw.js';
import { card, tag, arrow } from '../src/engine/geo-ui.js';

const VERTS = 64;
const MAIN = { x: 100, y: 96, r: 30 };
const MESHLETS = [
  ...ringMeshlets({ ...MAIN, count: 16, verts: VERTS, id: 0 }),
  ...ringMeshlets({ x: 34, y: 44, r: 13, count: 8, verts: VERTS, id: 1 }),
  ...ringMeshlets({ x: 170, y: 50, r: 13, count: 8, verts: VERTS, id: 2 }),
];
const camAt = (f) => {
  const t = 1.9 + f * 0.012;
  const x = MAIN.x + Math.cos(t) * 74, y = MAIN.y + Math.sin(t) * 66;
  return { x, y, dir: Math.atan2(MAIN.y - y, MAIN.x - x), fov: (64 * Math.PI) / 180 };
};

function box(ctx, x, y, w, title, line, color) {
  ctx.fillStyle = color; D.roundRect(ctx, x, y, w, 34, 5); ctx.fill();
  D.text(ctx, title, x + 6, y + 10, { size: 9, color: D.C.white });
  D.text(ctx, line, x + 6, y + 24, { size: 10, color: D.C.white });
}

export default {
  id: 'geo-mesh-shader',
  frames: 260,
  variants: [
    { label: '개념', color: D.C.off, sub: '기존: 정점을 다 처리한 뒤 버림', params: { meshShader: false } },
    { label: '개념', color: D.C.on, sub: '메시 셰이더: 조각째 먼저 버림', params: { meshShader: true } },
  ],
  init: () => ({}),
  update() {},
  draw(ctx, s, { frame, params }) {
    ctx.fillStyle = '#eef1f5'; ctx.fillRect(0, 0, 320, 180);
    const cam = camAt(frame);
    ctx.fillStyle = 'rgba(255,178,36,0.2)';
    ctx.beginPath(); ctx.moveTo(cam.x, cam.y); ctx.arc(cam.x, cam.y, 240, cam.dir - cam.fov / 2, cam.dir + cam.fov / 2); ctx.closePath(); ctx.fill();
    ctx.lineCap = 'butt';
    for (const m of MESHLETS) {
      const ok = meshletSurvives(m, cam);
      ctx.lineWidth = ok || !params.meshShader ? 6 : 2;
      ctx.strokeStyle = ok ? (params.meshShader ? D.C.on : D.C.accent) : (params.meshShader ? '#b5bdc9' : D.C.off);
      ctx.beginPath(); ctx.arc(m.cx, m.cy, m.R, m.a0 + 0.03, m.a1 - 0.03); ctx.stroke();
    }
    ctx.lineWidth = 1;
    ctx.fillStyle = D.C.ink;
    ctx.save(); ctx.translate(cam.x, cam.y); ctx.rotate(cam.dir + Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(6, 5); ctx.lineTo(-6, 5); ctx.closePath(); ctx.fill(); ctx.restore();
    // 파이프라인
    const c = pipelineCounts(MESHLETS, cam, { meshShader: params.meshShader });
    const X = 206, BW = 108;
    if (params.meshShader) {
      box(ctx, X, 28, BW, '작업(task) 셰이더', `메시릿 ${c.total} → ${c.kept}개`, D.C.info);
      arrow(ctx, X + 54, 63, X + 54, 74, D.C.ink, 2);
      box(ctx, X, 76, BW, '메시 셰이더', `정점 ${c.verts}개 처리`, D.C.on);
    } else {
      box(ctx, X, 28, BW, '정점 셰이더', `정점 ${c.verts}개 처리`, D.C.off);
      arrow(ctx, X + 54, 63, X + 54, 74, D.C.ink, 2);
      box(ctx, X, 76, BW, '그 뒤에 버림', `메시릿 ${c.total - c.kept}개는 헛일`, '#8a5a3b');
    }
    D.text(ctx, params.meshShader ? '초록 = 통과, 회색 = 먼저 버림' : '노랑 = 쓸모, 빨강 = 헛일', X, 124, { size: 8, color: '#4a5568' });
    const pct = Math.round((c.verts / (c.total * VERTS)) * 100);
    card(ctx, `정점 처리 ${c.verts}개 (${pct}%)`, 6, 162, params.meshShader);
    tag(ctx, '개념 · 위에서 본 장면', 320, 172);
  },
};
