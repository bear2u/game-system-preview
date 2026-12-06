import * as D from '../src/engine/draw.js';
import { tag, step, pixelImage, css } from '../src/engine/light-c-ui.js';
import { iblDiffuse } from '../src/core/light-c.js';

const N = 16, CX = 160, CY = 100, R = 26, BALLS = [{ x: 118, kind: 'matte', name: '무광' }, { x: 202, kind: 'metal', name: '금속' }];
const ang = (k) => ((k + 0.5) / N) * Math.PI * 2; // 화면 좌표: sin > 0 이 아래(땅)
// 주변 사진(둘레 16방향 색) 예시 세 장
const ENVS = [
  { name: '노을', env: Array.from({ length: N }, (_, k) => {
    const a = ang(k), s = Math.sin(a), c = Math.cos(a);
    if (s > 0) return [0.35, 0.22, 0.16];
    return c < -0.6 ? [1, 0.62, 0.25] : c < 0 ? [0.95, 0.5, 0.45] : [0.42, 0.38, 0.7];
  }) },
  { name: '숲', env: Array.from({ length: N }, (_, k) => {
    const a = ang(k), s = Math.sin(a);
    if (s > 0) return [0.2, 0.38, 0.14];
    return s < -0.9 ? [0.85, 1, 0.6] : [0.3, 0.62, 0.3];
  }) },
  { name: '밤 도시', env: Array.from({ length: N }, (_, k) => {
    const a = ang(k), s = Math.sin(a), c = Math.cos(a);
    if (s > 0) return c > 0.3 ? [0.25, 0.55, 1] : c < -0.3 ? [1, 0.8, 0.3] : [0.12, 0.12, 0.2];
    return [0.08, 0.09, 0.22];
  }) },
];
const ENV_LEN = 80;
const envAt = (f) => Math.min(ENVS.length - 1, Math.floor(f / ENV_LEN));
const avg = (env) => [0, 1, 2].map((j) => env.reduce((p, c) => p + c[j], 0) / env.length);
const lum = (c) => (c[0] + c[1] + c[2]) / 3;
const to255 = (c) => c.map((v) => Math.round(step(Math.min(1, v), 32) * 255));
// 고정 조명(OFF): 왼쪽 위 흰 빛 하나 + 회색 주변광
const LIGHT = [-0.5, -0.6, 0.62];

export default {
  id: 'light-ibl',
  keys: [],
  frames: ENV_LEN * ENVS.length,
  variants: [
    { label: 'OFF', sub: '고정 조명: 주변이 바뀌어도 공은 그대로', params: { ibl: false } },
    { label: 'ON', sub: 'IBL: 주변 사진이 곧 광원', params: { ibl: true } },
  ],
  init: ({ params }) => sense({ e: 0 }, params),
  update(s, inp, { frame, params }) { s.e = envAt(frame); sense(s, params); },
  trace: (s) => ({ env: ENVS[s.e].name, top: s.top, bottom: s.bottom }),
  draw(ctx, s, { params }) {
    const { env, name } = ENVS[s.e];
    // 주변 사진을 중심에서 본 방향마다 부채꼴로 그린다
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, D.PANEL_W, D.PANEL_H);
    env.forEach((c, k) => {
      const a0 = (k / N) * Math.PI * 2, a1 = ((k + 1) / N) * Math.PI * 2;
      ctx.fillStyle = css(to255(c));
      ctx.beginPath(); ctx.moveTo(CX, CY); ctx.arc(CX, CY, 400, a0 - 0.01, a1 + 0.01); ctx.closePath(); ctx.fill();
    });
    for (const b of BALLS) {
      const img = pixelImage(`ibl-${params.ibl}-${s.e}-${b.kind}`, 2 * R, 2 * R, (x, y) => ballColor(b.kind, env, params.ibl, (x + 0.5 - R) / R, (y + 0.5 - R) / R));
      ctx.drawImage(img, b.x - R, CY - R);
      ctx.strokeStyle = D.C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x, CY, R, 0, 7); ctx.stroke(); ctx.lineWidth = 1;
      D.text(ctx, b.name, b.x, CY + R + 8, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.8)', align: 'center', pad: 2 });
    }
    D.text(ctx, `주변: ${name}`, CX, 32, { size: 10, color: D.C.white, bg: D.C.ink, align: 'center' });
    D.text(ctx, `무광 공 윗면 ${s.top} · 아랫면 ${s.bottom}`, CX, 160, { size: 10, color: D.C.white, bg: params.ibl ? D.C.on : D.C.off, align: 'center' });
    tag(ctx, '개념 그림 · 2D 둘레 16방향', 174);
  },
};

function ballColor(kind, env, ibl, u, v) {
  const r2 = u * u + v * v;
  if (r2 > 1) return null;
  const rho = Math.sqrt(r2), nz = Math.sqrt(1 - r2);
  const dir = rho > 1e-6 ? [u / rho, v / rho] : [0, -1];
  if (!ibl) {
    const ndl = Math.max(0, u * LIGHT[0] + v * LIGHT[1] + nz * LIGHT[2]);
    if (kind === 'matte') return to255([0, 1, 2].map(() => 0.8 * (0.25 + 0.75 * ndl)));
    const g = 0.35 + 0.3 * -v + (ndl > 0.97 ? 0.6 : 0); // 흔한 회색 금속 + 하이라이트
    return to255([g, g, g * 1.05]);
  }
  const a = avg(env);
  if (kind === 'matte') {
    const d = iblDiffuse(env, dir);
    return to255(d.map((c, j) => 0.8 * (rho * c + (1 - rho) * a[j])));
  }
  // 거울 같은 금속: 가장자리일수록 그 방향 주변 사진을 그대로 비춘다
  const t = Math.min(1, Math.max(0, (rho - 0.2) / 0.6));
  const k = Math.floor(((Math.atan2(dir[1], dir[0]) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * N) % N;
  return to255(env[k].map((c, j) => 0.9 * (t * c + (1 - t) * a[j])));
}

function sense(s, params) {
  const env = ENVS[s.e].env;
  const top = params.ibl ? lum(iblDiffuse(env, [0, -1])) * 0.8 : 0.8 * (0.25 + 0.75 * Math.max(0, -LIGHT[1]));
  const bottom = params.ibl ? lum(iblDiffuse(env, [0, 1])) * 0.8 : 0.8 * 0.25;
  s.top = Math.round(top * 100); s.bottom = Math.round(bottom * 100);
  return s;
}
