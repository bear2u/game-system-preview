import * as D from '../src/engine/draw.js';
import { tag, step, pixelImage, blit } from '../src/engine/light-c-ui.js';
import { iesCandela, iesIlluminance } from '../src/core/light-c.js';

// 벽 160×60칸, 칸 2px(= 0.05m), 화면 y 30부터. 등은 천장 바로 밑, 벽에서 0.3m 앞
const W = 160, H = 60, CELL = 2, TOP = 30, M = 0.05, DEPTH = 0.3;
const LAMPS = [30, 80, 130].map((cx) => ({ x: cx * M, y: 0, depth: DEPTH }));
// 배광표(각도° → cd) 예시. 실제 제품 값이 아니라 모양을 보이기 위한 값
const CONE = [[0, 800], [30, 800], [31, 0], [90, 0]];
const PROFILES = [
  { name: '좁은 스포트', t: [[0, 2400], [8, 2000], [14, 500], [22, 40], [90, 0]] },
  { name: '넓은 투광', t: [[0, 700], [30, 650], [50, 380], [70, 60], [90, 0]] },
  { name: '배트윙', t: [[0, 250], [20, 450], [35, 900], [45, 650], [60, 80], [90, 0]] },
];
const PROBE_Y = 36; // 등에서 1.8m 아래
const probeX = (f) => 8 + (f / 240) * 144;
const profilesOf = (ies) => (ies ? PROFILES.map((p) => p.t) : [CONE, CONE, CONE]);
const wallLux = (ies, x, y) => profilesOf(ies).reduce((sum, t, i) => sum + iesIlluminance(t, LAMPS[i], x, y), 0);

export default {
  id: 'light-ies',
  keys: [],
  frames: 240,
  variants: [
    { label: 'OFF', sub: '모든 등이 같은 30° 원뿔: 경계가 칼같이 끊김', params: { ies: false } },
    { label: 'ON', sub: 'IES 배광표: 등마다 퍼짐이 다름', params: { ies: true } },
  ],
  init: ({ params }) => sense({ f: 0 }, params),
  update(s, inp, { frame, params }) { s.f = frame; sense(s, params); },
  trace: (s) => ({ x: +s.px.toFixed(1), lux: s.lux }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#1b1f27'; ctx.fillRect(0, 0, D.PANEL_W, D.PANEL_H);
    blit(ctx, pixelImage(`ies-${params.ies}`, W, H, (x, y) => {
      const e = wallLux(params.ies, (x + 0.5) * M, (y + 0.5) * M);
      const k = 0.1 + 0.9 * step(1 - Math.exp(-e / 120), 16);
      return [235, 222, 200].map((c) => Math.round(c * k));
    }), 0, TOP, CELL);
    ctx.fillStyle = '#3a4152'; ctx.fillRect(0, TOP - 6, D.PANEL_W, 6);
    ctx.fillStyle = '#5b4a3a'; ctx.fillRect(0, TOP + H * CELL, D.PANEL_W, D.PANEL_H - TOP - H * CELL);
    // 등마다 배광 모양(극좌표 곡선)과 이름
    profilesOf(params.ies).forEach((t, i) => {
      const lx = LAMPS[i].x / M * CELL, ly = TOP;
      const peak = Math.max(...t.map((r) => r[1]));
      ctx.strokeStyle = params.ies ? D.C.accent : '#ffd34d'; ctx.lineWidth = 2; ctx.beginPath();
      for (let a = -90; a <= 90; a += 3) {
        const r = (iesCandela(t, a) / peak) * 34, rad = (a * Math.PI) / 180;
        const x = lx + Math.sin(rad) * r, y = ly + Math.cos(rad) * r;
        a === -90 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke(); ctx.lineWidth = 1;
      ctx.fillStyle = '#fff4c2'; ctx.fillRect(lx - 6, ly - 4, 12, 5);
      const name = params.ies ? PROFILES[i].name : '원뿔 30°';
      D.text(ctx, name, lx, 148, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.8)', align: 'center', pad: 2 });
    });
    // 벽을 지나가는 측정 점
    const x = s.px * CELL, y = TOP + PROBE_Y * CELL;
    ctx.fillStyle = D.C.ink; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
    ctx.fillStyle = D.C.white; ctx.beginPath(); ctx.arc(x, y, 2, 0, 7); ctx.fill();
    const lx = Math.max(44, Math.min(D.PANEL_W - 44, x));
    D.text(ctx, `벽 조도 ${s.lux} lx`, lx, y - 14, { size: 9, color: D.C.white, bg: params.ies ? D.C.on : D.C.off, align: 'center' });
    tag(ctx, '개념 그림 · 배광표 값은 예시', 168);
  },
};

function sense(s, params) {
  s.px = probeX(s.f);
  s.lux = Math.round(wallLux(params.ies, s.px * M, PROBE_Y * M));
  return s;
}
