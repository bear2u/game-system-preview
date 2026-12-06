// 성능(perf-b) 데모가 같이 쓰는 그리기 도우미 (공용 draw.js 위에 얹는다)
import * as D from './draw.js';

export const MUTED = '#6b7280';
export const MAP_BG = '#e9f1e4';

// 흰 카드 배경
export function card(ctx, x, y, w, h, fill = 'rgba(255,255,255,0.92)') {
  ctx.fillStyle = fill;
  D.roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
}

// 패널 오른쪽 아래 표시 (패널 폭 기준으로 붙인다)
export function tag(ctx, str, pw = 320, y = 172) {
  D.text(ctx, str, pw - 6, y, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.72)', align: 'right' });
}

// 위에서 본 지도 바탕 (움직이지 않는 단색)
export function mapGround(ctx, x = 0, y = 0, w = 320, h = 180) {
  ctx.fillStyle = MAP_BG;
  ctx.fillRect(x, y, w, h);
}

// 위에서 본 카메라: 점 + 바라보는 방향 삼각형
export function cameraIcon(ctx, x, y, dir = 0, color = D.C.ink) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(dir);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-5, -6); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = D.C.white;
  ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, 7); ctx.fill();
  ctx.restore();
}

// 프레임 시간 그래프: hist(ms 배열)의 마지막 slots개를 막대로. 예산을 넘은 막대는 빨강.
export function frameGraph(ctx, x, y, w, h, hist, { top = 160, budget = 1000 / 60, slots = 100 } = {}) {
  card(ctx, x - 4, y - 4, w + 8, h + 8);
  const bw = w / slots;
  hist.slice(-slots).forEach((v, i) => {
    const hh = Math.max(1, (Math.min(v, top) / top) * h);
    ctx.fillStyle = v > budget + 0.5 ? D.C.off : D.C.info;
    ctx.fillRect(x + i * bw, y + h - hh, Math.max(1, bw), hh);
  });
  const by = Math.round(y + h - (budget / top) * h) + 0.5;
  ctx.strokeStyle = D.C.on; ctx.setLineDash([2, 2]);
  ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(x + w, by); ctx.stroke(); ctx.setLineDash([]);
}
