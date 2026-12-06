import { cancelScreens, cancelOutcome } from '../src/core/ui-a.js';
import * as D from '../src/engine/draw.js';
import { card, simTag, button } from '../src/engine/ui-a-ui.js';

const SEARCH_MS = 1000; // 닫기 버튼을 찾는 데 드는 시간 (가정)
const OPEN = [8, 84, 180];
const BACK = [36, 112, 208];
const W = { x: 30, y: 42, w: 260, h: 104 };
const GROUND = 150;
const toF = (ms) => Math.round((ms * 60) / 1000);
const pulse = (f, list) => list.some((g) => f >= g && f < g + 6);
const LABEL = { close: '닫기', buy: '구매', reset: '초기화' };
// 닫기 버튼이 놓인 자리: 표준은 오른쪽 위, 아니면 화면마다 다름
const closeSpot = (sc) => (sc.close === 'B' ? { x: W.x + W.w - 62, y: W.y + 4, w: 56 }
  : sc.close === 'Y' ? { x: W.x + 8, y: W.y + W.h - 22, w: 64 } : { x: W.x + 8, y: W.y + 4, w: 56 });

export default {
  id: 'ui-consistency',
  keys: ['메뉴', 'B'],
  frames: 285,
  variants: [
    { label: 'OFF', sub: '화면마다 닫는 버튼이 다름', params: { consistent: false } },
    { label: 'ON', sub: '모든 화면에서 B = 닫기, 같은 자리', params: { consistent: true } },
  ],
  input: (f) => ({ 메뉴: pulse(f, OPEN), B: pulse(f, BACK) }),
  init: ({ params }) => ({ screens: cancelScreens(params.consistent), idx: 0, open: null, prevM: false, prevB: false, searchFrom: null, searchUntil: null, mistakes: 0, lost: 0, gold: 300, vol: 30, f: 0, closeFlash: -99 }),
  update(s, inp, { frame }) {
    s.f = frame;
    const m = inp.메뉴 && !s.prevM, b = inp.B && !s.prevB;
    s.prevM = inp.메뉴; s.prevB = inp.B;
    if (m) { s.open = s.screens[s.idx++]; s.searchUntil = null; }
    if (b && s.open) {
      const r = cancelOutcome(s.open, 'B', { searchMs: SEARCH_MS });
      if (r.action === 'close') { D.popup(s, 'B → 바로 닫힘', 160, GROUND + 16, D.C.on, 40); s.open = null; }
      else {
        s.mistakes++;
        if (r.action === 'buy') { s.gold -= 80; D.popup(s, '실수: 물약을 사 버림 -80골드', 160, GROUND + 16, D.C.off, 50); }
        if (r.action === 'reset') { s.vol = 70; D.popup(s, '실수: 설정이 초기화됨', 160, GROUND + 16, D.C.off, 50); }
        s.searchFrom = frame; s.searchUntil = frame + toF(r.closeMs);
      }
    }
    if (s.searchUntil !== null && frame === s.searchUntil) {
      s.lost += SEARCH_MS;
      D.popup(s, `${s.open.close}로 닫음 (+${SEARCH_MS}ms)`, 160, GROUND + 16, D.C.off, 40);
      s.open = null; s.searchUntil = null; s.closeFlash = frame;
    }
  },
  trace: (s) => `${s.open ? s.open.name : '-'} 실수${s.mistakes} ${s.lost}`,
  draw(ctx, s, { assets }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    D.sprite(ctx, assets.hero, 160, GROUND + 1, 40);
    simTag(ctx, 320, '습관: B = 취소 (시뮬레이션)');
    const col = s.mistakes ? D.C.off : D.C.on;
    D.text(ctx, `실수 ${s.mistakes}번 · 닫기 지연 ${s.lost}ms`, 8, 30, { size: 9, color: D.C.white, bg: col });
    const sc = s.open;
    if (!sc) return D.drawPopups(ctx, s);
    card(ctx, W.x, W.y, W.w, W.h);
    D.text(ctx, sc.name, W.x + W.w / 2, W.y + 13, { size: 11, weight: 800, align: 'center' });
    // 화면 내용
    if (sc.name === '인벤토리') {
      ['gem', 'crate', 'tree'].forEach((k, i) => { ctx.strokeStyle = '#d9dde4'; D.roundRect(ctx, W.x + 60 + i * 50, W.y + 30, 40, 40, 6); ctx.stroke(); D.sprite(ctx, assets[k], W.x + 80 + i * 50, W.y + 66, 28); });
    } else if (sc.name === '상점') {
      D.text(ctx, `골드 ${s.gold}`, W.x + W.w - 10, W.y + 32, { size: 10, align: 'right', color: s.gold < 300 ? D.C.off : D.C.ink });
      D.text(ctx, '물약 80골드', W.x + 90, W.y + 44, { size: 10 });
      D.text(ctx, '방패 150골드', W.x + 90, W.y + 62, { size: 10 });
    } else {
      D.text(ctx, '음량', W.x + 80, W.y + 44, { size: 10 });
      D.bar(ctx, W.x + 112, W.y + 40, 90, 8, s.vol / 100, s.vol === 70 ? D.C.off : D.C.info, `${s.vol}%`);
      D.text(ctx, '자막 켜짐', W.x + 80, W.y + 64, { size: 10, color: s.vol === 70 ? D.C.off : D.C.ink });
    }
    // 닫기 버튼과 아래 버튼 안내
    const cs = closeSpot(sc);
    const searching = s.searchUntil !== null;
    const glow = searching && s.searchUntil - s.f < 14;
    button(ctx, cs.x, cs.y, cs.w, 18, `${sc.close} ${sc.close === 'B' ? '× 닫기' : sc.close === 'Y' ? '나가기' : '← 뒤로'}`, { fill: glow ? D.C.accent : '#5b616e', color: glow ? D.C.ink : D.C.white, size: 9 });
    const hint = Object.entries(sc.keys).map(([k, a]) => `${k} ${LABEL[a]}`).join('  ·  ');
    D.text(ctx, hint, W.x + W.w - 10, W.y + W.h - 13, { size: 9, color: '#5b616e', align: 'right' });
    if (searching) D.text(ctx, `닫는 버튼 찾는 중 ${Math.round(((s.f - s.searchFrom) * 1000) / 60)}ms`, W.x + W.w - 10, W.y + 13, { size: 9, color: D.C.white, bg: D.C.off, align: 'right' });
    D.drawPopups(ctx, s);
  },
};
