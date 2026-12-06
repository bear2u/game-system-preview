import { validateHit } from '../src/core/net-b.js';
import * as D from '../src/engine/draw.js';
import { tag } from '../src/engine/net-b-ui.js';

const GROUND = 140;
const BOSS_X = 160;
const HP = 300;
const FLY = 14; // 화살이 보스에 닿기까지
export const WEAPONS = { bow: { damage: 10, cooldown: 30 } }; // 활: 0.5초에 한 발, 피해 10
// 정직한 플레이어는 0.5초마다, 치트 사용자는 조작한 클라이언트로 0.1초마다 "피해 999" 명중을 보낸다.
const SHOOTERS = [
  { name: '용사', img: 'hero', x: 40, every: 30, claim: 10, color: D.C.info, first: 12 },
  { name: '치트 사용자', img: 'npc', x: 280, every: 6, claim: 999, color: D.C.off, first: 12 },
];

export default {
  id: 'net-cheat-resist',
  keys: [],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '클라이언트가 보낸 피해를 그대로 씀', params: { auth: false } },
    { label: 'ON', sub: '서버가 무기 표로 다시 계산', params: { auth: true } },
  ],
  input: () => ({}),
  init: () => ({ hp: HP, arrows: [], dealt: [0, 0], hits: [0, 0], rejected: 0, recomputed: 0, last: [-Infinity, -Infinity], killer: null, killedAt: null, f: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    SHOOTERS.forEach((p, k) => {
      if (frame >= p.first && (frame - p.first) % p.every === 0 && s.hp > 0) s.arrows.push({ k, t0: frame });
    });
    for (const a of s.arrows.filter((x) => frame - x.t0 === FLY)) {
      if (s.hp <= 0) continue;
      const p = SHOOTERS[a.k];
      // 서버는 클라이언트가 쏜 시각(t0)으로 재사용 대기시간을 검사한다
      const r = validateHit({ weapon: 'bow', damage: p.claim }, { authoritative: params.auth, weapons: WEAPONS, lastShot: s.last[a.k], now: a.t0 });
      if (!r.accepted) { s.rejected++; a.rejected = true; continue; }
      s.last[a.k] = a.t0;
      if (r.recomputed) s.recomputed++;
      s.hp = Math.max(0, s.hp - r.damage);
      s.dealt[a.k] += r.damage; s.hits[a.k]++;
      D.popup(s, `-${r.damage}`, BOSS_X + (a.k ? 30 : -30), GROUND - 42, a.k && r.damage > 100 ? D.C.off : D.C.ink, 24);
      if (s.hp === 0) {
        s.killer = a.k; s.killedAt = frame;
      }
    }
    s.arrows = s.arrows.filter((x) => frame - x.t0 < FLY + 6);
  },
  trace: (s) => ({ f: s.f, hp: s.hp, dealt: s.dealt, hits: s.hits, rej: s.rejected, recomp: s.recomputed, killedAt: s.killedAt }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    tag(ctx, '서버가 본 전투 (시뮬레이션)', 30);
    // 보스
    if (s.hp > 0 || s.f - s.killedAt < 20) D.sprite(ctx, assets.blob, BOSS_X, GROUND + 1, 48, { alpha: s.hp > 0 ? 1 : 1 - (s.f - s.killedAt) / 20 });
    D.bar(ctx, BOSS_X - 50, 52, 70, 7, s.hp / HP, s.hp / HP > 0.3 ? D.C.on : D.C.off);
    D.text(ctx, `보스 ${s.hp}/${HP}`, BOSS_X + 26, 56, { size: 9, color: D.C.ink });
    if (s.killer !== null) D.text(ctx, `${SHOOTERS[s.killer].name}가 ${(s.killedAt / 60).toFixed(1)}초 만에 보스 처치`, BOSS_X, 82, { size: 10, color: D.C.white, bg: D.C.off, align: 'center' });
    SHOOTERS.forEach((p, k) => {
      D.sprite(ctx, assets[p.img], p.x, GROUND + 1, 40, { flip: k === 1 });
      D.text(ctx, p.name, p.x, GROUND + 12, { size: 8, color: D.C.white, bg: p.color, align: 'center' });
    });
    for (const a of s.arrows) {
      const p = SHOOTERS[a.k];
      const t = Math.min(1, (s.f - a.t0) / FLY);
      const x = p.x + (BOSS_X + (a.k ? 22 : -22) - p.x) * t;
      const y = GROUND - 24 - Math.sin(t * Math.PI) * 10;
      if (a.rejected) { D.text(ctx, '거부', x, y - 10, { size: 8, color: D.C.white, bg: '#6b7280', align: 'center' }); continue; }
      ctx.strokeStyle = a.k ? D.C.off : D.C.ink; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - (a.k ? -8 : 8), y); ctx.lineTo(x, y); ctx.stroke();
    }
    D.text(ctx, `피해: 용사 ${s.dealt[0]} (${s.hits[0]}발) · 치트 ${s.dealt[1]} (${s.hits[1]}발)`, 8, 150, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.75)' });
    const msg = params.auth ? `999→10으로 다시 계산 ${s.recomputed}번 · 너무 빠른 발 거부 ${s.rejected}번` : '서버가 거부한 주장 0번';
    D.text(ctx, msg, 8, 168, { size: 9, color: D.C.white, bg: params.auth ? D.C.on : D.C.off });
    D.drawPopups(ctx, s);
  },
};
