import * as D from '../src/engine/draw.js';
import { pix, blit, card } from '../src/engine/mat-b-px.js';
import { createSurface, stampDecal, decalMask, hash2 } from '../src/core/mat-b.js';

const GROUND = 140, S = 2;
// 총알 자국 7x7 (1: 금 간 테두리, 2: 그을음, 3: 구멍) / 발자국 5x5
const HOLE = { size: 7, px: [
  0, 1, 0, 0, 0, 1, 0,
  1, 0, 2, 2, 2, 0, 0,
  0, 2, 2, 3, 2, 2, 0,
  0, 2, 3, 3, 3, 2, 1,
  0, 2, 2, 3, 2, 2, 0,
  0, 0, 2, 2, 2, 0, 0,
  1, 0, 0, 0, 1, 0, 1] };
const FOOT = { size: 5, px: [0, 0, 0, 0, 0, 0, 4, 4, 4, 0, 4, 4, 4, 4, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
const DECAL_COL = { 1: '#5b4636', 2: '#3a2c22', 3: '#14100c', 4: '#4a2f1c' };
const SHOTS = [60, 84, 108, 132, 156, 180];
// 조준점 (벽 국소 텍셀). (63, 6)은 오른쪽 모서리 → 반쯤 잘린다
const AIM = [[12, 12], [34, 22], [52, 9], [63, 6], [22, 28], [44, 14]];
const WALL_Y = 52;
const cartX = (f) => 150 + 2 * Math.round(Math.sin(f / 30) * 15);

const brick = (u, v) => {
  const row = Math.floor(v / 5), off = row % 2 ? 4 : 0;
  if (v % 5 === 4 || (u + off) % 8 === 7) return '#8c7b6b';
  return hash2(Math.floor((u + off) / 8), row, 3) < 0.5 ? '#c0674a' : '#b05a40';
};
const mud = (u, v) => (v < 3 ? (hash2(u, v, 9) < 0.3 ? '#9a6a44' : '#a87650') : hash2(u, v, 4) < 0.2 ? '#6b4329' : '#8a5a3b');

export default {
  id: 'mat-decal',
  keys: ['right', 'fire'],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '맞으면 불꽃만, 흔적 없음', params: { decal: false } },
    { label: 'ON', sub: '맞은 자리에 데칼을 붙임', params: { decal: true } },
  ],
  input: (f) => ({ right: f >= 6 && f < 48, fire: SHOTS.some((t) => f >= t && f < t + 4) }),
  init: () => ({
    hx: 30, shot: 0, bullets: [], sparks: [], f: 0, hits: 0, stepT: 0,
    wall: createSurface({ x: cartX(0), y: WALL_Y, tw: 64, th: 36, scale: S }),
    ground: createSurface({ x: 0, y: GROUND, tw: 160, th: 20, scale: S }),
  }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    s.wall.x = cartX(frame);
    if (inp.right) {
      s.hx += 1;
      if (frame % 10 === 0 && params.decal) stampDecal(s.ground, s.hx, GROUND + 2, FOOT);
    }
    if (inp.firePressed) s.bullets.push({ aim: AIM[s.shot++ % AIM.length], t: 0 });
    for (const b of s.bullets) {
      // 총알은 화면 안쪽(벽 면)으로 날아가 조준점에 맞는다
      b.t++;
      if (b.t >= 6) {
        b.dead = true; s.hits++;
        const wx = s.wall.x + b.aim[0] * S + 1, wy = s.wall.y + b.aim[1] * S + 1;
        if (params.decal) stampDecal(s.wall, wx, wy, HOLE);
        D.burst(s.sparks, wx, wy, 6, D.rng(frame), { color: '#ffd34d', speed: 2.2, life: 14, r: 2 });
      }
    }
    s.bullets = s.bullets.filter((b) => !b.dead);
    s.sparks = D.tickParticles(s.sparks, 0.12);
  },
  draw(ctx, s, { params, assets }) {
    D.background(ctx, { hills: false, pit: false });
    // 땅 (발자국 데칼 포함)
    const gm = decalMask(s.ground);
    blit(ctx, pix(`ground-${params.decal}-${s.ground.decals.length}`, 160, 20, (u, v) => DECAL_COL[gm[v * 160 + u]] || mud(u, v)), 0, GROUND, S);
    // 움직이는 벽(수레 위 벽돌벽): 데칼은 벽 국소 좌표라 같이 움직인다
    const w = s.wall, wm = decalMask(w);
    blit(ctx, pix(`wall-${params.decal}-${w.decals.length}`, w.tw, w.th, (u, v) => DECAL_COL[wm[v * w.tw + u]] || brick(u, v)), w.x, w.y, S);
    ctx.fillStyle = '#3d3a36'; ctx.fillRect(w.x - 4, w.y + w.th * S, w.tw * S + 8, 6);
    ctx.fillRect(w.x + 8, w.y + w.th * S, 4, GROUND - w.y - w.th * S); ctx.fillRect(w.x + w.tw * S - 12, w.y + w.th * S, 4, GROUND - w.y - w.th * S);
    for (const k of [10, w.tw * S - 10]) { ctx.beginPath(); ctx.arc(w.x + k, GROUND - 4, 6, 0, 7); ctx.fill(); }
    // 조준점과 총알 궤적
    const next = AIM[s.shot % AIM.length];
    const ax = w.x + next[0] * S + 1, ay = w.y + next[1] * S + 1;
    ctx.strokeStyle = D.C.off; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(ax, ay, 6, 0, 7); ctx.moveTo(ax - 9, ay); ctx.lineTo(ax + 9, ay); ctx.moveTo(ax, ay - 9); ctx.lineTo(ax, ay + 9); ctx.stroke();
    ctx.strokeStyle = '#fff2b0'; ctx.lineWidth = 2;
    for (const b of s.bullets) {
      const tx = w.x + b.aim[0] * S, ty = w.y + b.aim[1] * S, k = b.t / 6;
      const gx = s.hx + 14, gy = 118;
      ctx.beginPath(); ctx.moveTo(gx + (tx - gx) * k, gy + (ty - gy) * k); ctx.lineTo(gx + (tx - gx) * Math.min(1, k + 0.25), gy + (ty - gy) * Math.min(1, k + 0.25)); ctx.stroke();
    }
    ctx.lineWidth = 1;
    D.particles(ctx, s.sparks);
    D.sprite(ctx, assets.hero, s.hx, GROUND + 1, 40);
    const n = w.decals.length;
    card(ctx, params.decal ? `맞은 ${s.hits}발 → 벽에 남은 자국 ${n}개` : `맞은 ${s.hits}발 → 벽에 남은 자국 0개`, 8, 34, params.decal);
    card(ctx, params.decal ? `발자국 ${s.ground.decals.length}개` : '발자국 0개', 8, 52, params.decal);
    if (params.decal && n && s.f > 140) D.text(ctx, '벽이 움직여도 자국이 따라감', 312, 168, { size: 9, color: D.C.white, bg: D.C.ink, align: 'right' });
  },
};
