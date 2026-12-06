// cam-b 후처리 데모가 함께 쓰는 장면과 픽셀 경로 (공용 엔진은 건드리지 않는다).
// 장면을 오프스크린에 그림 → getImageData → core 함수 → 오프스크린 → drawImage.
// putImageData는 하네스의 이동·자르기를 무시하므로 반드시 drawImage로 옮긴다.
import * as D from './draw.js';

export const W = 320, H = 180, GROUND = 146;

const canvases = new Map();
function off(key, w = W, h = H) {
  if (!canvases.has(key)) {
    const cv = new OffscreenCanvas(w, h);
    canvases.set(key, { cv, c: cv.getContext('2d', { willReadFrequently: true }) });
  }
  return canvases.get(key);
}

// 주인공이 오른쪽으로 걸었다가 돌아온다. 같은 입력이 두 패널에 들어간다.
export const walkInput = (f, a = 10, b = 120, c = 140, d = 250) => ({ right: f >= a && f < b, left: f >= c && f < d });
export function walk(s, inp, speed = 1.8, min = 20, max = 300) {
  if (inp.right) { s.heroX = Math.min(max, s.heroX + speed); s.flip = false; }
  if (inp.left) { s.heroX = Math.max(min, s.heroX - speed); s.flip = true; }
  s.moving = !!(inp.right || inp.left);
}

// 스프라이트 모양 그대로 어두운 남색을 amt만큼 덮은 사본 (캐시)
const dimCache = new Map();
function dim(img, amt) {
  if (!amt) return img;
  const key = img.src + amt;
  if (!dimCache.has(key)) {
    const cv = new OffscreenCanvas(img.width, img.height), c = cv.getContext('2d');
    c.drawImage(img, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = `rgba(8,10,24,${amt})`; c.fillRect(0, 0, img.width, img.height);
    dimCache.set(key, cv);
  }
  return dimCache.get(key);
}

const SKY = {
  day: ['#8fd3ff', '#e8f7ff'],
  night: ['#0b1224', '#1f2d4a'],
  dusk: ['#1a1730', '#3a2a4a'],
};

// mode: day | night | dusk. 기둥(poles)은 가장자리 색 번짐을 보이게 하는 가는 세로선이다.
export function scene(c, assets, s, { mode = 'day', poles = true, sun = false, lamps = false } = {}) {
  const [top, bot] = SKY[mode];
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top); g.addColorStop(1, bot);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (sun) {
    c.fillStyle = '#fff6dc';
    c.beginPath(); c.arc(sun.x, sun.y, sun.r, 0, Math.PI * 2); c.fill();
  }
  const dark = mode !== 'day';
  c.fillStyle = dark ? '#1c2638' : D.C.hillFar;
  c.beginPath(); c.moveTo(0, 120);
  for (let x = 0; x <= W; x += 20) c.lineTo(x, 112 + Math.sin(x * 0.03) * 10);
  c.lineTo(W, H); c.lineTo(0, H); c.fill();
  // 밤·노을에는 스프라이트를 어둡게 그린다 (해와 등불만 밝게 남도록)
  if (assets.tower) D.sprite(c, dim(assets.tower, dark ? 0.6 : 0), 236, GROUND, 92);
  if (assets.tree) D.sprite(c, dim(assets.tree, dark ? 0.6 : 0), 70, GROUND, 74);
  c.fillStyle = dark ? '#2a2230' : D.C.dirt; c.fillRect(0, GROUND, W, H - GROUND);
  c.fillStyle = dark ? '#3c4a3a' : D.C.grass; c.fillRect(0, GROUND, W, 5);
  if (poles) {
    c.fillStyle = dark ? '#e9eef7' : D.C.ink;
    for (const x of [14, 30, 290, 306]) c.fillRect(x, 40, 3, GROUND - 40);
    c.fillRect(10, 56, 300, 2);
  }
  if (lamps) {
    for (const x of lamps) {
      c.fillStyle = '#0e1320'; c.fillRect(x - 1, 70, 3, GROUND - 70);
      c.fillStyle = '#fff3d0'; c.beginPath(); c.arc(x + 0.5, 66, 6, 0, Math.PI * 2); c.fill();
    }
  }
  if (assets.hero) {
    D.sprite(c, dim(assets.hero, dark ? 0.4 : 0), s.heroX, GROUND + 1, 40, { flip: s.flip });
  }
}

// 장면 → 픽셀 버퍼 → fx(buf) → 화면. fx가 null이면 원본 그대로 그린다.
export function postFx(ctx, assets, s, sceneOpts, fx) {
  const src = off('src');
  scene(src.c, assets, s, sceneOpts);
  const id = src.c.getImageData(0, 0, W, H);
  const buf = { w: W, h: H, data: id.data };
  const out = fx ? fx(buf) : buf;
  const dst = off('dst');
  dst.c.putImageData(new ImageData(out.data, W, H), 0, 0);
  ctx.drawImage(dst.cv, 0, 0);
  return out;
}

// 방금 postFx로 만든 화면의 (sx,sy,sw,sh) 영역을 scale배 확대해 (dx,dy)에 그린다.
export function inset(ctx, sx, sy, sw, sh, dx, dy, scale, label) {
  const { cv } = off('dst');
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cv, sx, sy, sw, sh, dx, dy, sw * scale, sh * scale);
  ctx.restore();
  ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2;
  ctx.strokeRect(dx, dy, sw * scale, sh * scale);
  ctx.lineWidth = 1; ctx.strokeRect(sx, sy, sw, sh);
  if (label) D.text(ctx, label, dx + 3, dy + sh * scale + 8, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.72)' });
}

export function tag(ctx, str, pw = W, y = 172) {
  D.text(ctx, str, pw - 6, y, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.72)', align: 'right' });
}
export function card(ctx, str, x, y, color, align = 'left') {
  D.text(ctx, str, x, y, { size: 10, color: D.C.white, bg: color, align });
}
