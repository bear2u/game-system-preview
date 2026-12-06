import { f32Offset, rebaseOrigin } from '../src/core/net-c.js';
import * as D from '../src/engine/draw.js';
import { tag, card } from '../src/engine/net-c-ui.js';

// 테스트도 같은 값을 쓴다
export const ORI = {
  phases: [{ at: 0, km: 1 }, { at: 56, km: 600 }, { at: 112, km: 3000 }],
  radius: 0.4, // 요정이 도는 반지름(m)
  period: 48, // 한 바퀴 프레임 수
  threshold: 1000, // 원점 재설정 거리(m)
};
const PX = 120; // 1m = 120px
const CX = 104, CY = 104, GROUND = 156;
const fmt = (m) => Math.round(m).toLocaleString('en-US');
const phaseAt = (f) => ORI.phases.filter((p) => f >= p.at).length - 1;
// 플레이어 월드 좌표: 대각선으로 멀리 이동한 곳 (소수점 아래도 있음)
const playerAt = (km) => ({ x: km * 1000 + 0.37, y: km * 600 + 0.21 });

export default {
  id: 'net-origin-shift',
  keys: [],
  frames: 168,
  variants: [
    { label: 'OFF', sub: '세계 원점 고정 · Float32 좌표', params: { rebase: false } },
    { label: 'ON', sub: '1km마다 원점을 플레이어 근처로', params: { rebase: true } },
  ],
  init: () => ({ phase: 0, origin: { x: 0, y: 0 }, rebases: 0, trail: [], gem: { x: ORI.radius * PX, y: 0 }, maxErr: 0, player: playerAt(ORI.phases[0].km) }),
  update(s, inp, { frame, params }) {
    const ph = phaseAt(frame);
    if (ph !== s.phase) {
      s.phase = ph; s.trail = []; s.maxErr = 0;
      s.player = playerAt(ORI.phases[ph].km);
      D.popup(s, `${fmt(ORI.phases[ph].km)}km 지점으로 이동`, CX, 40, D.C.ink, 40);
    }
    if (params.rebase) {
      const ox = rebaseOrigin(s.origin.x, s.player.x, ORI.threshold);
      if (ox !== s.origin.x) {
        s.origin = { x: ox, y: s.player.y };
        s.rebases++;
        D.popup(s, '원점 재설정', CX, 62, D.C.on, 40);
      }
    }
    const a = (frame / ORI.period) * Math.PI * 2;
    const ox = ORI.radius * Math.cos(a), oy = ORI.radius * Math.sin(a);
    const gx = f32Offset(s.player.x, ox, s.origin.x), gy = f32Offset(s.player.y, oy, s.origin.y);
    s.maxErr = Math.max(s.maxErr, Math.hypot(gx - ox, gy - oy));
    s.gem = { x: gx * PX, y: gy * PX };
    s.trail.push(s.gem);
    if (s.trail.length > ORI.period) s.trail.shift();
  },
  trace: (s) => ({ phase: s.phase, errCm: +(s.maxErr * 100).toFixed(2), rebases: s.rebases }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: D.PANEL_W, h: 30 }]);
    tag(ctx, 'Math.fround로 실제 Float32 계산', 30);
    D.sprite(ctx, assets.hero, CX, GROUND + 1, 52, { alpha: 0.85 });
    // 요정이 지나간 자리 (플레이어 위에 그린다)
    const bad = s.maxErr > 0.005;
    ctx.strokeStyle = bad ? D.C.off : D.C.on; ctx.lineWidth = 2;
    ctx.beginPath();
    s.trail.forEach((p, i) => (i ? ctx.lineTo(CX + p.x, CY - p.y) : ctx.moveTo(CX + p.x, CY - p.y)));
    ctx.stroke(); ctx.lineWidth = 1;
    D.sprite(ctx, assets.gem, CX + s.gem.x, CY - s.gem.y, 16, { pivot: 'center' });
    // 숫자 카드
    const cx = 188, cy = 40, km = ORI.phases[s.phase].km;
    card(ctx, cx, cy, 128, 74);
    D.text(ctx, `플레이어 x = ${fmt(s.player.x)}m`, cx + 6, cy + 9, { size: 9 });
    const local = s.player.x - s.origin.x;
    D.text(ctx, params.rebase ? `원점 기준 x = ${local.toFixed(2)}m` : '원점 기준 x = 같은 값', cx + 6, cy + 22, { size: 9, color: params.rebase ? D.C.on : D.C.ink });
    const ulp = ulpAt(Math.max(Math.abs(local), Math.abs(s.player.y - s.origin.y)));
    D.text(ctx, `Float32 간격 ${fmtLen(ulp)}`, cx + 6, cy + 35, { size: 9 });
    D.text(ctx, `요정 위치 오차 ${fmtLen(s.maxErr)}`, cx + 6, cy + 50, { size: 10, color: D.C.white, bg: bad ? D.C.off : D.C.on });
    D.text(ctx, params.rebase ? `원점 재설정 ${s.rebases}번` : `거리 ${fmt(km)}km`, cx + 6, cy + 65, { size: 9 });
    D.drawPopups(ctx, s);
  },
};

// x 근처에서 Float32로 표현할 수 있는 두 수의 간격
export function ulpAt(x) {
  const a = new Float32Array([x]);
  const u = new Uint32Array(a.buffer);
  const lo = a[0];
  u[0]++;
  return a[0] - lo;
}
function fmtLen(m) {
  if (m >= 0.01) return `${(m * 100).toFixed(1)}cm`;
  if (m >= 0.00001) return `${(m * 1000).toFixed(2)}mm`;
  return '0.01mm 미만';
}
