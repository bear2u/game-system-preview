import * as D from '../src/engine/draw.js';
import { card } from '../src/engine/mat-b-px.js';
import { texelDensity, textureSizeFor } from '../src/core/mat-b.js';

// 화면 배율 32px = 1m. 탑 4m, 나무 2.5m, 상자 1m
const PX_PER_M = 32, TARGET = 32, FIXED = 32, GROUND = 150;
const OBJS = [
  { name: '탑', img: 'tower', m: 4, x: 62 },
  { name: '나무', img: 'tree', m: 2.5, x: 168 },
  { name: '상자', img: 'crate', m: 1, x: 262 },
];
const CHECK_AT = 110;
const texH = (o, matched) => (matched ? textureSizeFor(o.m, TARGET) : FIXED);

// 원본 그림을 텍스처 해상도로 줄여 둔다 (체커 모드: 4텍셀 칸 체커를 실루엣에 입힘)
const cache = new Map();
function texture(img, th, checker) {
  const key = `${img.src}-${th}-${checker}`;
  if (cache.has(key)) return cache.get(key);
  const tw = Math.max(1, Math.round((img.width * th) / img.height));
  const cv = new OffscreenCanvas(tw, th);
  const c = cv.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.drawImage(img, 0, 0, tw, th);
  if (checker) {
    c.globalCompositeOperation = 'source-atop';
    for (let y = 0; y < th; y += 4) for (let x = 0; x < tw; x += 4) {
      c.fillStyle = ((x + y) / 4) % 2 ? '#f2f2f2' : '#e0457b';
      c.fillRect(x, y, 4, 4);
    }
  }
  cache.set(key, cv);
  return cv;
}

export default {
  id: 'mat-texel-density',
  keys: ['right'],
  frames: 220,
  variants: [
    { label: 'OFF', sub: `크기와 상관없이 모두 ${FIXED}px 텍스처`, params: { matched: false } },
    { label: 'ON', sub: `1m당 ${TARGET}px로 텍스처 크기를 맞춤`, params: { matched: true } },
  ],
  input: (f) => ({ right: f >= 10 && f < 90 }),
  init: () => ({ hx: 14, f: 0 }),
  update(s, inp, { frame }) {
    s.f = frame;
    if (inp.right) s.hx += 1.4;
    if (frame === CHECK_AT) D.popup(s, '체커: 한 칸 = 4텍셀', 160, 40, D.C.ink, 70);
  },
  draw(ctx, s, { params, assets }) {
    D.background(ctx, { hills: false, pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 30 }]);
    const checker = s.f >= CHECK_AT;
    for (const o of OBJS) {
      const img = assets[o.img];
      const th = texH(o, params.matched);
      const tex = texture(img, th, checker);
      const sh = o.m * PX_PER_M, sw = (tex.width / tex.height) * sh;
      ctx.imageSmoothingEnabled = !checker; // 보통 화면은 GPU처럼 이중선형 확대(흐려짐), 체커는 칸 경계를 그대로
      ctx.drawImage(tex, o.x - sw / 2, GROUND + 1 - sh, sw, sh);
      ctx.imageSmoothingEnabled = true;
      const dens = texelDensity(th, o.m);
      D.text(ctx, `${o.name} ${o.m}m에 ${th}px`, o.x, 160, { size: 8, color: D.C.white, bg: D.C.ink, align: 'center' });
      D.text(ctx, `${+dens.toFixed(1)}px/m`, o.x, 173, { size: 9, color: D.C.white, bg: dens < TARGET * 0.75 ? D.C.off : D.C.on, align: 'center' });
    }
    D.sprite(ctx, assets.hero, s.hx, GROUND + 1, 1.6 * PX_PER_M);
    const ds = OBJS.map((o) => texelDensity(texH(o, params.matched), o.m));
    const spread = Math.max(...ds) / Math.min(...ds);
    card(ctx, `가장 선명/가장 흐림 = ${+spread.toFixed(1)}배`, 312, 34, spread < 1.5, 'right');
    D.drawPopups(ctx, s);
  },
};
