import { ammoLights, createGun } from '../src/core/fun-c.js';
import * as D from '../src/engine/draw.js';
import { card, dashed, ground } from '../src/engine/fun-c-ui.js';

const GROUND = 140;
const HERO_X = 64;
const MAX = 6;
const RELOAD = 45;
const SHOTS = [18, 36, 54, 72, 90, 108, 172, 190];
const GUN = { x: HERO_X + 4, y: GROUND - 25, w: 42, h: 12 }; // 총 몸통 (주인공 손 앞)
const HUD = { x: 252, y: 158 }; // 화면 구석 탄약 글자 중심
const lampX = (i) => GUN.x + 8 + i * 5.8;

export default {
  id: 'fun-diegetic-ui',
  keys: ['fire'],
  frames: 230,
  variants: [
    { label: 'OFF', sub: '탄약을 화면 구석 숫자로', params: { diegetic: false } },
    { label: 'ON', sub: '탄약을 총 몸통 표시등으로', params: { diegetic: true } },
  ],
  input: (f) => ({ fire: SHOTS.some((s) => f >= s && f < s + 4) }),
  init: () => ({ gun: createGun({ max: MAX, reloadFrames: RELOAD }), bullets: [], blobs: [{ x: 250, hp: 3 }, { x: 330, hp: 3 }, { x: 410, hp: 2 }], parts: [], rand: D.rng(5), look: 0, gazeSum: 0, looks: 0, flash: 0 }),
  update(s, inp, { params }) {
    s.gun.tick();
    if (inp.firePressed) {
      if (s.gun.fire()) {
        s.bullets.push({ x: GUN.x + GUN.w, y: GUN.y + 4 });
        s.flash = 4;
      } else D.popup(s, '찰칵! 장전 중', HERO_X + 20, GUN.y - 22, D.C.off, 40);
      // 탄약을 확인하려고 시선이 가야 하는 거리
      const to = params.diegetic ? { x: GUN.x + GUN.w / 2, y: GUN.y + GUN.h / 2 } : HUD;
      const gaze = Math.round(Math.hypot(to.x - (GUN.x + GUN.w), to.y - (GUN.y + 4)));
      s.gazeSum += gaze; s.looks++; s.look = 22; s.lastGaze = gaze;
    }
    if (s.look > 0) s.look--;
    if (s.flash > 0) s.flash--;
    for (const b of s.bullets) b.x += 7;
    for (const bl of s.blobs) {
      if (bl.hp <= 0) continue;
      bl.x -= 0.45;
      const hit = s.bullets.find((b) => !b.dead && b.x >= bl.x - 14 && b.x <= bl.x + 14);
      if (hit) {
        hit.dead = true; bl.hp--; bl.hurt = 6;
        if (bl.hp <= 0) D.burst(s.parts, bl.x, GROUND - 12, 10, s.rand, { color: '#7bd389', speed: 2.5 });
      }
      if (bl.hurt) bl.hurt--;
      if (bl.x < HERO_X + 40) bl.x = HERO_X + 40;
    }
    s.bullets = s.bullets.filter((b) => !b.dead && b.x < 330);
    s.parts = D.tickParticles(s.parts, 0.12);
  },
  trace: (s) => `ammo ${s.gun.ammo} gaze ${s.gazeSum}`,
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    ground(ctx, GROUND);
    for (const bl of s.blobs) if (bl.hp > 0 && bl.x < 330) D.sprite(ctx, assets.blob, bl.x, GROUND + 1, 26, { flash: bl.hurt ? 0.8 : 0 });
    D.particles(ctx, s.parts);
    D.sprite(ctx, assets.hero, HERO_X, GROUND + 1, 42);
    // 총
    ctx.fillStyle = '#3a3f4b';
    D.roundRect(ctx, GUN.x, GUN.y, GUN.w, GUN.h, 3); ctx.fill();
    ctx.fillRect(GUN.x + 4, GUN.y + GUN.h - 1, 6, 8);
    if (s.flash) { ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(GUN.x + GUN.w + 4, GUN.y + 4, 6, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#ffd34d';
    for (const b of s.bullets) ctx.fillRect(b.x, b.y - 1, 8, 3);
    if (params.diegetic) {
      const lights = ammoLights(s.gun.ammo, MAX);
      const reloadK = s.gun.reloadLeft > 0 ? 1 - s.gun.reloadLeft / RELOAD : 0;
      lights.forEach((on, i) => {
        const filling = s.gun.reloadLeft > 0 && i < Math.floor(reloadK * MAX);
        ctx.fillStyle = on ? '#4cff8a' : filling ? D.C.accent : '#1b1f27';
        ctx.fillRect(lampX(i) - 2, GUN.y + 2, 4.4, 8);
      });
    } else {
      card(ctx, HUD.x - 50, HUD.y - 12, 104, 24, 'rgba(27,31,39,0.75)');
      const txt = s.gun.reloadLeft > 0 ? '장전 중...' : `탄약 ${s.gun.ammo} / ${MAX}`;
      D.text(ctx, txt, HUD.x, HUD.y, { size: 12, color: s.gun.ammo ? D.C.white : D.C.accent, align: 'center', weight: 800 });
    }
    // 시선 이동
    if (s.look > 0) {
      const to = params.diegetic ? { x: GUN.x + GUN.w / 2, y: GUN.y + GUN.h / 2 } : HUD;
      dashed(ctx, GUN.x + GUN.w, GUN.y + 4, to.x, to.y - (params.diegetic ? 0 : 12), params.diegetic ? D.C.on : D.C.off, 2);
      D.text(ctx, `탄약 확인 시선 ${s.lastGaze}px`, 150, 48, { size: 10, color: D.C.white, bg: params.diegetic ? D.C.on : D.C.off, align: 'center' });
    }
    card(ctx, 8, 60, 112, 32);
    D.text(ctx, `시선 이동 합계 ${s.gazeSum}px`, 14, 70, { size: 9, weight: 800 });
    D.text(ctx, `확인 ${s.looks}번 · 평균 ${s.looks ? Math.round(s.gazeSum / s.looks) : 0}px`, 14, 83, { size: 9 });
    D.drawPopups(ctx, s);
  },
};
