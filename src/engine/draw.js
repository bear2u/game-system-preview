// 캔버스 그리기 도우미. 모든 데모가 같은 화면 톤을 쓰도록 한곳에 모은다.
export const PANEL_W = 320;
export const PANEL_H = 180;
export const FONT = '"Apple SD Gothic Neo", "Pretendard", "Noto Sans KR", sans-serif';

export const C = {
  skyTop: '#8fd3ff', skyBottom: '#e8f7ff', hillFar: '#b9e3c6', hillNear: '#94d1a4',
  dirt: '#8a5a3b', dirtDark: '#6b4329', grass: '#6cc04a', grassLight: '#93dc6a',
  ink: '#1b1f27', white: '#ffffff', off: '#e5484d', on: '#30a46c', accent: '#ffb224',
  info: '#3e63dd', trail: 'rgba(27,31,39,0.35)',
};

export function background(ctx, { hills = true, pit = true } = {}) {
  const g = ctx.createLinearGradient(0, 0, 0, PANEL_H);
  g.addColorStop(0, C.skyTop);
  g.addColorStop(1, C.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, PANEL_W, PANEL_H);
  if (!hills) return;
  ctx.fillStyle = C.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, 120);
  for (let x = 0; x <= PANEL_W; x += 20) ctx.lineTo(x, 112 + Math.sin(x * 0.03) * 10);
  ctx.lineTo(PANEL_W, PANEL_H); ctx.lineTo(0, PANEL_H); ctx.fill();
  ctx.fillStyle = C.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, 135);
  for (let x = 0; x <= PANEL_W; x += 20) ctx.lineTo(x, 130 + Math.sin(x * 0.05 + 1) * 6);
  ctx.lineTo(PANEL_W, PANEL_H); ctx.lineTo(0, PANEL_H); ctx.fill();
  if (pit) {
    const pg = ctx.createLinearGradient(0, 146, 0, PANEL_H);
    pg.addColorStop(0, '#3d4f63'); pg.addColorStop(1, '#141a22');
    ctx.fillStyle = pg;
    ctx.fillRect(0, 146, PANEL_W, PANEL_H - 146);
  }
}

export function solids(ctx, list) {
  for (const s of list) {
    ctx.fillStyle = C.dirt;
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = C.dirtDark;
    for (let x = s.x + 6; x < s.x + s.w - 4; x += 14) ctx.fillRect(x, s.y + 12 + ((x / 14) % 2) * 8, 4, 3);
    ctx.fillStyle = C.grass;
    ctx.fillRect(s.x, s.y, s.w, Math.min(6, s.h));
    ctx.fillStyle = C.grassLight;
    ctx.fillRect(s.x, s.y, s.w, 2);
  }
}

const tintCache = new WeakMap();
function tinted(img, color) {
  let byColor = tintCache.get(img);
  if (!byColor) { byColor = new Map(); tintCache.set(img, byColor); }
  if (byColor.has(color)) return byColor.get(color);
  const cv = new OffscreenCanvas(img.width, img.height);
  const c = cv.getContext('2d');
  c.drawImage(img, 0, 0);
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = color;
  c.fillRect(0, 0, img.width, img.height);
  byColor.set(color, cv);
  return cv;
}

// (cx, feetY) 를 발 밑 중앙 기준점으로 스프라이트를 그린다.
export function sprite(ctx, img, cx, feetY, height, o = {}) {
  const { flip = false, sx = 1, sy = 1, rot = 0, flash = 0, alpha = 1, pivot = 'feet' } = o;
  const w = (img.width * height) / img.height;
  ctx.save();
  ctx.globalAlpha = alpha;
  const py = pivot === 'center' ? feetY - height / 2 : feetY;
  ctx.translate(cx, py);
  ctx.rotate(rot);
  ctx.scale((flip ? -1 : 1) * sx, sy);
  const top = pivot === 'center' ? -height / 2 : -height;
  ctx.drawImage(img, -w / 2, top, w, height);
  if (flash > 0) {
    ctx.globalAlpha = alpha * flash;
    ctx.drawImage(tinted(img, '#ffffff'), -w / 2, top, w, height);
  }
  ctx.restore();
}

export function text(ctx, str, x, y, o = {}) {
  const { size = 11, color = C.ink, align = 'left', bg = null, weight = 700, pad = 3, alpha = 1 } = o;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (bg) {
    const w = ctx.measureText(str).width;
    const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    ctx.fillStyle = bg;
    roundRect(ctx, left - pad - 1, y - size / 2 - pad + 1, w + pad * 2 + 2, size + pad * 2 - 2, 4);
    ctx.fill();
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y + 1);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(27,31,39,0.55)';
  roundRect(ctx, x - 1, y - 1, w + 2, h + 2, 3); ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y, Math.max(0, Math.min(1, frac)) * w, h, 2); ctx.fill();
  if (label) text(ctx, label, x + w + 4, y + h / 2, { size: 9, color: C.ink });
}

export function badge(ctx, variant) {
  const on = variant.label === 'ON';
  text(ctx, variant.label, 8, 12, { size: 11, color: C.white, bg: variant.color || (on ? C.on : C.off), weight: 800 });
  if (variant.sub) text(ctx, variant.sub, 38, 12, { size: 10, color: C.white, bg: 'rgba(27,31,39,0.7)' });
}

// 화면에 잠깐 떠오르는 말풍선
export function popup(state, str, x, y, color = C.ink, life = 50) {
  (state.popups ||= []).push({ str, x, y, color, t: 0, life });
}

export function drawPopups(ctx, state) {
  for (const p of state.popups || []) {
    const k = p.t / p.life;
    text(ctx, p.str, p.x, p.y - k * 14, { size: 10, color: C.white, bg: p.color, align: 'center', alpha: k > 0.8 ? (1 - k) * 5 : 1 });
  }
}

export function tickPopups(state) {
  if (!state.popups) return;
  for (const p of state.popups) p.t++;
  state.popups = state.popups.filter((p) => p.t < p.life);
}

// 결정론적 의사 난수 (캡처 결과가 매번 같도록)
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function particles(ctx, list) {
  for (const p of list) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (1 - p.t / p.life * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function tickParticles(list, gravity = 0.15) {
  for (const p of list) { p.x += p.vx; p.y += p.vy; p.vy += gravity; p.t++; }
  return list.filter((p) => p.t < p.life);
}

export function burst(list, x, y, n, rand, { color = '#fff', speed = 3, life = 24, r = 3, up = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2;
    const v = speed * (0.4 + rand() * 0.8);
    list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, t: 0, life: life * (0.6 + rand() * 0.6), r: r * (0.6 + rand() * 0.8), color });
  }
}

export function trail(ctx, points, color = C.trail) {
  ctx.fillStyle = color;
  for (const pt of points) {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}
