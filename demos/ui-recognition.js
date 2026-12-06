import { useItem } from '../src/core/ui-a.js';
import * as D from '../src/engine/draw.js';
import { card, simTag } from '../src/engine/ui-a-ui.js';

const KEY = '상황';
const SLOTS = ['방패', '물약', '폭탄', '횃불'];
const MS = { lookMs: 400, recallMs: 300, helpMs: 1000 }; // 가정한 시간
// 가상 플레이어의 기억 (2주 만에 접속): 물약은 1번으로 잘못, 폭탄은 3번으로 맞게, 방패는 잊음
const MEMORY = { 물약: 0, 폭탄: 2 };
const TASKS = [
  { at: 10, need: '물약', why: '체력이 낮다' },
  { at: 125, need: '폭탄', why: '적이 다가온다' },
  { at: 170, need: '방패', why: '큰 공격이 온다' },
];
const GROUND = 122;
const SLOT_X = (i) => 92 + i * 36;
const SLOT_Y = 134;
const toF = (ms) => Math.round((ms * 60) / 1000);
// 받침이 있으면 a, 없으면 b (을/를, 은/는)
const josa = (w, a, b) => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? w + a : w + b);

function icon(ctx, name, x, y) {
  ctx.save();
  if (name === '물약') {
    ctx.fillStyle = '#e5484d'; ctx.beginPath(); ctx.arc(x, y + 3, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9cfdb'; ctx.fillRect(x - 3, y - 9, 6, 6);
  } else if (name === '폭탄') {
    ctx.fillStyle = '#1b1f27'; ctx.beginPath(); ctx.arc(x - 1, y + 2, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = D.C.accent; ctx.fillRect(x + 4, y - 9, 4, 4);
  } else if (name === '방패') {
    ctx.fillStyle = D.C.info; ctx.beginPath();
    ctx.moveTo(x - 8, y - 8); ctx.lineTo(x + 8, y - 8); ctx.lineTo(x + 8, y + 1); ctx.lineTo(x, y + 10); ctx.lineTo(x - 8, y + 1); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = '#8a5a3b'; ctx.fillRect(x - 2, y - 2, 4, 12);
    ctx.fillStyle = D.C.accent; ctx.beginPath(); ctx.arc(x, y - 5, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export default {
  id: 'ui-recognition',
  keys: [KEY],
  frames: 280,
  variants: [
    { label: 'OFF', sub: '단축키 번호만, 무엇인지 외워야 함', params: { showIcons: false } },
    { label: 'ON', sub: '칸마다 아이콘이 보임', params: { showIcons: true } },
  ],
  input: (f) => ({ [KEY]: TASKS.some((t) => f >= t.at && f < t.at + 6) }),
  init: () => ({ prev: false, task: null, plan: null, t0: 0, events: [], used: null, usedAt: -99, flashSlot: -1, flashAt: -99, mistakes: 0, helps: 0, total: 0, shield: 0, f: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    const pressed = inp[KEY] && !s.prev;
    s.prev = inp[KEY];
    if (pressed) {
      s.task = TASKS.find((t) => t.at === frame);
      const r = useItem({ need: s.task.need, slots: SLOTS, showIcons: params.showIcons, memory: MEMORY, ...MS });
      s.plan = r; s.t0 = frame;
      // 누름 시각: 마지막 누름은 r.ms, 잘못 누른 첫 누름은 recallMs
      s.events = r.presses.map((slot, i) => ({ slot, f: frame + toF(i === r.presses.length - 1 ? r.ms : MS.recallMs) }));
      s.helpFrom = r.help ? frame + (r.mistakes ? toF(MS.recallMs) : 0) : null;
      s.helpTo = r.help ? s.helpFrom + toF(MS.helpMs) : null;
    }
    for (const e of s.events.filter((e) => e.f === frame)) {
      const item = SLOTS[e.slot];
      const ok = item === s.task.need;
      s.flashSlot = e.slot; s.flashAt = frame; s.used = item; s.usedAt = frame;
      if (item === '방패') s.shield = 60;
      if (!ok) { s.mistakes++; D.popup(s, `실수: ${josa(item, '을', '를')} 씀`, 70, GROUND - 58, D.C.off, 45); }
      else {
        s.total += s.plan.ms; if (s.plan.help) s.helps++;
        D.popup(s, `${item} 사용 · ${s.plan.ms}ms`, 70, GROUND - 58, s.plan.ms > 500 ? D.C.off : D.C.on, 45);
        s.task = { ...s.task, done: true };
      }
    }
    if (s.shield > 0) s.shield--;
  },
  trace: (s) => `실수${s.mistakes} 도움말${s.helps} ${s.total}`,
  draw(ctx, s, { params, assets }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 60 }]);
    simTag(ctx, 320, '가상 플레이어 (시뮬레이션)');
    const col = s.total > 1500 || s.mistakes ? D.C.off : D.C.on;
    D.text(ctx, `실수 ${s.mistakes} · 도움말 ${s.helps}번 · 합계 ${s.total}ms`, 8, 30, { size: 9, color: D.C.white, bg: col });
    D.sprite(ctx, assets.hero, 70, GROUND + 1, 40);
    if (s.shield > 0) { ctx.strokeStyle = D.C.info; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(70, GROUND - 20, 26, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1; }
    D.sprite(ctx, assets.blob, 250, GROUND + 1, 26, { flip: true });
    const age = s.f - s.usedAt;
    if (s.used === '폭탄' && age < 20) { ctx.fillStyle = `rgba(255,178,36,${1 - age / 20})`; ctx.beginPath(); ctx.arc(250, GROUND - 12, 10 + age, 0, Math.PI * 2); ctx.fill(); }
    if (s.used === '물약' && age < 20) D.text(ctx, '+HP', 92, GROUND - 40 - age, { size: 10, color: D.C.on });
    // 상황과 머릿속
    const t = s.task;
    if (t && !t.done) {
      D.text(ctx, `${t.why} → ${t.need}!`, 160, 52, { size: 10, color: D.C.white, bg: D.C.ink, align: 'center' });
      const thinking = params.showIcons ? `${t.need} 그림을 찾는 중` : MEMORY[t.need] !== undefined ? `${t.need} = ${MEMORY[t.need] + 1}번이었나?` : `${josa(t.need, '은', '는')} 몇 번이더라?`;
      const inHelp = s.helpFrom !== null && s.f >= s.helpFrom;
      if (!inHelp) D.text(ctx, thinking, 106, 76, { size: 9, color: D.C.ink, bg: D.C.white });
    }
    // 단축키 칸
    card(ctx, SLOT_X(0) - 22, SLOT_Y - 4, 36 * 4 + 8, 40, 'rgba(27,31,39,0.75)');
    SLOTS.forEach((name, i) => {
      const x = SLOT_X(i), flash = s.flashSlot === i && s.f - s.flashAt < 12;
      ctx.fillStyle = flash ? (s.used === (t && t.need) ? D.C.on : D.C.off) : '#3a4252';
      D.roundRect(ctx, x - 15, SLOT_Y, 30, 30, 5); ctx.fill();
      D.text(ctx, String(i + 1), x - 11, SLOT_Y + 6, { size: 8, color: '#c9cfdb' });
      if (params.showIcons) icon(ctx, name, x + 1, SLOT_Y + 16);
      else D.text(ctx, '?', x + 1, SLOT_Y + 16, { size: 12, color: '#6b7385' });
    });
    // 도움말(단축키 표) 창
    if (s.helpFrom !== null && s.f >= s.helpFrom && s.f < s.helpTo) {
      card(ctx, 150, 62, 158, 62);
      D.text(ctx, `도움말 여는 중 (${MS.helpMs}ms)`, 158, 72, { size: 9, color: D.C.off });
      SLOTS.forEach((n, i) => D.text(ctx, `${i + 1} ${n}`, 160 + (i % 2) * 72, 92 + Math.floor(i / 2) * 18, { size: 10 }));
    }
    D.drawPopups(ctx, s);
  },
};
