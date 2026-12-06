import { createInputPipeline } from '../src/core/resp.js';
import * as D from '../src/engine/draw.js';
import { slash } from '../src/engine/resp-ui.js';

const GROUND = 140;
const PRESSES = [30, 110];
const ANIM = 20; // 눈에 보이는 공격 동작 길이
const ms = (f) => Math.round((f * 1000) / 60);

export default {
  id: 'resp-latency',
  keys: ['attack'],
  frames: 170,
  variants: [
    { label: 'OFF', sub: '입력을 늦게 읽고, 앞 4프레임은 자세 그대로', params: { pollDelay: 1, hiddenWindup: 4, displayQueue: 2 } },
    { label: 'ON', sub: '입력부터 읽고, 첫 프레임에 바로 자세 변화', params: { pollDelay: 0, hiddenWindup: 0, displayQueue: 1 } },
  ],
  speed: (f) => (PRESSES.some((p) => f >= p - 2 && f < p + 16) ? 0.25 : 1),
  input: (f) => ({ attack: PRESSES.some((p) => f >= p && f < p + 3) }),
  init: ({ params }) => ({
    pipe: createInputPipeline({ ...params, length: params.hiddenWindup + ANIM }),
    stages: [
      ['입력 읽기', params.pollDelay],
      ['자세 그대로', params.hiddenWindup],
      ['화면 대기열', params.displayQueue],
    ],
    shown: null, pressAt: null, elapsed: 0, result: null, f: 0,
  }),
  update(s, inp, { frame }) {
    s.f = frame;
    s.shown = s.pipe.step(inp.attackPressed);
    if (inp.attackPressed) { s.pressAt = frame; s.result = null; }
    if (s.pressAt === null) return;
    s.elapsed = frame - s.pressAt;
    if (s.shown !== null) {
      s.result = s.elapsed;
      s.pressAt = null;
    }
  },
  trace: (s) => ({ shown: s.shown, result: s.result }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    // 파이프라인 단계 상자
    let at = 0;
    s.stages.forEach(([name, n], i) => {
      const x = 8 + i * 102, active = s.pressAt !== null && s.elapsed >= at && s.elapsed < at + n;
      ctx.fillStyle = active ? D.C.accent : n ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.5)';
      D.roundRect(ctx, x, 28, 96, 22, 5); ctx.fill();
      D.text(ctx, `${name} +${n}f`, x + 48, 39, { size: 10, align: 'center', color: n ? D.C.ink : '#9aa1ae' });
      if (i < 2) D.text(ctx, '→', x + 99, 39, { size: 9, align: 'center' });
      at += n;
    });
    // 공격 동작: u는 보이는 동작 시간
    const u = s.shown === null ? null : s.shown - params.hiddenWindup;
    let rot = 0, dx = 0, k = 0;
    if (u !== null && u < 4) { rot = -0.3; dx = -4; }
    else if (u !== null && u < 8) { rot = 0.35; dx = 6; k = 1 - (u - 4) / 4; }
    D.sprite(ctx, assets.hero, 130 + dx, GROUND + 1, 44, { rot });
    slash(ctx, 162, GROUND - 24, k);
    D.sprite(ctx, assets.blob, 200, GROUND + 1, 32, { flash: k });
    if (s.pressAt !== null) D.text(ctx, `누른 뒤 ${s.elapsed}프레임 · 아직 그대로`, 130, 92, { size: 10, color: D.C.ink, bg: D.C.accent, align: 'center' });
    if (s.result !== null) D.text(ctx, `입력 → 첫 반응 ${s.result}프레임 (${ms(s.result)}ms)`, 160, 164, { size: 11, color: D.C.white, bg: params.hiddenWindup ? D.C.off : D.C.on, align: 'center' });
  },
};
