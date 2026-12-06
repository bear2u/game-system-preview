import { jumpLead } from '../src/core/fun-c.js';
import { step } from '../src/core/platformer.js';
import * as D from '../src/engine/draw.js';
import { heroBody, drawHero } from '../src/engine/presets.js';
import { card } from '../src/engine/fun-c-ui.js';

const GROUND = 130;
const EDGE = 150, FAR = 196;
const START_X = 96;
const LEARN = { first: 64, best: 8, rate: 0.4 };
const READ = 72;  // 설명 글을 읽는 시간 (OFF)
const solidsFor = (safe) => [
  { x: 0, y: GROUND, w: EDGE, h: 50 }, { x: FAR, y: GROUND, w: 124, h: 50 },
  ...(safe ? [{ x: EDGE, y: 158, w: FAR - EDGE, h: 22 }] : []),
];

export default {
  id: 'fun-learn-by-doing',
  keys: [],
  frames: 300,
  variants: [
    { label: 'OFF', sub: '설명 글을 읽고, 실패하면 죽음', params: { safe: false, read: READ, reset: 34 } },
    { label: 'ON', sub: '글 없이 얕은 틈에서 바로 해 보기', params: { safe: true, read: 0, reset: 14 } },
  ],
  init: ({ params }) => ({ body: heroBody(START_X, GROUND), attempts: 0, deaths: 0, wait: params.read, phase: params.read ? 'read' : 'run', pressAt: null, crossed: null, solids: solidsFor(params.safe), jumpHeld: false, flash: 0 }),
  update(s, inp, { frame, params }) {
    if (s.flash) s.flash--;
    if (s.wait > 0) { s.wait--; if (s.wait === 0) { s.phase = 'run'; s.body = heroBody(START_X, GROUND); } return; }
    const b = s.body;
    const cx = b.x + b.w / 2;
    const lead = jumpLead(s.attempts, LEARN);
    // 가상의 플레이어: 오른쪽으로 걷다가 '이쯤이다' 싶은 곳에서 점프
    const jump = s.crossed === null && b.grounded && cx >= EDGE - lead && cx < EDGE;
    if (jump && s.pressAt === null) s.pressAt = Math.round(EDGE - cx);
    step(b, { right: !(s.crossed !== null && cx > 282), jump, jumpPressed: jump }, { solids: s.solids }, {});
    if (b.grounded && s.pressAt !== null) {
      const ok = b.x >= FAR - b.w / 2 && b.y + b.h <= GROUND + 1;
      s.attempts++;
      if (ok) { s.crossed = frame; D.popup(s, `${s.attempts}번째 시도에 성공!`, 230, 96, D.C.on, 120); }
      else { D.popup(s, '빠졌다! 바로 다시', 172, 110, D.C.info, 30); s.wait = params.reset; }
      s.pressAt = null;
    }
    if (!params.safe && b.y > GROUND + 4 && s.wait === 0 && s.crossed === null) {
      s.deaths++; s.attempts++; s.pressAt = null; s.wait = params.reset; s.flash = 12;
      D.popup(s, '가시에 찔려 죽음', 172, 110, D.C.off, 34);
    }
  },
  trace: (s) => `${s.phase} x=${Math.round(s.body.x)} y=${Math.round(s.body.y)} att=${s.attempts} deaths=${s.deaths} crossed=${s.crossed}`,
  draw(ctx, s, { assets, params, frame }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, s.solids);
    if (!params.safe) {
      ctx.fillStyle = '#2b2f3a'; ctx.fillRect(EDGE, GROUND + 10, FAR - EDGE, 50);
      ctx.fillStyle = '#c9cfdb';
      for (let x = EDGE + 2; x < FAR - 4; x += 9) { ctx.beginPath(); ctx.moveTo(x, 180); ctx.lineTo(x + 4.5, 160); ctx.lineTo(x + 9, 180); ctx.fill(); }
    }
    // 깃발
    ctx.fillStyle = D.C.ink; ctx.fillRect(292, 92, 3, 38);
    ctx.fillStyle = D.C.on; ctx.beginPath(); ctx.moveTo(295, 92); ctx.lineTo(308, 98); ctx.lineTo(295, 104); ctx.fill();
    if (s.phase === 'read' || !(s.wait > 0 && !params.safe)) drawHero(ctx, assets, s.body, { height: 38 });
    // 지금 생각하는 점프 위치
    if (s.phase !== 'read' && s.crossed === null) {
      const lx = EDGE - jumpLead(s.attempts, LEARN);
      ctx.fillStyle = D.C.accent; ctx.fillRect(lx - 1, GROUND - 4, 3, 8);
      D.text(ctx, '여기서 점프', lx, GROUND + 12, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'center' });
    }
    if (s.phase === 'read' && s.wait > 0) {
      card(ctx, 26, 58, 268, 64, 'rgba(27,31,39,0.88)');
      D.text(ctx, '도움말', 38, 70, { size: 10, color: D.C.accent });
      D.text(ctx, 'Z 를 누르면 뛰어오릅니다. 구덩이 가장자리', 38, 86, { size: 10, color: D.C.white });
      D.text(ctx, '바로 앞에서 누르면 건널 수 있습니다.', 38, 102, { size: 10, color: D.C.white });
      D.text(ctx, `읽는 중 ${((READ - s.wait) / 60).toFixed(1)}초`, 286, 70, { size: 8, color: '#c9cfdb', align: 'right' });
    }
    if (s.flash) { ctx.fillStyle = `rgba(229,72,77,${(s.flash / 12) * 0.4})`; ctx.fillRect(0, 0, D.PANEL_W, D.PANEL_H); }
    card(ctx, 8, 24, 150, 30);
    const t = ((s.crossed ?? frame) / 60).toFixed(1);
    D.text(ctx, `시도 ${s.attempts} · 죽음 ${s.deaths}`, 14, 33, { size: 10, weight: 800, color: s.deaths ? D.C.off : D.C.ink });
    D.text(ctx, s.crossed !== null ? `건넌 시각 ${t}초` : `아직 못 건넘 ${t}초`, 14, 46, { size: 9, color: s.crossed !== null ? D.C.on : '#5b616e' });
    D.text(ctx, '가상의 플레이어 (시뮬레이션)', D.PANEL_W - 8, 172, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'right' });
    D.drawPopups(ctx, s);
  },
};
