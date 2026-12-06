import { groupByGap } from '../src/core/ui-a.js';
import * as D from '../src/engine/draw.js';
import { card, button, minJerk } from '../src/engine/ui-a-ui.js';

const KIND = { 공격: '전투', 방어: '전투', 스킬: '전투', 저장: '시스템', 설정: '시스템', 종료: '시스템' };
const COLOR = { 전투: '#d9622b', 시스템: D.C.info };
const BW = 38, BH = 24, ROW_Y = 96;
const MAX_GAP = 14; // 이보다 가까우면 한 묶음으로 보인다
const ARRIVE = 50, SHOW_NEAR = 70, SHOW_SIM = 130;
// 같은 출발점(흩어진 자리)에서 각자의 배치로 모인다
const rand = D.rng(5);
const START = Object.keys(KIND).map(() => ({ x: 20 + rand() * 260, y: 44 + rand() * 100 }));

function layout(grouped) {
  if (!grouped) return ['공격', '저장', '방어', '설정', '스킬', '종료'].map((n, i) => ({ n, x: 22 + i * (BW + 8) }));
  const xs = [14, 60, 106, 180, 226, 272];
  return ['공격', '방어', '스킬', '저장', '설정', '종료'].map((n, i) => ({ n, x: xs[i] }));
}

export default {
  id: 'ui-gestalt',
  keys: [],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '같은 간격·같은 색, 순서도 섞임', params: { grouped: false } },
    { label: 'ON', sub: '관련 버튼끼리 가깝게(근접) + 같은 색(유사)', params: { grouped: true } },
  ],
  init: ({ params }) => {
    const items = layout(params.grouped).map((it) => ({ ...it, w: BW }));
    const groups = groupByGap(items, MAX_GAP).map((g) => ({ items: g, kinds: [...new Set(g.map((it) => KIND[it.n]))] }));
    return { items, groups, f: 0 };
  },
  update(s, inp, { frame }) { s.f = frame; },
  trace: (s) => s.groups.map((g) => `${g.items.length}:${g.kinds.join('+')}`).join(' '),
  draw(ctx, s, { params }) {
    D.background(ctx, { hills: false, pit: false });
    card(ctx, 6, 40, 308, 134);
    D.text(ctx, '메뉴', 14, 50, { size: 9, color: '#5b616e' });
    const k = minJerk(s.f / ARRIVE);
    const colored = params.grouped;
    // 근접성: 계산한 묶음마다 점선 상자
    if (s.f >= SHOW_NEAR) {
      s.groups.forEach((g, i) => {
        const x0 = g.items[0].x - 4, x1 = g.items[g.items.length - 1].x + BW + 4;
        const mixed = g.kinds.length > 1;
        ctx.strokeStyle = mixed ? D.C.off : D.C.on; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
        D.roundRect(ctx, x0, ROW_Y - 6, x1 - x0, BH + 12, 6); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
        D.text(ctx, `묶음 ${i + 1}: 버튼 ${g.items.length}개`, (x0 + x1) / 2, ROW_Y - 16, { size: 9, color: D.C.white, bg: mixed ? D.C.off : D.C.on, align: 'center' });
        if (s.f >= SHOW_SIM) D.text(ctx, mixed ? '전투·시스템이 섞임' : `모두 ${g.kinds[0]}`, (x0 + x1) / 2, ROW_Y + BH + 16, { size: 9, color: mixed ? D.C.off : COLOR[g.kinds[0]], align: 'center' });
      });
    }
    s.items.forEach((it, i) => {
      const st = START[i];
      const x = st.x + (it.x - st.x) * k, y = st.y + (ROW_Y - st.y) * k;
      button(ctx, x, y, BW, BH, it.n, { fill: colored ? COLOR[KIND[it.n]] : '#5b6b8c', size: 10 });
    });
    if (s.f >= SHOW_NEAR) {
      D.text(ctx, `간격 ${MAX_GAP}px 이하를 한 묶음으로 계산 → 묶음 ${s.groups.length}개`, 14, 160, { size: 9, color: D.C.ink });
    }
    if (s.f >= SHOW_SIM) {
      D.text(ctx, colored ? '색: 주황 = 전투, 파랑 = 시스템' : '색: 모두 같음 → 종류를 구분할 단서 없음', 14, 30, { size: 9, color: D.C.white, bg: colored ? D.C.on : D.C.off });
    }
  },
};
