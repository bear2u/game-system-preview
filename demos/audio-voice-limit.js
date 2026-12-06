import * as D from '../src/engine/draw.js';
import * as U from '../src/engine/audio-ui.js';
import { battleRequests, runMixer, SPECIAL } from '../src/core/audio.js';

// 전투 중 소리 요청이 동시에 최대 76개까지 몰린다. 믹서 칸은 32개. 100프레임에 경고음, 124프레임에 대사가 요청된다.
const MAX = 32, FRAMES = 230;
const COLORS = { 대사: '#8e4ec6', 경고음: '#e5484d', 폭발: '#f76b15', 총소리: '#3e63dd', 발소리: '#30a46c', 파편: '#9a9ca6' };
const LEGEND = ['대사', '경고음', '폭발', '총소리', '발소리', '파편'];
const hashX = (id) => { let h = 7; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };

export default {
  id: 'audio-voice-limit',
  keys: [],
  frames: FRAMES,
  variants: [
    { label: 'OFF', sub: '선착순: 32칸이 차면 새 소리를 버림', params: { mode: 'first-come' } },
    { label: 'ON', sub: '우선순위: 가장 약한 소리 칸을 뺏음', params: { mode: 'priority' } },
  ],
  init: ({ params }) => {
    const run = runMixer(battleRequests(D.rng(42)), MAX, params.mode, FRAMES);
    return { run, f: 0, h: run.history[0], slots: Array(MAX).fill(null) };
  },
  update(s, inp, { frame }) {
    s.f = frame;
    s.h = s.run.history[frame];
    // 칸 번호를 고정해서 보여 준다: 남아 있는 소리는 제자리, 새 소리는 빈 칸으로
    const live = new Map(s.h.voices.map((v) => [v.id, v]));
    s.slots = s.slots.map((v) => (v && live.has(v.id) ? live.get(v.id) : null));
    const placed = new Set(s.slots.filter(Boolean).map((v) => v.id));
    for (const v of s.h.voices) if (!placed.has(v.id)) s.slots[s.slots.indexOf(null)] = v;
    for (const sp of SPECIAL) {
      if (frame !== sp.frame) continue;
      const o = s.h.outcome[sp.type];
      const stole = s.h.outcome[`${sp.type}:뺏은 칸`];
      D.popup(s, o === 'rejected' ? `${sp.type} 버려짐: 빈 칸 없음` : `${sp.type}: ${stole} 소리 칸을 뺏음`, 160, sp.type === '경고음' ? 80 : 60, o === 'rejected' ? D.C.off : D.C.on, 70);
    }
  },
  trace: (s) => ({ demand: s.h.demand, voices: s.h.voices.length, ...s.h.stats, alarm: s.h.outcome['경고음'] || '-', talk: s.h.outcome['대사'] || '-' }),
  draw(ctx, s, { params, assets }) {
    U.panel(ctx, { sky: ['#f2c38b', '#f8e3c4'] });
    ctx.fillStyle = '#8a6a4a'; ctx.fillRect(0, 94, 320, 10);
    // 터지는 폭발 (재생 중인 폭발 소리 위치)
    for (const v of s.h.voices) if (v.type === '폭발') {
      const x = 90 + (hashX(v.id) % 90), r = 5 + v.volume * 6;
      ctx.fillStyle = '#f76b15'; ctx.beginPath(); ctx.arc(x, 88 - (hashX(v.id) % 20), r, 0, 7); ctx.fill();
    }
    if (assets.hero) D.sprite(ctx, assets.hero, 48, 95, 30);
    if (assets.blob) { D.sprite(ctx, assets.blob, 120, 95, 16); D.sprite(ctx, assets.blob, 160, 95, 16); }
    if (assets.npc) D.sprite(ctx, assets.npc, 218, 95, 30);
    if (assets.tower) D.sprite(ctx, assets.tower, 288, 95, 48);
    // 경고음·대사가 실제로 울리는지
    const on = (id) => s.h.voices.some((v) => v.id === id);
    const asked = (sp) => s.f >= sp.frame;
    const show = (sp, x, y, dir) => {
      if (!asked(sp)) return;
      const o = s.h.outcome[sp.type];
      if (on(sp.type)) U.soundArcs(ctx, x, y, 3, COLORS[sp.type], dir, 5);
      else if (o === 'rejected' || o === 'cut') {
        U.speaker(ctx, x, y, D.C.off, 0.9);
        ctx.strokeStyle = D.C.off; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 7, y - 7); ctx.lineTo(x + 7, y + 7); ctx.stroke(); ctx.lineWidth = 1;
      }
    };
    show(SPECIAL[0], 266, 62, Math.PI);
    show(SPECIAL[1], 204, 62, Math.PI);
    if (asked(SPECIAL[1])) U.label(ctx, '"후퇴해!"', 218, 54, COLORS.대사, 8, 'center');
    D.drawPopups(ctx, s);
    U.tag(ctx, '(시뮬레이션)', 31);
    // 아래: 32칸 믹서
    U.label(ctx, `요청 ${s.h.demand}개 → 재생 ${s.h.voices.length}/${MAX}칸`, 8, 111, U.INK, 8);
    U.label(ctx, `버림 ${s.h.stats.rejected} · 뺏음 ${s.h.stats.stolen}`, 312, 111, '#5b5f6b', 8, 'right');
    s.slots.forEach((v, i) => {
      const x = 8 + (i % 16) * 19, y = 120 + Math.floor(i / 16) * 18;
      ctx.fillStyle = v ? COLORS[v.type] : '#ddd6c8'; ctx.fillRect(x, y, 17, 15);
      if (v && (v.type === '경고음' || v.type === '대사')) { ctx.strokeStyle = U.INK; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, 15, 13); ctx.lineWidth = 1; }
    });
    LEGEND.forEach((t, i) => {
      const x = 8 + i * 51;
      ctx.fillStyle = COLORS[t]; ctx.fillRect(x, 162, 8, 8);
      U.label(ctx, t, x + 11, 166, U.INK, 8);
    });
    const alarm = s.h.outcome['경고음'], talk = s.h.outcome['대사'];
    const st = (o) => (!o ? '' : o === 'rejected' ? '버려짐' : o === 'cut' ? '잘림' : o === 'playing' ? '재생 중' : '끝까지 재생');
    if (alarm) U.card(ctx, `경고음 ${st(alarm)}${talk ? ` · 대사 ${st(talk)}` : ''}`, 8, 40, alarm === 'rejected' ? D.C.off : D.C.on, 8);
  },
};
