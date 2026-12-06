import * as D from '../src/engine/draw.js';
import { tessellate, displace, surfaceY } from '../src/core/mat-b.js';

// 바닥 높이 지도: 폭이 다른 돌기 7개. 같은 지도를 OFF는 노멀 맵(명암)으로만, ON은 정점을 실제로 밀어 올린다.
const BASE = 134;
const ROCKS = [[38, 10, 12], [84, 5, 9], [128, 14, 16], [176, 7, 10], [220, 12, 14], [262, 4, 9], [298, 9, 11]];
const height = (x) => Math.max(0, ...ROCKS.map(([c, w, a]) => a * Math.exp(-(((x - c) / w) ** 2))));
const slope = (x) => (height(x + 1) - height(x - 1)) / 2;
const LEVELS = [4, 8, 16, 32, 80];
const levelAt = (f) => LEVELS[Math.min(LEVELS.length - 1, Math.floor(f / 42))];
const heroX = (f) => 16 + Math.min(1, f / 200) * 290;

export default {
  id: 'mat-displacement',
  keys: [],
  frames: 210,
  variants: [
    { label: '개념', color: D.C.off, sub: '노멀 맵만: 명암뿐, 실루엣은 평평', params: { displace: false } },
    { label: '개념', color: D.C.on, sub: '변위+테셀레이션: 정점을 밀어 올림', params: { displace: true } },
  ],
  init: ({ params }) => ({ f: 0, n: params.displace ? LEVELS[0] : 4 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    const n = params.displace ? levelAt(frame) : 4;
    if (n !== s.n) { s.n = n; D.popup(s, `테셀레이션 → ${n}조각`, 230, 70, D.C.ink, 40); }
  },
  draw(ctx, s, { params, assets }) {
    D.background(ctx, { hills: false, pit: false });
    const mesh = params.displace ? displace(tessellate(0, 320, s.n), height) : tessellate(0, 320, s.n);
    const yAt = (x) => BASE - surfaceY(mesh, x);
    // 땅 채우기
    ctx.fillStyle = '#8d8478';
    ctx.beginPath(); ctx.moveTo(0, 180);
    for (const p of mesh) ctx.lineTo(p.x, BASE - p.y);
    ctx.lineTo(320, 180); ctx.fill();
    // 노멀 맵 명암 (두 화면 같음): 왼쪽 위에서 오는 빛
    for (let x = 0; x < 320; x += 2) {
      const sl = slope(x);
      if (Math.abs(sl) < 0.12) continue;
      ctx.fillStyle = sl > 0 ? (sl > 0.8 ? 'rgba(255,244,220,0.9)' : 'rgba(255,240,210,0.6)') : sl < -0.8 ? 'rgba(30,22,18,0.8)' : 'rgba(40,30,25,0.5)';
      const top = Math.round(yAt(x));
      ctx.fillRect(x, top, 2, Math.max(6, Math.min(22, height(x) + 8)));
    }
    // 와이어프레임: 정점과 삼각형 띠
    ctx.strokeStyle = 'rgba(27,31,39,0.45)'; ctx.lineWidth = 1;
    ctx.beginPath();
    mesh.forEach((p, i) => {
      const y = BASE - p.y;
      ctx.moveTo(p.x, y); ctx.lineTo(p.x, 176);
      if (i < mesh.length - 1) { ctx.moveTo(p.x, y); ctx.lineTo(mesh[i + 1].x, 176); }
    });
    ctx.stroke();
    ctx.strokeStyle = D.C.ink; ctx.lineWidth = 1.5;
    ctx.beginPath(); mesh.forEach((p, i) => (i ? ctx.lineTo(p.x, BASE - p.y) : ctx.moveTo(p.x, BASE - p.y))); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.fillStyle = D.C.accent;
    if (mesh.length <= 40) for (const p of mesh) { ctx.beginPath(); ctx.arc(p.x, BASE - p.y, 2.2, 0, 7); ctx.fill(); }
    const hx = heroX(s.f);
    D.sprite(ctx, assets.hero, hx, yAt(hx) + 1, 36);
    const rise = Math.max(...mesh.map((p) => p.y));
    D.text(ctx, `정점 ${mesh.length}개 · 실루엣 최대 높이 ${Math.round(rise)}px`, 8, 34, { size: 10, color: D.C.white, bg: params.displace ? D.C.on : D.C.off });
    D.text(ctx, params.displace ? '발이 실제 돌기를 밟고 넘어감' : '발이 그려진 돌기 위를 미끄러짐', 8, 52, { size: 9, color: D.C.white, bg: D.C.ink });
    D.drawPopups(ctx, s);
  },
};
