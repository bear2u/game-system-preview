import { createHistory, judgeShot } from '../src/core/net-a.js';
import { createChannel } from '../src/core/net.js';
import * as D from '../src/engine/draw.js';
import { simTag } from '../src/engine/net-a-ui.js';

// 쏜 사람 화면은 서버보다 12프레임(아래 지연 100ms + 보간 100ms) 늦은 적을 본다.
// 총알 메시지는 7프레임(전송 포함 100ms) 뒤 서버에 도착한다.
const VIEW_LAG = 12;
const UP = 7;
const AIM = 160;
const HALF_W = 12;
const TOP = 74; // 쏜 사람 화면 줄
const LOW = 140; // 서버 줄
const truth = (t) => 160 + 110 * Math.sin(t * 0.045 - 1.2);
// 쏜 사람 화면의 적이 조준선을 지나는 순간에 쏜다 (두 패널 같은 입력)
const FIRES = [];
for (let f = VIEW_LAG + 1; f < 230; f++) if (Math.sign(truth(f - VIEW_LAG) - AIM) !== Math.sign(truth(f - 1 - VIEW_LAG) - AIM)) FIRES.push(f);

export default {
  id: 'net-lagcomp',
  keys: ['fire'],
  frames: 216,
  variants: [
    { label: 'OFF', sub: '서버의 지금 위치로 판정', params: { rewind: false } },
    { label: 'ON', sub: '쏜 순간 화면으로 되감아 판정', params: { rewind: true } },
  ],
  input: (f) => ({ fire: FIRES.some((x) => f >= x && f < x + 4) }),
  init: () => {
    const history = createHistory(30);
    for (let t = -30; t <= 0; t++) history.record(t, { x: truth(t), y: 0 });
    return { history, up: createChannel({ latency: UP }), shots: 0, hits: 0, last: null, flash: [], f: 0 };
  },
  update(s, inp, { frame, params }) {
    s.f = frame;
    s.history.record(frame, { x: truth(frame), y: 0 });
    if (inp.firePressed) {
      s.up.send({ viewTime: frame - VIEW_LAG, firedAt: frame });
      s.flash.push({ x: AIM, y: TOP, t: 0, c: D.C.accent });
    }
    for (const m of s.up.tick()) {
      const r = judgeShot({ history: s.history, now: frame, viewTime: m.viewTime, rewind: params.rewind, aimX: AIM, halfW: HALF_W });
      s.shots++; if (r.hit) s.hits++;
      s.last = { ...r, at: frame, now: truth(frame) };
      const gap = Math.round(Math.abs(truth(frame) - AIM));
      D.popup(s, r.hit ? '서버 판정: 명중' : `서버 판정: 빗나감 (적은 이미 ${gap}px 이동)`, 160, LOW - 44, r.hit ? D.C.on : D.C.off, 60);
    }
    for (const fl of s.flash) fl.t++;
    s.flash = s.flash.filter((fl) => fl.t < 10);
  },
  trace: (s) => ({ shots: s.shots, hits: s.hits }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { hills: false, pit: false });
    // 줄 구분
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(0, TOP - 30, 320, 40);
    ctx.fillStyle = 'rgba(62,99,221,0.12)'; ctx.fillRect(0, LOW - 34, 320, 44);
    D.text(ctx, '쏜 사람 화면', 6, TOP - 22, { size: 9, color: D.C.white, bg: D.C.ink });
    D.text(ctx, '서버', 6, LOW - 26, { size: 9, color: D.C.white, bg: D.C.info });
    // 조준선
    ctx.strokeStyle = D.C.accent; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(AIM, TOP - 28); ctx.lineTo(AIM, LOW + 10); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
    // 쏜 사람 화면의 적 (12프레임 전 위치)
    D.sprite(ctx, assets.npc, truth(s.f - VIEW_LAG), TOP + 8, 30);
    // 서버의 지금 적
    D.sprite(ctx, assets.npc, truth(s.f), LOW + 8, 30);
    if (s.last && s.f - s.last.at < 50) {
      const k = s.last;
      ctx.strokeStyle = k.hit ? D.C.on : D.C.off; ctx.lineWidth = 2;
      ctx.strokeRect(k.x - HALF_W, LOW - 28, HALF_W * 2, 36); ctx.lineWidth = 1;
      if (params.rewind) D.sprite(ctx, assets.npc, k.x, LOW + 8, 30, { alpha: 0.35 });
      if (params.rewind) D.text(ctx, '되감은 위치', k.x, LOW + 16, { size: 8, color: D.C.white, bg: k.hit ? D.C.on : D.C.off, align: 'center' });
      else D.text(ctx, '판정한 위치', k.x, LOW + 16, { size: 8, color: D.C.white, bg: k.hit ? D.C.on : D.C.off, align: 'center' });
    }
    for (const fl of s.flash) {
      ctx.fillStyle = `rgba(255,178,36,${1 - fl.t / 10})`;
      ctx.beginPath(); ctx.arc(fl.x, fl.y, 6 + fl.t, 0, Math.PI * 2); ctx.fill();
    }
    simTag(ctx, params.rewind ? '왕복 200ms + 보간 100ms → 300ms 되감기 (시뮬레이션)' : '왕복 200ms + 보간 100ms (시뮬레이션)', 30);
    D.text(ctx, `명중 ${s.hits} / ${s.shots}발`, 8, 168, { size: 10, color: D.C.white, bg: s.hits === s.shots ? D.C.on : D.C.off });
    D.text(ctx, '쏜 사람은 매번 조준선 위의 적을 쐈다', 312, 168, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'right' });
    D.drawPopups(ctx, s);
  },
};
