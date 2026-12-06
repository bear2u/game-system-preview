import * as D from '../src/engine/draw.js';
import { applyElement, SCRIPTED, MATERIAL_RULES } from '../src/core/fun-a.js';
import { card, ground, flame, zap, ELEMENT_COLOR } from '../src/engine/fun-a-ui.js';

const GROUND = 140;
const HERO_X = 26;
const FLY = 22;
// 물체 4개와, 각각에 던질 원소 (두 화면 같은 순서)
const TARGETS = [
  { id: '장벽', material: '나무', x: 86, label: '나무 장벽' },
  { id: '풀', material: '불', x: 148, label: '불붙은 풀' },
  { id: '웅덩이', material: '물', x: 212, label: '물웅덩이' },
  { id: '상자', material: '나무', x: 282, label: '나무 상자' },
];
const THROWS = [{ f: 14, el: '불', to: 0 }, { f: 74, el: '물', to: 1 }, { f: 134, el: '전기', to: 2 }, { f: 194, el: '불', to: 3 }];

export default {
  id: 'fun-systemic',
  keys: ['불', '물', '전기'],
  frames: 270,
  variants: [
    { label: 'OFF', sub: '스크립트: 설계자가 짝지은 장면만 반응', params: { systemic: false } },
    { label: 'ON', sub: '시스템: 재질×원소 규칙이 어디서나 반응', params: { systemic: true } },
  ],
  input: (f) => Object.fromEntries(['불', '물', '전기'].map((el) => [el, THROWS.some((t) => t.el === el && f >= t.f && f < t.f + 6)])),
  init: () => ({ shots: [], react: TARGETS.map(() => null), at: TARGETS.map(() => null), tries: 0, hits: 0, f: 0, popups: [] }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    for (const t of THROWS) if (frame === t.f) s.shots.push({ ...t, t: 0 });
    for (const sh of s.shots) {
      sh.t++;
      if (sh.t === FLY) {
        const tg = TARGETS[sh.to];
        const r = applyElement(tg, sh.el, { systemic: params.systemic });
        s.tries++;
        if (r) { s.hits++; s.react[sh.to] = r.result; s.at[sh.to] = frame; D.popup(s, `${tg.label}+${sh.el} → ${r.result}`, Math.min(Math.max(tg.x, 66), 254), 102, D.C.on, 44); }
        else D.popup(s, `${tg.label}+${sh.el} → 반응 없음`, Math.min(Math.max(tg.x, 66), 254), 102, D.C.off, 44);
      }
    }
    s.shots = s.shots.filter((sh) => sh.t < FLY);
  },
  trace: (s) => ({ tries: s.tries, hits: s.hits }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    ground(ctx, 320, GROUND);
    D.sprite(ctx, assets.hero, HERO_X, GROUND + 1, 40);
    TARGETS.forEach((tg, i) => {
      const r = s.react[i];
      const since = r ? s.f - s.at[i] : 0;
      const fade = r === '탄다' ? Math.max(0, 1 - since / 50) : 1;
      if (tg.id === '장벽' && fade > 0) {
        ctx.globalAlpha = fade;
        ctx.fillStyle = '#9a6a3f'; ctx.fillRect(tg.x - 8, GROUND - 52, 16, 52);
        ctx.fillStyle = '#6b4329'; for (let y = GROUND - 46; y < GROUND; y += 12) ctx.fillRect(tg.x - 8, y, 16, 2);
        ctx.globalAlpha = 1;
      }
      if (tg.id === '풀') {
        ctx.fillStyle = r === '꺼진다' ? '#6b7a5a' : D.C.grass; ctx.fillRect(tg.x - 18, GROUND - 5, 36, 5);
        if (r !== '꺼진다') for (let k = 0; k < 3; k++) flame(ctx, tg.x - 12 + k * 12, GROUND - 3, 9, s.f + k * 3);
        else if (since < 40) for (let k = 0; k < 3; k++) { ctx.fillStyle = `rgba(255,255,255,${0.8 - since / 50})`; ctx.beginPath(); ctx.arc(tg.x - 10 + k * 10, GROUND - 10 - since * 0.6 - k * 4, 5, 0, 7); ctx.fill(); }
      }
      if (tg.id === '웅덩이') {
        ctx.fillStyle = '#4aa3ff'; ctx.beginPath(); ctx.ellipse(tg.x, GROUND - 1, 24, 5, 0, 0, 7); ctx.fill();
        const shocked = r === '감전';
        if (shocked && since < 40) zap(ctx, tg.x - 22, GROUND - 4, 44, Math.floor(s.f / 3));
        D.sprite(ctx, assets.blob, tg.x, GROUND - 1, 22, { flash: shocked && since < 40 ? (s.f % 4 < 2 ? 1 : 0.2) : 0, sy: shocked ? 0.7 : 1, alpha: shocked && since > 40 ? 0.4 : 1 });
      }
      if (tg.id === '상자' && fade > 0) D.sprite(ctx, assets.crate, tg.x, GROUND + 1, 24, { alpha: fade });
      if (r === '탄다' && since < 60) for (let k = 0; k < 3; k++) flame(ctx, tg.x - 8 + k * 8, GROUND - 2, 10, s.f + k * 5, Math.max(0, 1 - since / 60));
      D.text(ctx, tg.label, tg.x, GROUND + 12, { size: 8, align: 'center', color: D.C.white, bg: 'rgba(27,31,39,0.55)' });
    });
    // 날아가는 원소
    for (const sh of s.shots) {
      const k = sh.t / FLY, tx = TARGETS[sh.to].x;
      const x = HERO_X + 10 + (tx - HERO_X - 10) * k, y = GROUND - 30 - Math.sin(k * Math.PI) * 50 + k * 10;
      ctx.fillStyle = ELEMENT_COLOR[sh.el]; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
      D.text(ctx, sh.el, x, y - 12, { size: 8, align: 'center', color: D.C.white, bg: ELEMENT_COLOR[sh.el] });
    }
    // 규칙표
    const rules = params.systemic ? MATERIAL_RULES.map((r) => `${r.material}+${r.element} → ${r.result}`) : SCRIPTED.map((e) => `${e.id}+${e.element} → ${e.result}`);
    card(ctx, 178, 24, 136, 14 + rules.length * 11);
    D.text(ctx, params.systemic ? '재질 규칙 3개' : '스크립트 장면 1개', 184, 32, { size: 8, color: '#4b5563' });
    rules.forEach((r, i) => D.text(ctx, r, 184, 43 + i * 11, { size: 9 }));
    D.text(ctx, `시도 ${s.tries}번 중 반응 ${s.hits}번`, 8, 164, { size: 10, color: D.C.white, bg: params.systemic ? D.C.on : D.C.off });
    D.drawPopups(ctx, s);
  },
};
