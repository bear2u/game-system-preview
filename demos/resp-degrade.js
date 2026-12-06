import { qualityAt, nextQualityLevel } from '../src/core/resp.js';
import * as D from '../src/engine/draw.js';
import { card, simTag } from '../src/engine/resp-ui.js';

const GROUND = 150;
const BUDGET = 1000 / 60;
const COOLDOWN = 20; // 품질을 바꾼 뒤 0.33초는 지켜본다
const count = (f) => Math.min(10, 2 + Math.floor(f / 14));
// 가상의 프레임 비용(ms): 기본 5 + 적 하나마다 (그리기 × 해상도² + 그림자 + 파티클)
const cost = (n, q) => 5 + n * (2 * q.scale * q.scale + (q.shadows ? 1.6 : 0) + (q.particles ? 1.3 : 0));
const enemy = (i, f) => ({ x: 30 + ((i * 97) % 260), y: GROUND - Math.abs(Math.sin((f + i * 11) * 0.12)) * 18 });

let off = null;
function scene(ctx, s) {
  const q = s.q;
  ctx.fillStyle = '#cfe9f7'; ctx.fillRect(0, 0, 320, 180);
  ctx.fillStyle = D.C.grass; ctx.fillRect(0, GROUND, 320, 30);
  for (const e of s.shown) {
    if (q.shadows) { ctx.fillStyle = 'rgba(27,31,39,0.3)'; ctx.beginPath(); ctx.ellipse(e.x, GROUND + 2, 12 - (GROUND - e.y) * 0.3, 3, 0, 0, 7); ctx.fill(); }
    // 단색 적 (GIF 용량을 줄이려고 스프라이트 대신 단순한 도형)
    ctx.fillStyle = '#3fae5a'; ctx.beginPath(); ctx.ellipse(e.x, e.y - 9, 13, 10, 0, 0, 7); ctx.fill();
    ctx.fillStyle = D.C.white; ctx.fillRect(e.x - 6, e.y - 14, 4, 5); ctx.fillRect(e.x + 2, e.y - 14, 4, 5);
    ctx.fillStyle = D.C.ink; ctx.fillRect(e.x - 5, e.y - 12, 2, 3); ctx.fillRect(e.x + 3, e.y - 12, 2, 3);
    if (q.particles) {
      ctx.fillStyle = D.C.accent;
      for (let k = 0; k < 3; k++) { const a = s.shownF * 0.15 + k * 2.1; ctx.fillRect(e.x + Math.cos(a) * 15 - 1, e.y - 12 + Math.sin(a) * 8 - 1, 3, 3); }
    }
  }
}

export default {
  id: 'resp-degrade',
  keys: [],
  frames: 180,
  variants: [
    { label: 'OFF', sub: '효과를 끝까지 유지 → 프레임이 뚝뚝', params: { adaptive: false } },
    { label: 'ON', sub: '느려지면 그림자→파티클→해상도 순으로 낮춤', params: { adaptive: true } },
  ],
  init: () => ({ level: 0, q: qualityAt(0), ms: 0, hist: [], shown: [], shownF: 0, hold: 0, fps: 60, since: 99, f: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    const n = count(frame);
    s.ms = cost(n, s.q);
    s.since++;
    if (params.adaptive && s.since >= COOLDOWN) {
      const next = nextQualityLevel(s.level, s.ms);
      if (next !== s.level) { s.level = next; s.q = qualityAt(next); s.since = 0; }
    }
    s.hist.push(s.ms);
    if (s.hist.length > 100) s.hist.shift();
    // 프레임이 예산을 넘으면 화면이 그만큼 늦게 바뀐다 (같은 그림을 여러 프레임 유지)
    if (s.hold <= 0) {
      s.shown = Array.from({ length: n }, (_, i) => enemy(i, frame));
      s.shownF = frame;
      s.hold = Math.max(1, Math.ceil(s.ms / BUDGET));
      s.fps = Math.round(60 / s.hold);
    }
    s.hold--;
  },
  trace: (s) => ({ n: s.shown.length, ms: +s.ms.toFixed(1), level: s.level, fps: s.fps }),
  draw(ctx, s) {
    if (s.q.scale < 1) {
      const w = Math.round(320 * s.q.scale), h = Math.round(180 * s.q.scale);
      off ||= new OffscreenCanvas(w, h);
      const o = off.getContext('2d');
      o.setTransform(s.q.scale, 0, 0, s.q.scale, 0, 0);
      scene(o, s);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(off, 0, 0, w, h, 0, 0, 320, 180);
      ctx.imageSmoothingEnabled = true;
    } else scene(ctx, s);
    // 품질 목록
    card(ctx, 8, 26, 112, 62);
    const rows = [['그림자', s.q.shadows ? '켬' : '끔', s.q.shadows], ['파티클', s.q.particles ? '켬' : '끔', s.q.particles], ['해상도', `${s.q.scale * 100}%`, s.q.scale === 1]];
    rows.forEach(([name, v, on], i) => {
      D.text(ctx, `${i + 1}. ${name}`, 14, 38 + i * 16, { size: 10 });
      D.text(ctx, v, 112, 38 + i * 16, { size: 10, align: 'right', color: on ? D.C.ink : D.C.off });
    });
    // 프레임 시간 그래프
    const gx = 200, gy = 42, gw = 100, gh = 40, top = 60;
    card(ctx, gx - 6, gy - 16, gw + 12, gh + 30);
    D.text(ctx, `${s.ms.toFixed(1)}ms · ${s.fps}fps`, gx, gy - 7, { size: 9, color: s.ms > BUDGET ? D.C.off : D.C.on });
    const by = gy + gh - (BUDGET / top) * gh;
    ctx.strokeStyle = D.C.on; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.moveTo(gx, by); ctx.lineTo(gx + gw, by); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = D.C.info; ctx.lineWidth = 1.5; ctx.beginPath();
    s.hist.forEach((v, i) => { const y = gy + gh - (Math.min(v, top) / top) * gh; i ? ctx.lineTo(gx + i, y) : ctx.moveTo(gx, y); });
    ctx.stroke(); ctx.lineWidth = 1;
    D.text(ctx, '16.7ms', gx + gw, by - 6, { size: 7, color: D.C.on, align: 'right' });
    D.text(ctx, `적 ${s.shown.length}마리`, 160, 100, { size: 10, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'center' });
    simTag(ctx, '프레임 비용은 가상 계산 (시뮬레이션)', 172);
  },
};
