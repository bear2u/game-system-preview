import { retention } from '../src/core/fun-c.js';
import * as D from '../src/engine/draw.js';
import { card, dot } from '../src/engine/fun-c-ui.js';

const N = 100;
const PLAY = 240; // 3분을 240프레임에 담는다
const STAGES = {
  off: [
    { name: '조작 설명 8개', newSkills: 8, dur: 60, scene: 'text' },
    { name: '바로 실전', danger: 1, dur: 90, scene: 'fight' },
    { name: '첫 보스', danger: 1, dur: 90, scene: 'boss' },
  ],
  on: [
    { name: '이동', newSkills: 1, dur: 36, scene: 'move' },
    { name: '점프', newSkills: 1, dur: 36, scene: 'jump' },
    { name: '공격', newSkills: 1, dur: 36, scene: 'attack' },
    { name: '첫 전투', danger: 0.5, dur: 66, scene: 'fight' },
    { name: '첫 보스', danger: 1, dur: 66, scene: 'boss' },
  ],
};
const ORDER = (() => { const r = D.rng(9); const a = Array.from({ length: N }, (_, i) => i); for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; })();
const CONTROLS = ['←→ 이동', 'Z 점프', 'X 공격', 'C 회피', 'V 막기', 'Q 아이템', 'M 지도', 'Esc 메뉴'];

function stageAt(stages, f) {
  let t = 0;
  for (let i = 0; i < stages.length; i++) {
    if (f < t + stages[i].dur) return { i, k: (f - t) / stages[i].dur };
    t += stages[i].dur;
  }
  return { i: stages.length - 1, k: 1 };
}

function drawScene(ctx, st, k, assets) {
  const x0 = 8, y0 = 66, w = 148, h = 106, gy = y0 + h - 18;
  card(ctx, x0, y0, w, h, '#dff1ff');
  ctx.fillStyle = '#8a5a3b'; ctx.fillRect(x0, gy, w, 18); ctx.fillStyle = D.C.grass; ctx.fillRect(x0, gy, w, 4);
  const hero = (x) => D.sprite(ctx, assets.hero, x, gy + 1, 30);
  const hint = (str) => D.text(ctx, str, x0 + w / 2, y0 + 12, { size: 9, color: D.C.white, bg: D.C.info, align: 'center' });
  if (st.scene === 'text') {
    card(ctx, x0 + 6, y0 + 6, w - 12, h - 12, 'rgba(27,31,39,0.88)');
    D.text(ctx, '조작법을 모두 읽으세요', x0 + w / 2, y0 + 16, { size: 9, color: D.C.accent, align: 'center' });
    CONTROLS.forEach((c, i) => D.text(ctx, c, x0 + 14 + (i % 2) * 66, y0 + 32 + Math.floor(i / 2) * 15, { size: 9, color: D.C.white }));
  } else if (st.scene === 'move') { hero(x0 + 24 + k * 90); hint('→ 를 눌러 걸어 보기'); }
  else if (st.scene === 'jump') {
    ctx.fillStyle = '#dff1ff'; ctx.fillRect(x0 + 70, gy, 22, 18);
    hero(x0 + 30 + Math.min(1, k * 1.4) * 80);
    hint('작은 틈: Z 로 점프');
  } else if (st.scene === 'attack') {
    hero(x0 + 40); D.sprite(ctx, assets.crate, x0 + 90, gy + 1, 22);
    hint('상자를 X 로 쳐 보기');
  } else if (st.scene === 'fight') {
    hero(x0 + 30);
    for (const [i, bx] of [100, 120, 138].entries()) if (st.danger === 1 || i < 2) D.sprite(ctx, assets.blob, x0 + bx - (st.danger === 1 ? 0 : 6), gy + 1, 20);
  } else if (st.scene === 'boss') {
    hero(x0 + 30); D.sprite(ctx, assets.blob, x0 + 106, gy + 1, 52);
  }
}

export default {
  id: 'fun-ftue',
  keys: [],
  frames: 270,
  variants: [
    { label: 'OFF', sub: '첫 화면에 조작 8개를 한 번에', params: { stages: 'off' } },
    { label: 'ON', sub: '하나씩 해 보고 익히면 다음', params: { stages: 'on' } },
  ],
  init: ({ params }) => {
    const stages = STAGES[params.stages];
    return { stages, after: retention(stages, N), f: 0, shown: N };
  },
  update(s, inp, { frame }) {
    s.f = Math.min(frame, PLAY - 1);
    const { i, k } = stageAt(s.stages, s.f);
    const before = i ? s.after[i - 1] : N;
    s.shown = frame >= PLAY ? s.after.at(-1) : before - Math.round((before - s.after[i]) * k);
  },
  trace: (s) => `${s.shown} ${s.after.join(',')}`,
  draw(ctx, s, { assets }) {
    D.background(ctx, { hills: false, pit: false });
    const { i: cur, k } = stageAt(s.stages, s.f);
    // 단계 띠
    const n = s.stages.length, gap = 4, bw = (304 - gap * (n - 1)) / n;
    s.stages.forEach((st, i) => {
      const x = 8 + i * (bw + gap);
      ctx.fillStyle = i === cur ? D.C.accent : i < cur ? '#c9cfdb' : 'rgba(255,255,255,0.85)';
      D.roundRect(ctx, x, 26, bw, 30, 5); ctx.fill();
      D.text(ctx, st.name, x + bw / 2, 36, { size: 9, align: 'center', weight: 800 });
      D.text(ctx, i < cur || s.f >= PLAY - 1 ? `→ ${s.after[i]}명` : i === cur ? '진행 중' : '→ ?', x + bw / 2, 49, { size: 8, align: 'center', color: i <= cur ? D.C.ink : 'rgba(27,31,39,0.35)' });
    });
    drawScene(ctx, s.stages[cur], k, assets);
    // 플레이어 100명
    card(ctx, 162, 66, 150, 106);
    const left = s.shown;
    const gone = new Set(ORDER.slice(0, N - left));
    for (let i = 0; i < N; i++) dot(ctx, 175 + (i % 10) * 13.5, 90 + Math.floor(i / 10) * 6.8, 2.8, gone.has(i) ? '#d3d7de' : D.C.info);
    D.text(ctx, `남은 플레이어 ${left}/${N}`, 170, 76, { size: 10, weight: 800, color: left >= 70 ? D.C.on : D.C.off });
    const sec = Math.round((s.f / PLAY) * 180);
    D.text(ctx, `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, 306, 76, { size: 9, align: 'right', color: '#5b616e' });
    D.text(ctx, '이탈률 가정 (시뮬레이션)', 237, 164, { size: 9, color: '#5b616e', align: 'center' });
  },
};
