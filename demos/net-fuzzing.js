import { loadSave, fuzzOnce } from '../src/core/net-c.js';
import * as D from '../src/engine/draw.js';
import { tag, card, mono } from '../src/engine/net-c-ui.js';

// 테스트도 같은 값을 쓴다
export const FUZZ = {
  seed: 16,
  perFrame: 3,
  start: 16,
  total: 360,
  valid: [1, 100, 2, 0, 3], // 버전 1, 체력 100, 아이템 2개(검, 열쇠)
  examples: [[1, 100, 2, 0, 3], [2, 100, 0], [1, 50, 0]], // 손으로 쓴 예시 테스트
};
// 충돌 원인 분류 (화면 설명용)
export const crashKind = (b) => (b.length === 2 + b[2] ? '길이가 딱 1 모자람' : '아이템 번호가 딱 4');
const hex = (n) => n.toString(16).padStart(2, '0');
const FIELD = ['버전', '체력', '개수'];

export default {
  id: 'net-fuzzing',
  keys: [],
  frames: 170,
  variants: [
    { label: 'OFF', sub: '손으로 쓴 예시 테스트 3개', params: { fuzz: false } },
    { label: 'ON', sub: '퍼징: 망가뜨린 입력을 수백 개', params: { fuzz: true } },
  ],
  init: () => ({ rand: D.rng(FUZZ.seed), tried: 0, counts: { ok: 0, rejected: 0, crash: 0 }, crashes: [], cur: null, done: false }),
  update(s, inp, { frame, params }) {
    if (s.done || frame < FUZZ.start) return;
    const runOne = (input) => {
      let r;
      if (input) { try { const res = loadSave(input); r = { input, outcome: res.ok ? 'ok' : 'rejected' }; } catch (e) { r = { input, outcome: 'crash', error: e.message }; } }
      else r = fuzzOnce(loadSave, FUZZ.valid, s.rand);
      s.tried++; s.counts[r.outcome]++; s.cur = r;
      if (r.outcome === 'crash') {
        const kind = crashKind(r.input);
        if (!s.crashes.some((c) => c.kind === kind)) { s.crashes.push({ ...r, kind, at: s.tried }); D.popup(s, `${s.tried}번째 입력에서 충돌`, 236, 132, D.C.off, 50); }
      }
    };
    if (!params.fuzz) {
      const k = Math.floor((frame - FUZZ.start) / 26);
      if ((frame - FUZZ.start) % 26 === 0 && k < FUZZ.examples.length) runOne(FUZZ.examples[k]);
      if (k >= FUZZ.examples.length) s.done = true;
      return;
    }
    for (let i = 0; i < FUZZ.perFrame && s.tried < FUZZ.total; i++) runOne();
    if (s.tried >= FUZZ.total) s.done = true;
  },
  trace: (s) => ({ tried: s.tried, ...s.counts, found: s.crashes.map((c) => `${c.at}:${c.kind}`) }),
  draw(ctx, s, { params }) {
    D.background(ctx, { pit: false });
    tag(ctx, '로더에 off-by-one 버그 2개 · 실제 실행 (시뮬레이션)', 30);
    // 지금 넣는 입력
    card(ctx, 6, 40, D.PANEL_W - 12, 46);
    D.text(ctx, params.fuzz ? '지금 넣는 세이브 파일 (무작위로 망가뜨림)' : '지금 넣는 세이브 파일 (예시)', 12, 49, { size: 9, color: D.C.info });
    const b = s.cur ? s.cur.input : [];
    b.slice(0, 8).forEach((v, i) => {
      const changed = FUZZ.valid[i] !== v;
      const x = 12 + i * 30;
      ctx.fillStyle = changed && params.fuzz ? '#ffe3a3' : '#eef1f6'; ctx.fillRect(x, 57, 26, 16);
      mono(ctx, hex(v), x + 13, 65, { size: 10, align: 'center' });
      D.text(ctx, FIELD[i] || '아이템', x + 13, 80, { size: 7, align: 'center', color: '#6b7280' });
    });
    if (s.cur) {
      const o = s.cur.outcome;
      D.text(ctx, o === 'ok' ? '정상 로드' : o === 'rejected' ? '거부(안전)' : '충돌!', D.PANEL_W - 12, 65, { size: 10, color: D.C.white, bg: o === 'crash' ? D.C.off : o === 'ok' ? D.C.on : '#6b7280', align: 'right' });
    }
    // 집계
    card(ctx, 6, 92, D.PANEL_W - 12, 22);
    const c = s.counts;
    D.text(ctx, `시도 ${s.tried} · 정상 ${c.ok} · 거부 ${c.rejected} · 충돌 ${c.crash}`, 12, 103, { size: 10, color: c.crash ? D.C.off : D.C.ink });
    // 찾은 충돌
    card(ctx, 6, 120, D.PANEL_W - 12, 52);
    D.text(ctx, `찾은 충돌 종류 ${s.crashes.length}개`, 12, 129, { size: 9, color: s.crashes.length ? D.C.off : D.C.ink });
    s.crashes.forEach((k, i) => {
      mono(ctx, k.input.map(hex).join(' '), 12, 143 + i * 14, { size: 8, color: D.C.off });
      D.text(ctx, `#${k.at} · ${k.kind}`, 150, 143 + i * 14, { size: 8, color: D.C.off });
    });
    if (s.done && !s.crashes.length) D.text(ctx, '예시 3개 모두 통과 → 버그를 못 찾음', 12, 150, { size: 9, color: D.C.white, bg: D.C.off });
    D.drawPopups(ctx, s);
  },
};
