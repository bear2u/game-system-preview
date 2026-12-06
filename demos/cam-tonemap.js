import * as D from '../src/engine/draw.js';
import * as P from '../src/engine/cam-a-post.js';
import { aces, clamp01 } from '../src/core/cam-a.js';

// 노을 장면의 선형 HDR 값(예시): 하늘 위 0.3 ~ 지평선 2.2, 해 주변 번짐 최대 13, 해 원판 50, 구름 1.6~4, 그늘진 땅·주인공 0.6배.
// 두 패널은 같은 HDR 값·같은 노출(×1)을 쓰고, 마지막 곡선만 다르다: OFF는 1에서 자르기, ON은 ACES 근사 곡선.
const W = 320, H = 180, GROUND = 140;
const SUN = { x: 236, y: 70, r: 9 };
const CLOUDS = [[150, 54, 34, 7], [262, 40, 30, 6], [205, 96, 40, 6], [60, 36, 30, 6]];
const PROBE_Y = 66;
const probeX = (f) => 24 + Math.min(1, f / 260) * 272;

function skyRadiance(x, y) {
  const t = (y / GROUND) ** 1.5;
  let c = [0.25 + 1.95 * t, 0.3 + 0.7 * t, 0.75 - 0.3 * t]; // 위는 파랑 0.3, 지평선은 주황 2.2
  const d = Math.hypot(x - SUN.x, y - SUN.y);
  const glow = 12 * Math.exp(-d / 14) + 1.2 * Math.exp(-d / 50);
  c = [c[0] + glow, c[1] + glow * 0.8, c[2] + glow * 0.55];
  for (const [cx, cy, rx, ry] of CLOUDS) {
    if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1) {
      const lit = 1.6 + 3 * Math.exp(-Math.hypot(cx - SUN.x, cy - SUN.y) / 60);
      const under = (y - cy) / ry > 0.2 ? 1.35 : 1; // 해 쪽에서 비치는 아랫면이 더 밝다
      c = [lit * under, lit * 0.74 * under, lit * 0.56 * under];
    }
  }
  if (d < SUN.r) c = [50, 45, 35];
  return c;
}

function sceneHdr(assets) {
  const fg = P.surface('tm-fg');
  const c = fg.ctx;
  c.clearRect(0, 0, W, H);
  P.hills(c, W, 122, '#7d8a6a', 7, 0.03, 0, H);
  P.ground(c, W, GROUND);
  if (assets.tree) D.sprite(c, assets.tree, 70, GROUND + 2, 70);
  if (assets.crate) D.sprite(c, assets.crate, 290, GROUND + 1, 24);
  if (assets.hero) D.sprite(c, assets.hero, 128, GROUND + 1, 42);
  const layer = P.readLinear(fg, true);
  const buf = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, s = skyRadiance(x, y);
    for (let k = 0; k < 3; k++) buf[i * 3 + k] = s[k] * (1 - layer[i * 4 + 3]) + layer[i * 4 + k] * 0.6; // 역광이라 앞쪽은 그늘(0.6배)
  }
  return buf;
}

const CURVES = { clamp: clamp01, aces };

export default {
  id: 'cam-tonemap',
  keys: [],
  frames: 280,
  variants: [
    { label: 'OFF', sub: '1.0 넘는 값은 그냥 잘라냄', params: { curve: 'clamp' } },
    { label: 'ON', sub: 'ACES 곡선으로 밝은 쪽을 부드럽게 압축', params: { curve: 'aces' } },
  ],
  init: () => ({ probe: probeX(0), cache: null }),
  update(s, inp, { frame }) { s.probe = probeX(frame); },
  draw(ctx, s, { assets, params, index }) {
    const f = CURVES[params.curve];
    if (!s.cache) {
      s.hdr = sceneHdr(assets);
      const bytes = P.present(ctx, `tm-${index}`, s.hdr, W, H, { tone: f });
      let clipped = 0, sky = 0;
      for (let i = 0; i < W * H; i++) {
        if (Math.floor(i / W) >= GROUND) continue;
        sky++;
        if (Math.min(bytes[i * 4], bytes[i * 4 + 1], bytes[i * 4 + 2]) >= 254) clipped++; // 세 채널 모두 잘려 흰색
      }
      s.cache = { clipPct: Math.round((clipped / sky) * 100) };
    } else ctx.drawImage(P.surface(`present-tm-${index}`).cv, 0, 0);

    // 탐침: 하늘 한 줄을 따라 움직이며 HDR 입력과 화면 출력을 보여 준다
    const px = Math.round(s.probe);
    const v = s.hdr[(PROBE_Y * W + px) * 3]; // 빨강 채널
    const out = P.toByte(f(v));
    ctx.strokeStyle = D.C.ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, PROBE_Y, 5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = D.C.white; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(px, PROBE_Y, 4, 0, Math.PI * 2); ctx.stroke();
    const lx = Math.min(Math.max(px, 70), 250);
    P.card(ctx, `빨강 HDR ${v.toFixed(1)} → 화면 ${out}`, lx, PROBE_Y + 16, out >= 254 ? D.C.off : 'rgba(27,31,39,0.85)', 'center');

    // 곡선 그림: 가로 HDR 0~8, 세로 화면 0~1
    const gx = 196, gy = 114, gw = 116, gh = 50;
    ctx.fillStyle = 'rgba(27,31,39,0.82)'; ctx.fillRect(gx - 4, gy - 12, gw + 8, gh + 24);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + gw, gy); ctx.moveTo(gx + gw / 8, gy); ctx.lineTo(gx + gw / 8, gy + gh); ctx.stroke();
    ctx.strokeStyle = params.curve === 'aces' ? D.C.on : D.C.off; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= gw; i++) { const y = gy + gh - f((i / gw) * 8) * gh; i ? ctx.lineTo(gx + i, y) : ctx.moveTo(gx + i, y); }
    ctx.stroke(); ctx.lineWidth = 1;
    const dx = gx + Math.min(1, v / 8) * gw, dy = gy + gh - f(v) * gh;
    ctx.fillStyle = D.C.accent; ctx.beginPath(); ctx.arc(dx, dy, 3.5, 0, Math.PI * 2); ctx.fill();
    D.text(ctx, params.curve === 'aces' ? '곡선: ACES' : '곡선: 클램프', gx, gy - 6, { size: 8, color: D.C.white });
    D.text(ctx, 'HDR 1', gx + gw / 8 + 2, gy + gh - 4, { size: 7, color: '#c9cfdb' });
    D.text(ctx, '8', gx + gw, gy + gh + 6, { size: 7, color: '#c9cfdb', align: 'right' });
    P.card(ctx, `하늘 중 하얗게 잘린 픽셀 ${s.cache.clipPct}%`, 8, 30, s.cache.clipPct > 10 ? D.C.off : D.C.on);
    P.tag(ctx, 'HDR 값은 예시 (시뮬레이션)', 30, W);
  },
};
