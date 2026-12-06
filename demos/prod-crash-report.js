import { groupCrashes } from '../src/core/prod.js';
import * as D from '../src/engine/draw.js';
import { plainBg, tag, card, mono, MUTED } from '../src/engine/prod-ui.js';

// 같은 크래시 40건이 두 패널에 똑같이 일어난다. 원인 4가지(비율 고정), 줄 번호·빌드·기기는 D.rng로 섞는다.
const CAUSES = [
  { error: 'NullReference', fn: 'Inventory.open', file: 'inv.js', line: 212, w: 0.5, builds: ['1.4.2'] },
  { error: 'OutOfMemory', fn: 'Texture.load', file: 'tex.js', line: 88, w: 0.28, builds: ['1.4.1', '1.4.2'], low: true },
  { error: 'IndexOutOfRange', fn: 'Quest.reward', file: 'quest.js', line: 41, w: 0.15, builds: ['1.4.2'] },
  { error: 'Timeout', fn: 'Save.cloudSync', file: 'save.js', line: 19, w: 0.07, builds: ['1.4.1', '1.4.2'] },
];
const DEVICES = ['Galaxy A12', 'iPhone 11', 'Pixel 6', 'Galaxy S21'];
function makeReports(n, seed) {
  const rand = D.rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    let u = rand(), c = CAUSES[0];
    for (const q of CAUSES) { if (u < q.w) { c = q; break; } u -= q.w; }
    const device = c.low && rand() < 0.8 ? 'Galaxy A12' : DEVICES[Math.floor(rand() * DEVICES.length)];
    const build = c.builds[Math.floor(rand() * c.builds.length)];
    out.push({ error: c.error, stack: [`${c.fn} (${c.file}:${c.line + Math.floor(rand() * 3)}:${1 + Math.floor(rand() * 9)})`, 'Game.update (game.js:77:5)'], build, device });
  }
  return out;
}
export const REPORTS = makeReports(40, 11);
const RAW = new Set(REPORTS.map((r) => r.stack[0])).size; // 줄·열 번호까지 같은 스택 문자열 종류
const START = 10, EVERY = 4;
const REVIEWS = ['★1 자꾸 꺼져요', '★2 가끔 튕김', '★1 업데이트하고 안 됨', '★1 렉 걸리다 꺼짐', '★2 가방 열면…?'];

export default {
  id: 'prod-crash-report',
  keys: [],
  frames: 230,
  variants: [
    { label: '개념', color: D.C.off, sub: '리포팅 없음: 리뷰로만 앎', params: { reporting: false } },
    { label: '개념', color: D.C.on, sub: '크래시마다 스택·빌드·기기 자동 수집', params: { reporting: true } },
  ],
  init: () => ({ n: 0, groups: [], last: null, f: 0 }),
  update(s, inp, { frame }) {
    s.f = frame;
    const n = Math.max(0, Math.min(REPORTS.length, Math.floor((frame - START) / EVERY) + 1));
    if (n !== s.n) {
      s.n = n;
      s.last = REPORTS[n - 1];
      s.groups = groupCrashes(REPORTS.slice(0, n));
    }
  },
  trace: (s) => ({ n: s.n, groups: s.groups.map((g) => `${g.sig}:${g.count}`).join(' | ') }),
  draw(ctx, s, { params }) {
    plainBg(ctx);
    tag(ctx, `같은 크래시 ${s.n}건이 일어남`, 30);
    if (!params.reporting) {
      // 개발자가 아는 것: 스토어 리뷰 몇 줄
      card(ctx, 6, 40, D.PANEL_W - 12, 106);
      D.text(ctx, '개발자가 받는 것: 스토어 리뷰', 12, 50, { size: 9, color: MUTED });
      const k = Math.min(REVIEWS.length, Math.floor(s.n / 8));
      for (let i = 0; i < k; i++) D.text(ctx, REVIEWS[i], 16, 66 + i * 16, { size: 10 });
      for (let i = 0; i < k; i++) D.text(ctx, '어디서? 어떤 기기?', 300, 66 + i * 16, { size: 9, color: MUTED, align: 'right' });
      D.text(ctx, s.n ? `크래시 ${s.n}건 중 원인을 아는 것 0건` : '플레이 중…', D.PANEL_W / 2, 164, { size: 10, color: D.C.white, bg: s.n ? D.C.off : 'rgba(27,31,39,0.7)', align: 'center' });
      return;
    }
    // 방금 들어온 리포트
    card(ctx, 6, 40, D.PANEL_W - 12, 34);
    if (s.last) {
      mono(ctx, `#${s.n} ${s.last.error} at ${s.last.stack[0]}`, 12, 50, { size: 8, color: D.C.off });
      mono(ctx, `빌드 ${s.last.build} · ${s.last.device}`, 12, 63, { size: 8, color: MUTED });
    } else D.text(ctx, '플레이 중…', 12, 56, { size: 9, color: MUTED });
    // 같은 원인끼리 묶어 개수 순
    card(ctx, 6, 78, D.PANEL_W - 12, 74);
    const max = Math.max(1, ...s.groups.map((g) => g.count));
    s.groups.slice(0, 4).forEach((g, i) => {
      const y = 88 + i * 19;
      const builds = Object.keys(g.builds).sort().join('/');
      const top = Object.entries(g.devices).sort((a, b) => b[1] - a[1])[0];
      mono(ctx, `${i + 1}. ${g.sig.replace(' @ ', ' @')}`, 12, y, { size: 8 });
      ctx.fillStyle = i === 0 ? D.C.off : '#9aa1ae';
      ctx.fillRect(178, y - 4, 36 * (g.count / max), 8);
      mono(ctx, `${g.count}건`, 246, y, { size: 8, align: 'right' });
      mono(ctx, `${builds}`, 310, y, { size: 7, color: MUTED, align: 'right' });
      if (g.first.error === 'OutOfMemory' && top) mono(ctx, `기기: ${top[0]} ${top[1]}건`, 178, y + 8, { size: 7, color: MUTED });
    });
    const g0 = s.groups[0];
    if (s.n === REPORTS.length && g0) D.text(ctx, `스택 ${RAW}종 → 원인 ${s.groups.length}개 · ${g0.first.stack[0].split(' ')[0]} ${g0.count}건부터`, D.PANEL_W / 2, 164, { size: 10, color: D.C.white, bg: D.C.on, align: 'center' });
    else D.text(ctx, '줄 번호가 달라도 같은 함수·같은 오류면 한 묶음', D.PANEL_W / 2, 164, { size: 10, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'center' });
  },
};
