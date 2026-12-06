// 성능(perf-c) 데모가 같이 쓰는 그리기 도우미 (공용 draw.js 위에 얹는다)
import * as D from './draw.js';

export const MUTED = '#8b93a7';
export const BUDGET = 1000 / 60;

export function card(ctx, x, y, w, h, fill = 'rgba(255,255,255,0.92)') {
  ctx.fillStyle = fill;
  D.roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
}

// 오른쪽 위 작은 표시 (시뮬레이션, 개념 등). pw는 패널 폭
export function tag(ctx, pw, str, y = 30) {
  D.text(ctx, str, pw - 6, y, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'right' });
}

// 프레임 시간 그래프: 16.7ms 점선과 함께 hist(ms 배열)를 그린다. 위로 넘치면 top에서 자른다.
export function frameGraph(ctx, { x, y, w, h, hist, top = 60, budget = BUDGET, color = D.C.info }) {
  ctx.fillStyle = 'rgba(27,31,39,0.06)';
  ctx.fillRect(x, y, w, h);
  const by = y + h - (budget / top) * h;
  ctx.strokeStyle = D.C.on; ctx.setLineDash([2, 2]);
  ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(x + w, by); ctx.stroke(); ctx.setLineDash([]);
  const n = hist.length, step = w / Math.max(1, n - 1);
  for (let i = 0; i < n; i++) {
    const v = Math.min(hist[i], top);
    ctx.fillStyle = hist[i] > budget ? D.C.off : color;
    const bh = (v / top) * h;
    ctx.fillRect(x + i * step - 0.5, y + h - bh, Math.max(1, step), bh);
  }
  D.text(ctx, '16.7', x + w - 1, by - 5, { size: 7, color: D.C.on, align: 'right' });
}

// 열지도 색 (단계를 나눠 GIF 디더링을 줄인다)
export const HEAT = ['#1b2a4a', '#2d5fb8', '#2fa36b', '#d6c431', '#ef8a2a', '#e5484d', '#ff9ad5'];
