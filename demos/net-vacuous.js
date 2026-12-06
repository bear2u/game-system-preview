import { allDefeated } from '../src/core/net-c.js';
import * as D from '../src/engine/draw.js';
import { tag, card, mono } from '../src/engine/net-c-ui.js';

const GROUND = 150;
const SPAWN_AT = 44; // 적이 늦게 나타난다 (그 전까지 목록이 비어 있음)
const ENEMY_X = [138, 178, 218];
const KILLS = [84, 108, 132];
const DOOR = { x: 276, y: 92, w: 30, h: 58 };

export default {
  id: 'net-vacuous',
  keys: ['attack'],
  frames: 190,
  variants: [
    { label: '개념', color: D.C.off, sub: '"모든 적 쓰러짐?" 목록이 비어도 참', params: { requireAny: false } },
    { label: '개념', color: D.C.on, sub: '검사한 적이 0마리면 판단 보류', params: { requireAny: true } },
  ],
  input: (f) => ({ attack: KILLS.some((k) => f >= k - 2 && f < k + 2) }),
  init: () => ({ enemies: [], result: { value: false, checked: 0, vacuous: true }, openAt: null, openChecked: 0, swing: 0, f: 0, puff: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (s.swing > 0) s.swing--;
    if (s.puff > 0) s.puff--;
    if (frame === SPAWN_AT) { s.enemies = ENEMY_X.map((x) => ({ x, dead: false })); s.puff = 12; }
    const k = KILLS.indexOf(frame);
    if (k >= 0 && s.enemies[k]) { s.enemies[k].dead = true; s.swing = 8; D.popup(s, '처치', s.enemies[k].x, GROUND - 30, D.C.ink, 20); }
    // 문 트리거: 매 프레임 검사, 참이 되면 한 번 열린다
    s.result = allDefeated(s.enemies, { requireAny: params.requireAny });
    if (s.openAt === null && s.result.value) {
      s.openAt = frame; s.openChecked = s.result.checked;
      D.popup(s, `문 열림 (검사한 적 ${s.result.checked}마리)`, 200, 108, s.result.checked ? D.C.on : D.C.off, 60);
    }
  },
  trace: (s) => ({ openAt: s.openAt, checked: s.openChecked, alive: s.enemies.filter((e) => !e.dead).length }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: D.PANEL_W, h: 30 }]);
    tag(ctx, '같은 방 · 적이 0.7초 늦게 나타남 (개념)', 30);
    // 조건 카드
    card(ctx, 6, 40, 200, 50);
    mono(ctx, params.requireAny ? '적.length > 0 && 적.every(쓰러짐)' : '적.every(쓰러짐)', 12, 50, { size: 8 });
    const r = s.result;
    D.text(ctx, `적 목록 ${s.enemies.length}마리 · 결과 ${r.value}`, 12, 64, { size: 9, color: r.value ? D.C.on : D.C.ink });
    const note = r.vacuous ? (params.requireAny ? '검사 대상 0 → 판단 보류' : '검사 대상 0 → 공허하게 참') : `실제로 ${r.checked}마리 검사`;
    D.text(ctx, note, 12, 79, { size: 9, color: D.C.white, bg: r.vacuous ? (params.requireAny ? D.C.info : D.C.off) : '#555' });
    // 문
    const open = s.openAt !== null;
    ctx.fillStyle = open ? '#1b1f27' : '#8a5a3b';
    ctx.fillRect(DOOR.x, DOOR.y, DOOR.w, DOOR.h);
    ctx.strokeStyle = open ? D.C.on : D.C.ink; ctx.lineWidth = 3; ctx.strokeRect(DOOR.x, DOOR.y, DOOR.w, DOOR.h); ctx.lineWidth = 1;
    D.text(ctx, open ? '열림' : '닫힘', DOOR.x + DOOR.w / 2, DOOR.y - 8, { size: 9, color: D.C.white, bg: open ? D.C.on : D.C.ink, align: 'center' });
    // 적
    if (s.puff > 0) for (const x of ENEMY_X) { ctx.fillStyle = `rgba(255,255,255,${s.puff / 12})`; ctx.beginPath(); ctx.arc(x, GROUND - 10, 16, 0, 7); ctx.fill(); }
    for (const e of s.enemies) if (!e.dead) D.sprite(ctx, assets.blob, e.x, GROUND + 1, 22);
    D.sprite(ctx, assets.hero, 52 + (s.swing ? 6 : 0), GROUND + 1, 42, { rot: s.swing ? 0.3 : 0 });
    const alive = s.enemies.filter((e) => !e.dead).length;
    if (open && alive > 0 && s.f - s.openAt > 60) D.text(ctx, `문은 열렸는데 적 ${alive}마리가 남음`, 106, 99, { size: 9, color: D.C.white, bg: D.C.off, align: 'center' });
    if (open) D.text(ctx, `${(s.openAt / 60).toFixed(2)}초에 열림`, DOOR.x + DOOR.w / 2, DOOR.y + DOOR.h + 22, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'center' });
    D.drawPopups(ctx, s);
  },
};
