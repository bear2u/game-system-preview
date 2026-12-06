import { runSteps } from '../src/core/net-c.js';
import * as D from '../src/engine/draw.js';
import { tag, card } from '../src/engine/net-c-ui.js';

// 두 패널에 같은 사건: 첫 구매는 2단계에서 저장 실패, 두 번째 구매(재시도)는 성공
const TRIES = [{ at: 24, fail: true }, { at: 118, fail: false }];
const REVEAL = [14, 34, 50]; // 시작 뒤 1단계, 2단계, 결과가 보이는 프레임
const PRICE = 300;

function attempt(store, fail, atomic) {
  const snaps = [];
  const steps = [
    { name: `금화 -${PRICE}`, apply: (st) => { st.gold -= PRICE; snaps.push(structuredClone(st)); } },
    { name: '가방에 검 넣기', apply: (st) => { if (fail) throw new Error('저장 실패'); st.items.push('검'); snaps.push(structuredClone(st)); } },
  ];
  const before = structuredClone(store);
  const res = runSteps(store, steps, { atomic });
  return { ...res, steps, snaps, before, after: structuredClone(store) };
}

export default {
  id: 'net-atomic',
  keys: ['구매'],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '단계마다 바로 저장', params: { atomic: false } },
    { label: 'ON', sub: '트랜잭션: 전부 되거나 전부 취소', params: { atomic: true } },
  ],
  input: (f) => ({ 구매: TRIES.some((t) => f >= t.at && f < t.at + 6) }),
  init: () => ({ store: { gold: 1000, items: [] }, runs: [], f: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    const t = TRIES.find((x) => x.at === frame);
    if (t) s.runs.push({ at: frame, ...attempt(s.store, t.fail, params.atomic) });
    const r = s.runs.at(-1);
    if (r && frame === r.at + REVEAL[2]) {
      const paid = 1000 - r.after.gold, swords = r.after.items.length;
      const ok = paid === PRICE * swords;
      D.popup(s, swords === 0 ? (ok ? '실패 → 전부 되돌림' : '금화만 빠지고 검은 없음') : `검 ${swords}개에 금화 ${paid} 지불`, 176, 138, ok ? D.C.on : D.C.off, 44);
    }
  },
  trace: (s) => ({ gold: s.store.gold, items: s.store.items.length }),
  draw(ctx, s, { params, assets }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: 150, w: D.PANEL_W, h: 30 }]);
    tag(ctx, '2단계에서 서버 저장 실패를 넣음 (시뮬레이션)', 30);
    const r = s.runs.at(-1);
    const age = r ? s.f - r.at : -1;
    const shown = (k) => r && age >= REVEAL[k];
    // 지금 보여 줄 저장소 값: 단계별로 드러낸다
    let view = s.store, draft = null;
    if (r && age < REVEAL[2]) {
      const k = REVEAL.filter((x) => age >= x).length; // 드러난 단계 수
      const snap = k > 0 ? r.snaps[Math.min(k, r.snaps.length) - 1] : null;
      if (params.atomic) { view = r.before; draft = snap || r.before; } else view = snap || r.before;
    }
    // 서버 저장소 카드
    const sx = 6, sy = 40;
    card(ctx, sx, sy, 122, 62);
    D.text(ctx, '서버 저장소', sx + 6, sy + 9, { size: 9, color: D.C.info });
    D.text(ctx, `금화 ${view.gold}`, sx + 6, sy + 26, { size: 12, color: view.gold < 1000 - PRICE * view.items.length ? D.C.off : D.C.ink });
    D.text(ctx, `가방: ${view.items.length ? view.items.join(', ') : '(비어 있음)'}`, sx + 6, sy + 45, { size: 10 });
    if (draft) {
      card(ctx, sx, sy + 66, 122, 26, 'rgba(255,255,255,0.8)');
      ctx.setLineDash([3, 3]); ctx.strokeStyle = D.C.ink;
      D.roundRect(ctx, sx, sy + 66, 122, 26, 5); ctx.stroke(); ctx.setLineDash([]);
      D.text(ctx, `임시 사본: 금화 ${draft.gold} · 가방 ${draft.items.length}`, sx + 6, sy + 79, { size: 9, color: '#444' });
    }
    // 단계 목록 카드
    const lx = 136, ly = 40;
    card(ctx, lx, ly, D.PANEL_W - lx - 4, 76);
    D.text(ctx, r ? `구매 시도 ${s.runs.length}번째` : '구매 대기', lx + 6, ly + 9, { size: 9, color: D.C.info });
    if (r) {
      r.steps.forEach((st, i) => {
        if (!shown(i)) return;
        const failed = r.failedAt === i, skipped = r.failedAt !== null && i > r.failedAt;
        if (skipped) return;
        D.text(ctx, `${i + 1}. ${st.name}`, lx + 6, ly + 25 + i * 15, { size: 9 });
        D.text(ctx, failed ? r.error : '완료', D.PANEL_W - 10, ly + 25 + i * 15, { size: 8, color: D.C.white, bg: failed ? D.C.off : D.C.on, align: 'right' });
      });
      if (shown(2)) {
        const msg = r.ok ? (params.atomic ? '확정: 한꺼번에 반영' : '끝') : params.atomic ? '취소: 사본 버림' : '멈춤: 1단계는 이미 저장됨';
        D.text(ctx, msg, lx + 6, ly + 62, { size: 9, color: D.C.white, bg: !r.ok && !params.atomic ? D.C.off : D.C.on });
      }
    }
    D.sprite(ctx, assets.hero, 254, 151, 40);
    D.sprite(ctx, assets.npc, 296, 151, 40, { flip: true });
    D.drawPopups(ctx, s);
  },
};
