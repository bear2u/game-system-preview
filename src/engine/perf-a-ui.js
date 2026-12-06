// perf-a 단위 데모가 같이 쓰는 그리기 도우미 (공용 draw.js 위에 얹는다)
import * as D from './draw.js';
import { VSYNC, shownIndex } from '../core/perf-a.js';

export const MUTED = '#9aa1ae';
export const PAPER = '#eef1f6';

// 시뮬레이션/개념 표시: 오른쪽 위, 배지와 겹치지 않게
export function simTag(ctx, str, y = 30, pw = D.PANEL_W) {
  D.text(ctx, str, pw - 6, y, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.65)', align: 'right' });
}

export function card(ctx, x, y, w, h, fill = 'rgba(255,255,255,0.92)') {
  ctx.fillStyle = fill;
  D.roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
}

export function dashed(ctx, x1, y1, x2, y2, color = D.C.ink, width = 1) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash([4, 3]);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.restore();
}

// 시간축 프레임 그래프. bars: [{ from, to, ms }] — from/to는 새로고침 번호, ms는 막대 높이.
// lines: 기준선 ms 목록 (첫 번째가 예산선, 넘는 막대는 빨강)
// marks: 색이 있는 추가 기준선 [{ ms, color, label, at }] (평균, p99 등). at은 글자 가로 위치(0~1)
export function frameGraph(ctx, { x, y, w, h, bars, now, total, maxMs = 40, lines = [VSYNC], marks = [], title = '프레임 시간' }) {
  card(ctx, x, y, w, h);
  const gx = x + 4, gw = w - 8, base = y + h - 4, gh = h - 14;
  const sx = gw / total;
  const sy = (ms) => base - Math.min(ms, maxMs) / maxMs * gh;
  for (const b of bars) {
    if (b.from >= now) break;
    const x0 = Math.round(gx + b.from * sx);
    const x1 = Math.round(gx + Math.min(b.to, now) * sx);
    ctx.fillStyle = b.color || (b.ms > lines[0] + 1e-6 ? D.C.off : D.C.on);
    ctx.fillRect(x0, sy(b.ms), Math.max(1, x1 - x0), base - sy(b.ms));
    if (b.ms > maxMs) { ctx.fillStyle = D.C.ink; ctx.fillRect(x0, sy(maxMs) - 1, Math.max(1, x1 - x0), 2); }
  }
  for (const ms of lines) {
    dashed(ctx, gx, sy(ms), gx + gw, sy(ms), D.C.ink);
    D.text(ctx, `${ms.toFixed(1)}ms`, gx + gw - 1, sy(ms) - 6, { size: 8, align: 'right', color: D.C.ink });
  }
  for (const m of marks) {
    ctx.fillStyle = m.color; ctx.fillRect(gx, Math.round(sy(m.ms)) - 1, gw, 2);
    D.text(ctx, m.label, gx + gw * (m.at ?? 0.5), sy(m.ms) - 6, { size: 8, color: m.color, align: 'center', bg: 'rgba(255,255,255,0.85)', pad: 1 });
  }
  D.text(ctx, title, gx + 1, y + 7, { size: 8, color: MUTED });
  ctx.fillStyle = 'rgba(27,31,39,0.45)'; ctx.fillRect(gx + now * sx, y + 3, 1, h - 6);
}

// 막대 = 작업 시간: 계산을 시작한 새로고침부터 화면에 나온 새로고침까지
export const costBars = (tl) => tl.map((f) => ({ from: f.start, to: f.shown, ms: f.cost }));
// 막대 = 화면 간격: 앞 그림이 나온 새로고침부터 이 그림이 나온 새로고침까지
export const intervalBars = (tl) => tl.slice(1).map((f, i) => ({ from: tl[i].shown, to: f.shown, ms: (f.shown - tl[i].shown) * VSYNC }));

// 달리는 장면: 화면에 떠 있는 프레임이 계산을 시작한 시각 t(ms)로 주인공 위치를 정한다.
// 같은 프레임이 여러 새로고침 동안 머물면 주인공도 그 자리에 멈춰 있다가 한 번에 건너뛴다.
// back(ctx, ground): 주인공보다 뒤에 그릴 것
export function runScene(ctx, { x, y, w, h, t, assets, speed = 0.1, x0 = 30, back = null }) {
  ctx.fillStyle = '#cdeeff'; ctx.fillRect(x, y, w, h);
  const ground = y + h - 10;
  ctx.fillStyle = D.C.grass; ctx.fillRect(x, ground, w, 10);
  ctx.fillStyle = D.C.grassLight; ctx.fillRect(x, ground, w, 2);
  ctx.fillStyle = '#c7a27c';
  for (let px = x + 20; px < x + w; px += 40) ctx.fillRect(px, ground - 14, 3, 14);
  if (back) back(ctx, ground);
  const span = w - 40;
  const hx = x + 20 + ((x0 - 20 + t * speed) % span + span) % span;
  if (assets.hero) D.sprite(ctx, assets.hero, hx, ground + 1, 30);
  return hx;
}

// 새로고침 r에 새 그림이 나왔는지, 같은 그림을 다시 보여 주는지
export function freshAt(timeline, r) {
  return r > 0 && shownIndex(timeline, r) !== shownIndex(timeline, r - 1);
}

// 표시 등: 새 그림이면 초록 "새 화면", 같은 그림이면 회색 "같은 화면"
export function freshLamp(ctx, x, y, fresh) {
  D.text(ctx, fresh ? '새 화면' : '같은 화면', x, y, { size: 9, color: D.C.white, bg: fresh ? D.C.on : '#6b7280' });
}

// 화면에 떠 있는 프레임의 시뮬레이션 시각(ms)
export function contentTime(timeline, r) {
  const i = shownIndex(timeline, r);
  return i < 0 ? 0 : timeline[i].t;
}

// 새로고침 n번 묶음 동안 화면에 떠 있던 프레임 번호 띠 (n칸이 차면 다음 묶음으로 넘어간다).
// 같은 번호가 이어지면 같은 그림을 다시 보여 준 것.
export function refreshStrip(ctx, x, y, timeline, now, n = 16, cw = 15) {
  D.text(ctx, '새로고침마다 보인 그림 번호', x, y - 7, { size: 8, color: MUTED });
  const first = Math.floor(now / n) * n;
  for (let k = 0; k < n; k++) {
    const r = first + k;
    const i = r > now ? -1 : shownIndex(timeline, r);
    const cx = x + k * cw;
    if (i < 0) { ctx.fillStyle = 'rgba(27,31,39,0.08)'; ctx.fillRect(cx, y, cw - 2, 14); continue; }
    const fresh = freshAt(timeline, r);
    ctx.fillStyle = i % 2 ? '#3e63dd' : '#8e4ec6';
    ctx.globalAlpha = fresh ? 1 : 0.45;
    ctx.fillRect(cx, y, cw - 2, 14);
    ctx.globalAlpha = 1;
    D.text(ctx, String(i % 100), cx + (cw - 2) / 2, y + 7, { size: 8, color: D.C.white, align: 'center' });
  }
}
