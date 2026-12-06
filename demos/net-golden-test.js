import { renderHud, diffGrid, presenceChecks, HUD_W, HUD_H } from '../src/core/net-c.js';
import * as D from '../src/engine/draw.js';
import { tag, card } from '../src/engine/net-c-ui.js';

const CELL = 3.5;
const COLORS = ['#f4f6fa', '#1b1f27', '#e5484d', '#3e63dd', '#9aa1ae'];
const GOLD = { buttonY: 16 }, BROKEN = { buttonY: 2 };
const CHANGE_AT = 44; // 코드 변경: 버튼 위치를 위쪽 기준으로 계산
const CHECK_AT = 64;

function grid(ctx, g, x0, y0, diff = null, blink = false) {
  for (let y = 0; y < HUD_H; y++) for (let x = 0; x < HUD_W; x++) { ctx.fillStyle = COLORS[g[y][x]]; ctx.fillRect(x0 + x * CELL, y0 + y * CELL, CELL, CELL); }
  if (diff && blink) { ctx.fillStyle = 'rgba(229,72,77,0.75)'; for (const [x, y] of diff.cells) ctx.fillRect(x0 + x * CELL, y0 + y * CELL, CELL, CELL); }
}

export default {
  id: 'net-golden-test',
  keys: [],
  frames: 190,
  variants: [
    { label: 'OFF', sub: '단위 테스트: 요소가 있는지만 확인', params: { golden: false } },
    { label: 'ON', sub: '골든 이미지와 칸 단위 비교', params: { golden: true } },
  ],
  init: () => ({ golden: renderHud(GOLD), cur: renderHud(GOLD), build: 1, diff: { count: 0, cells: [] }, checks: [], f: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (frame === CHANGE_AT) { s.cur = renderHud(BROKEN); s.build = 2; }
    if (frame === CHECK_AT) {
      s.diff = diffGrid(s.golden, s.cur);
      s.checks = presenceChecks(s.cur);
    }
  },
  trace: (s) => ({ build: s.build, diff: s.diff.count, checks: s.checks.map((c) => c.ok) }),
  draw(ctx, s, { params }) {
    D.background(ctx, { pit: false });
    tag(ctx, '같은 코드 변경 · 실제로 격자를 비교 (시뮬레이션)', 30);
    const ly = 52;
    card(ctx, 4, 40, D.PANEL_W - 8, 102);
    const checked = s.f >= CHECK_AT;
    if (params.golden) {
      D.text(ctx, '저장된 정답 (골든)', 8, 46, { size: 8, color: '#6b7280' });
      grid(ctx, s.golden, 8, ly);
    } else {
      D.text(ctx, '단위 테스트', 8, 46, { size: 8, color: '#6b7280' });
      const list = s.checks.length ? s.checks : presenceChecks(s.golden);
      list.forEach((c, i) => {
        const vis = !checked || s.f >= CHECK_AT + i * 10;
        if (!vis) return;
        D.text(ctx, `${c.name}`, 12, ly + 12 + i * 20, { size: 10 });
        D.text(ctx, '통과', 136, ly + 12 + i * 20, { size: 9, color: D.C.white, bg: D.C.on, align: 'right' });
      });
    }
    D.text(ctx, `지금 화면 (빌드 #${s.build})`, 168, 46, { size: 8, color: '#6b7280' });
    const blink = params.golden && checked && Math.floor((s.f - CHECK_AT) / 8) % 2 === 0;
    grid(ctx, s.cur, 168, ly, params.golden && checked ? s.diff : null, blink);
    // 판정 줄
    let msg = '빌드 #2: 버튼 위치 계산을 바꿈 → 검사 중', ok = true;
    if (s.build === 1) msg = params.golden ? '빌드 #1: 골든과 차이 0칸 · 통과' : '빌드 #1: 테스트 3개 통과';
    else if (checked && s.f >= CHECK_AT + 26) {
      if (params.golden) { msg = `달라진 칸 ${s.diff.count}개 → 사람이 확인할 때까지 병합 멈춤`; ok = false; }
      else { msg = '3/3 통과 → 배포됨 · 버튼이 체력바를 가림'; ok = false; }
    }
    const bg = s.build === 1 ? D.C.on : !ok ? (params.golden ? D.C.accent : D.C.off) : 'rgba(27,31,39,0.7)';
    D.text(ctx, msg, D.PANEL_W / 2, 158, { size: 10, color: params.golden && !ok ? D.C.ink : D.C.white, bg, align: 'center' });
    D.drawPopups(ctx, s);
  },
};
