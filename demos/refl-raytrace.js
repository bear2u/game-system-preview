import * as D from '../src/engine/draw.js';
import { traceReflection } from '../src/core/refl.js';
import { tag, card } from '../src/engine/refl-scene.js';

// 큰 세계의 단면. 점선 상자가 카메라 화면이고, 그 위는 화면 밖이다.
const WATER = 124;
const SCREEN = { x0: 4, y0: 46, x1: 316, y1: 178 };
const DIR = { x: 0.42, y: -1 };
const STEP = 2;
const RAYS = [40, 120, 150, 185];
const COLORS = { tower: '#d9534f', tree: '#4f9d3a', gem: '#3e8ef7' };
const SKY = '#b9e2fb', FAIL = '#10131a';

const gemAt = (f) => ({ x: 30 + ((f * 1.1) % 230), y: 26, w: 14, h: 14, name: 'gem' });

function compute(s, frame, rt) {
  const rects = [
    { x: 228, y: WATER - 112, w: 30, h: 112, name: 'tower' },
    { x: 58, y: WATER - 54, w: 48, h: 54, name: 'tree' },
    gemAt(frame),
  ];
  s.rects = rects;
  const opt = rt ? {} : { screen: SCREEN };
  s.cells = [];
  let fail = 0, off = 0;
  for (let x = 0; x < 320; x += STEP) {
    const r = traceReflection({ x: x + STEP / 2, y: WATER }, DIR, rects, opt);
    if (r.offscreen) fail++;
    if (r.hit && r.point.y < SCREEN.y0) off++;
    s.cells.push({ x, color: r.offscreen ? FAIL : r.hit ? COLORS[r.hit.name] : SKY });
  }
  s.failPct = Math.round((fail / s.cells.length) * 100);
  s.offPct = Math.round((off / s.cells.length) * 100);
  s.rays = RAYS.map((x) => ({ o: { x, y: WATER }, r: traceReflection({ x, y: WATER }, DIR, rects, opt) }));
  return s;
}

export default {
  id: 'refl-raytrace',
  keys: [],
  frames: 200,
  variants: [
    { label: 'SSR', color: D.C.info, sub: '화면 안에서만 광선을 따라감', params: { rt: false } },
    { label: 'RT', color: D.C.on, sub: '세계 전체에서 광선을 추적', params: { rt: true } },
  ],
  init: ({ params }) => compute({}, 0, params.rt),
  update(s, inp, { frame, params }) { compute(s, frame, params.rt); },
  draw(ctx, s, { assets, params }) {
    const g = ctx.createLinearGradient(0, 0, 0, WATER);
    g.addColorStop(0, '#6fbdf2'); g.addColorStop(1, '#e8f7ff');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 320, 180);
    const [tower, tree, gem] = s.rects;
    if (assets.tower) D.sprite(ctx, assets.tower, tower.x + tower.w / 2, WATER + 1, tower.h);
    if (assets.tree) D.sprite(ctx, assets.tree, tree.x + tree.w / 2, WATER + 2, tree.h);
    if (assets.gem) D.sprite(ctx, assets.gem, gem.x + gem.w / 2, gem.y + gem.h, gem.h + 2);
    // 물과 물에 비친 색 (칸 = 그 자리에서 쏜 반사 광선의 결과)
    ctx.fillStyle = '#24405c'; ctx.fillRect(0, WATER, 320, 180 - WATER);
    for (const c of s.cells) { ctx.fillStyle = c.color; ctx.fillRect(c.x, WATER + 1, STEP, 14); }
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(0, WATER, 320, 1.5);
    // 화면 밖 띠
    ctx.fillStyle = 'rgba(27,31,39,0.42)'; ctx.fillRect(0, 0, 320, SCREEN.y0);
    ctx.strokeStyle = D.C.white; ctx.setLineDash([5, 3]); ctx.lineWidth = 1.5;
    ctx.strokeRect(SCREEN.x0, SCREEN.y0, SCREEN.x1 - SCREEN.x0, SCREEN.y1 - SCREEN.y0 + 4);
    ctx.setLineDash([]); ctx.lineWidth = 1;
    D.text(ctx, '여기부터 화면 밖', 312, SCREEN.y0 - 8, { size: 8, color: D.C.white, align: 'right' });
    // 반사 광선 몇 개
    for (const { o, r } of s.rays) {
      const end = r.point || { x: o.x + DIR.x * 200, y: o.y + DIR.y * 200 };
      const color = r.offscreen ? D.C.off : r.hit ? D.C.on : '#2f6fb3';
      ctx.strokeStyle = color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(end.x, end.y); ctx.stroke();
      ctx.lineWidth = 1;
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(o.x, o.y, 2.5, 0, 7); ctx.fill();
      if (r.offscreen) {
        ctx.strokeStyle = D.C.off; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(end.x - 4, end.y - 4); ctx.lineTo(end.x + 4, end.y + 4); ctx.moveTo(end.x + 4, end.y - 4); ctx.lineTo(end.x - 4, end.y + 4); ctx.stroke();
        ctx.lineWidth = 1;
      } else if (r.hit) {
        ctx.fillStyle = D.C.on; ctx.beginPath(); ctx.arc(end.x, end.y, 3, 0, 7); ctx.fill();
      }
    }
    if (params.rt) card(ctx, `실패 ${s.failPct}% · 화면 밖 물체(탑 꼭대기·보석)를 맞힘 ${s.offPct}%`, 6, 150, D.C.on);
    else card(ctx, `광선이 화면 위로 나가면 실패(빨강 X) ${s.failPct}%`, 6, 150, D.C.off);
    card(ctx, params.rt ? '물에 비친 색 = 세계에서 실제로 맞힌 것' : '물에 비친 색: 검정 = 정보 없음', 6, 166);
    tag(ctx, '개념', 320, 150);
  },
};
