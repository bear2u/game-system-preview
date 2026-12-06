import { rankScores, checkRankProperty, genScores, shrink } from '../src/core/net-c.js';
import * as D from '../src/engine/draw.js';
import { tag, card, mono } from '../src/engine/net-c-ui.js';

// 테스트도 같은 값을 쓴다
export const PROP = {
  seed: 17, maxLen: 6, maxVal: 99,
  start: 16, every: 8, shrinkEvery: 14,
  examples: [[30, 10, 20], [5], []],
};
const fails = (xs) => !checkRankProperty(xs).ok;

// 막대 줄: 값마다 막대, missing에 있는 값은 빨간 점선으로
function bars(ctx, xs, x, y, missing = []) {
  xs.forEach((v, i) => {
    const h = 6 + (v / 99) * 30, bx = x + i * 19;
    ctx.fillStyle = D.C.info; ctx.fillRect(bx, y - h, 14, h);
    D.text(ctx, String(v), bx + 7, y + 7, { size: 8, align: 'center' });
  });
  missing.forEach((v, k) => {
    const h = 6 + (v / 99) * 30, bx = x + (xs.length + k) * 19;
    ctx.setLineDash([2, 2]); ctx.strokeStyle = D.C.off; ctx.strokeRect(bx, y - h, 14, h); ctx.setLineDash([]);
    D.text(ctx, String(v), bx + 7, y + 7, { size: 8, align: 'center', color: D.C.off });
  });
}
const lost = (input, out) => { const rest = [...out]; return input.filter((v) => { const i = rest.indexOf(v); if (i < 0) return true; rest.splice(i, 1); return false; }); };

export default {
  id: 'net-property-test',
  keys: [],
  frames: 180,
  variants: [
    { label: 'OFF', sub: '예시 테스트 3개를 손으로', params: { prop: false } },
    { label: 'ON', sub: '속성 기반: 성질을 적고 무작위 입력', params: { prop: true } },
  ],
  init: () => ({ rand: D.rng(PROP.seed), n: 0, cur: null, log: [], failAt: null, steps: null, shown: 0, f: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (frame < PROP.start) return;
    if (s.steps) {
      if ((frame - s.failAt) % PROP.shrinkEvery === 0 && s.shown < s.steps.length - 1) {
        s.shown++;
        s.cur = { input: s.steps[s.shown], ...checkRankProperty(s.steps[s.shown]) };
      }
      return;
    }
    if ((frame - PROP.start) % PROP.every !== 0) return;
    if (s.steps && s.shown === s.steps.length - 1) {
      const min = s.steps.at(-1);
      D.text(ctx, `최소 반례 [${min.join(', ')}] → [${rankScores(min).join(', ')}]`, D.PANEL_W - 12, 158, { size: 9, color: D.C.white, bg: D.C.off, align: 'right' });
    }
    if (!params.prop && s.n >= PROP.examples.length) return;
    const input = params.prop ? genScores(s.rand, PROP.maxLen, PROP.maxVal) : PROP.examples[s.n];
    s.n++;
    s.cur = { input, ...checkRankProperty(input) };
    s.log.push({ n: s.n, ok: s.cur.ok });
    if (!s.cur.ok) { s.failAt = frame; s.steps = shrink(input, fails); D.popup(s, `${s.n}번째 무작위 입력에서 깨짐`, 230, 150, D.C.off, 50); }
  },
  trace: (s) => ({ n: s.n, failAt: s.failAt, steps: s.steps && s.steps.map((x) => x.join(',')) }),
  draw(ctx, s, { params }) {
    D.background(ctx, { pit: false });
    tag(ctx, '같은 점수가 사라지는 정렬 버그 · 실제 실행 (시뮬레이션)', 30);
    card(ctx, 6, 40, D.PANEL_W - 12, 20);
    D.text(ctx, params.prop ? '성질: 결과 개수 = 입력 개수, 큰 점수부터' : '예시: [30,10,20] → [30,20,10], [5], []', 12, 50, { size: 9, color: D.C.info });
    // 지금 검사하는 입력과 결과
    card(ctx, 6, 66, D.PANEL_W - 12, 62);
    if (s.cur) {
      const out = rankScores(s.cur.input);
      D.text(ctx, s.steps && s.shown > 0 ? `축소 ${s.shown}단계` : `입력 #${s.n}`, 12, 74, { size: 8, color: '#6b7280' });
      bars(ctx, s.cur.input, 12, 114);
      D.text(ctx, '→', 140, 100, { size: 12, align: 'center' });
      D.text(ctx, '결과', 156, 74, { size: 8, color: '#6b7280' });
      bars(ctx, out, 156, 114, lost(s.cur.input, out));
      D.text(ctx, s.cur.ok ? '성질 지킴' : `깨짐: ${s.cur.why}`, D.PANEL_W - 12, 74, { size: 8, color: D.C.white, bg: s.cur.ok ? D.C.on : D.C.off, align: 'right' });
    }
    // 아래 기록
    card(ctx, 6, 134, D.PANEL_W - 12, 38);
    const passed = s.log.filter((l) => l.ok).length;
    D.text(ctx, `검사 ${s.log.length}번 · 통과 ${passed}`, 12, 143, { size: 9 });
    s.log.slice(-14).forEach((l, i) => { ctx.fillStyle = l.ok ? D.C.on : D.C.off; ctx.fillRect(12 + i * 9, 152, 7, 12); });
    if (s.steps && s.shown === s.steps.length - 1) {
      const min = s.steps.at(-1);
      D.text(ctx, `최소 반례 [${min.join(', ')}] → [${rankScores(min).join(', ')}]`, D.PANEL_W - 12, 158, { size: 9, color: D.C.white, bg: D.C.off, align: 'right' });
    }
    if (!params.prop && s.n >= PROP.examples.length) D.text(ctx, '모두 통과 → 같은 점수 경우를 시험 못 함', D.PANEL_W - 12, 158, { size: 9, color: D.C.white, bg: D.C.off, align: 'right' });
    D.drawPopups(ctx, s);
  },
};
