import { regressionGate } from '../src/core/net-c.js';
import * as D from '../src/engine/draw.js';
import { tag, card } from '../src/engine/net-c-ui.js';

const BUDGET = 16.7;
// 두 패널에 같은 커밋 4개
const COMMITS = [
  { name: '점프 소리 추가', passed: 40, total: 40, frameMs: 15.2 },
  { name: '코요테 리팩터링', passed: 39, total: 40, frameMs: 15.3, bug: '버그 #42 재발' },
  { name: '그림자 품질 올림', passed: 40, total: 40, frameMs: 19.4, bug: '프레임 저하' },
  { name: '메뉴 글꼴 수정', passed: 40, total: 40, frameMs: 15.1 },
];
const START = 10, GAP = 40, SPEED = 3; // 프레임당 px
const TRACK_Y = 114, TEST_X = 110, GATE_X = 190, SHIP_X = 268;

export default {
  id: 'net-regression-gate',
  keys: [],
  frames: 230,
  variants: [
    { label: '개념', color: D.C.off, sub: '게이트 없음: 테스트 결과와 상관없이 배포', params: { enabled: false } },
    { label: '개념', color: D.C.on, sub: '회귀 게이트: 실패하면 자동으로 막음', params: { enabled: true } },
  ],
  init: () => ({ cards: [], shipped: [], blocked: [], f: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    COMMITS.forEach((c, i) => { if (frame === START + i * GAP) s.cards.push({ ...c, x: 40, y: TRACK_Y, state: 'moving', res: null }); });
    for (const c of s.cards) {
      if (c.state === 'moving') {
        c.x += SPEED;
        if (!c.res && c.x >= TEST_X) c.res = regressionGate(c, { enabled: params.enabled, budgetMs: BUDGET });
        if (c.x >= GATE_X && !c.res.pass) { c.state = 'blocked'; c.x = GATE_X - 58 + s.blocked.length * 48; s.blocked.push(c); D.popup(s, `막힘: ${c.res.reasons[0]}`, 244, 70, D.C.on, 50); }
        else if (c.x >= SHIP_X) {
          c.state = 'shipped'; s.shipped.push(c);
          if (c.bug) D.popup(s, `배포됨: ${c.bug}`, 244, 70, D.C.off, 50);
        }
      } else if (c.state === 'blocked' && c.y < 152) c.y += 2;
    }
  },
  trace: (s) => ({ shipped: s.shipped.map((c) => c.name), blocked: s.blocked.map((c) => c.name) }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: 160, w: D.PANEL_W, h: 20 }]);
    tag(ctx, '같은 커밋 4개 · 테스트 40개 + 프레임 예산 16.7ms', 30);
    // 선로와 정거장
    ctx.fillStyle = 'rgba(27,31,39,0.25)'; ctx.fillRect(0, TRACK_Y + 9, D.PANEL_W, 3);
    D.text(ctx, '테스트', TEST_X, TRACK_Y + 22, { size: 9, color: D.C.white, bg: D.C.info, align: 'center' });
    if (params.enabled) {
      ctx.fillStyle = D.C.ink; ctx.fillRect(GATE_X + 18, TRACK_Y - 18, 4, 34);
      D.text(ctx, '게이트', GATE_X + 20, TRACK_Y + 22, { size: 9, color: D.C.white, bg: D.C.on, align: 'center' });
    }
    D.sprite(ctx, assets.tower, SHIP_X + 30, 161, 56);
    D.text(ctx, '배포', SHIP_X + 30, 152, { size: 9, color: D.C.white, bg: D.C.ink, align: 'center' });
    // 커밋 카드
    for (const c of s.cards) {
      if (c.state === 'shipped') continue;
      const bad = c.res && c.res.reasons.length > 0;
      ctx.fillStyle = !c.res ? '#ffffff' : bad ? '#ffd9da' : '#d5f2e1';
      D.roundRect(ctx, c.x - 22, c.y - 9, 44, 18, 4); ctx.fill();
      ctx.strokeStyle = !c.res ? D.C.ink : bad ? D.C.off : D.C.on; ctx.lineWidth = 1.5; ctx.stroke(); ctx.lineWidth = 1;
      D.text(ctx, `#${COMMITS.findIndex((x) => x.name === c.name) + 1}`, c.x, c.y, { size: 9, align: 'center' });
      if (c.state === 'moving') {
        const label = c.res ? (bad ? c.res.reasons[0].replace(' > 16.7ms', '') : `${c.passed}/${c.total} · ${c.frameMs}ms`) : c.name;
        D.text(ctx, label, c.x, c.y - 17, { size: 8, align: 'center', color: !c.res ? D.C.ink : bad ? D.C.off : D.C.on });
      }
    }
    // 위 카드: 배포된 것
    card(ctx, 4, 40, 162, 46);
    const last = s.shipped.at(-1);
    D.text(ctx, `배포된 빌드: ${last ? `#${COMMITS.indexOf(COMMITS.find((x) => x.name === last.name)) + 1} ${last.name}` : '없음'}`, 9, 50, { size: 9 });
    const bugs = s.shipped.filter((c) => c.bug);
    D.text(ctx, `플레이어에게 간 회귀 ${bugs.length}개`, 9, 64, { size: 10, color: D.C.white, bg: bugs.length ? D.C.off : D.C.on });
    if (bugs.length) D.text(ctx, bugs.map((c) => c.bug).join(', '), 9, 79, { size: 8, color: D.C.off });
    if (s.blocked.length) D.text(ctx, `막은 커밋 ${s.blocked.length}개 (배포는 이전 빌드 유지)`, 9, 79, { size: 8, color: D.C.on });
    D.drawPopups(ctx, s);
  },
};
