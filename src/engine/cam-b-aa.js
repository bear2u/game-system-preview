// cam-b 안티앨리어싱 데모 공용: 작은 해상도 장면(해석적 도형)과 확대 그리기.
// 모듈 최상위와 장면 함수는 캔버스를 쓰지 않는다 (simulate가 Node에서 import한다).
import * as D from './draw.js';

// 지붕(기울어진 삼각형) + 가는 전선 + 가는 울타리 기둥. pan만큼 왼쪽으로 흐른다 (카메라가 오른쪽으로 이동).
export function fenceScene(pan = 0, { posts = true, wires = 3, roof = true } = {}) {
  return (x0, y) => {
    const x = x0 + pan;
    if (roof) {
      // 지붕: 꼭짓점 (22,8), 밑변 y=30, 좌우 (4,30)~(40,30)
      const rx = ((x % 64) + 64) % 64;
      if (y < 30 && y > 8 && y > 8 + Math.abs(rx - 22) * (22 / 18)) return true;
      if (y >= 30 && y < 40 && rx > 8 && rx < 36) return true;
    }
    for (let k = 0; k < wires; k++) {
      if (Math.abs(y - (6 + k * 5 + x * 0.12)) < 0.22) return true;
    }
    if (posts) {
      const px = ((x % 9) + 9) % 9;
      if (y > 33 && Math.abs(px - 4.5) < 0.3) return true;
    }
    return false;
  };
}

// 상자처럼 기울어진 마름모 (TAA 데모의 움직이는 물체)
export function diamond(cx, cy, r) {
  return (x, y) => Math.abs(x - cx) + Math.abs(y - cy) * 1.4 < r;
}
export const union = (...fs) => (x, y) => fs.some((f) => f(x, y));

// 0..1 덮임 값을 bg→fg 색으로 칠해 scale배 확대해 그린다 (최근접, 흐림 없음)
const cvs = new Map();
export function blitCov(ctx, buf, w, h, x, y, scale, bg = [214, 236, 250], fg = [27, 31, 39]) {
  const key = `${w}x${h}`;
  if (!cvs.has(key)) { const cv = new OffscreenCanvas(w, h); cvs.set(key, { cv, c: cv.getContext('2d') }); }
  const { cv, c } = cvs.get(key);
  const img = c.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const v = buf[i];
    img.data[i * 4] = bg[0] + (fg[0] - bg[0]) * v;
    img.data[i * 4 + 1] = bg[1] + (fg[1] - bg[1]) * v;
    img.data[i * 4 + 2] = bg[2] + (fg[2] - bg[2]) * v;
    img.data[i * 4 + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cv, x, y, w * scale, h * scale);
  ctx.restore();
}

export function tag(ctx, str, pw, y = 172) {
  D.text(ctx, str, pw - 6, y, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.72)', align: 'right' });
}
export function card(ctx, str, x, y, color, align = 'left') {
  D.text(ctx, str, x, y, { size: 10, color: D.C.white, bg: color, align });
}
