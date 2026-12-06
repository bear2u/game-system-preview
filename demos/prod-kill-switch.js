import { createGame, tickGame } from '../src/core/prod.js';
import * as D from '../src/engine/draw.js';
import { tag, card, mono, verdict, MUTED } from '../src/engine/prod-ui.js';

// 눈 내리기 이벤트에 버그: 눈송이를 지우지 않아 메모리가 프레임마다 0.5MB씩 샌다(30MB → 100MB면 꺼짐).
const KILL = '킬 스위치';
const KILL_AT = 80;
const GAME = { mem: 30, memMax: 100, leak: 0.5 };
const G = 150;
export const KS = { KILL_AT, GAME };

export default {
  id: 'prod-kill-switch',
  keys: [KILL],
  frames: 230,
  input: (f) => ({ [KILL]: f >= KILL_AT && f < KILL_AT + 12 }),
  variants: [
    { label: 'OFF', sub: '이벤트가 코드에 박혀 있음', params: { flagged: false } },
    { label: 'ON', sub: '이벤트를 원격 플래그로 감쌈', params: { flagged: true } },
  ],
  init: () => ({ g: createGame(GAME), flags: { snowEvent: true }, prev: false, f: 0, killedAt: null, ignored: false }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    const k = !!inp[KILL];
    if (k && !s.prev) {
      s.flags.snowEvent = false;
      s.killedAt = frame;
      if (params.flagged) D.popup(s, '플래그 snow_event = 끔', 160, 96, D.C.on, 50);
      else { s.ignored = true; D.popup(s, '끌 스위치가 없음', 160, 96, D.C.off, 50); }
    }
    s.prev = k;
    tickGame(s.g, s.flags, { flagged: params.flagged });
  },
  trace: (s) => ({ alive: s.g.alive, mem: +s.g.mem.toFixed(1), snow: s.g.snow, crashAt: s.g.crashAt, t: s.g.t }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: G, w: D.PANEL_W, h: 30 }]);
    const g = s.g;
    // 눈송이(이벤트 기능): 화면에는 최근 것만 보이지만 메모리에는 전부 남아 있다
    ctx.fillStyle = '#ffffff';
    const vis = Math.min(g.snow, 26);
    for (let i = 0; i < vis; i++) {
      const id = g.snow - i;
      const x = (id * 53) % 300 + 10;
      const y = 44 + ((id * 7 + g.t * 0.6) % 100);
      ctx.fillRect(x, y, 3, 3);
    }
    // 주인공(이동 기능)과 코인(코인 기능)
    const hx = 160 + Math.sin(g.t * 0.05) * 90;
    for (let i = 0; i < 4; i++) {
      const cx = 70 + i * 60;
      if (Math.abs(cx - hx) > 14) D.sprite(ctx, assets.gem, cx, G - 6, 12);
    }
    D.sprite(ctx, assets.hero, hx, G + 1, 26, { flip: Math.cos(g.t * 0.05) < 0 });
    // 기능 목록과 메모리
    card(ctx, 6, 22, 128, 52);
    D.text(ctx, params.flagged ? '원격 플래그' : '기능 (코드에 고정)', 12, 30, { size: 9, color: MUTED });
    const evOn = params.flagged ? s.flags.snowEvent : true;
    const rows = [['이동', true], ['코인 줍기', true], ['눈 내리기 이벤트', evOn]];
    rows.forEach(([name, on], i) => {
      const y = 43 + i * 11;
      const live = on && g.alive;
      D.text(ctx, name, 12, y, { size: 9, color: i === 2 ? D.C.off : D.C.ink });
      D.text(ctx, live ? '동작' : on ? '멈춤' : '꺼짐', 128, y, { size: 8, color: D.C.white, bg: live ? D.C.on : i === 2 && !on ? MUTED : D.C.off, align: 'right', pad: 2 });
    });
    tag(ctx, '같은 버그 · 원격 설정 (시뮬레이션)', 30);
    card(ctx, 140, 40, 174, 22);
    const frac = Math.min(1, g.mem / g.memMax);
    D.text(ctx, '메모리', 146, 51, { size: 9, color: MUTED });
    D.bar(ctx, 180, 47, 80, 8, frac, frac > 0.85 ? D.C.off : frac > 0.6 ? D.C.accent : D.C.on);
    mono(ctx, `${Math.round(g.mem)}/${g.memMax}MB`, 308, 51, { size: 8, align: 'right' });
    if (!g.alive) {
      ctx.fillStyle = 'rgba(20,24,32,0.82)';
      ctx.fillRect(0, 70, D.PANEL_W, 110);
      D.text(ctx, `메모리 부족으로 게임 꺼짐 (${(g.crashAt / 60).toFixed(2)}초)`, 160, 100, { size: 13, color: D.C.white, align: 'center' });
      D.text(ctx, '고친 빌드를 다시 배포할 때까지 기다림', 160, 122, { size: 10, color: '#c9cfdb', align: 'center' });
      D.text(ctx, '빌드 → 스토어 심사 → 업데이트: 약 2일', 160, 140, { size: 9, color: '#c9cfdb', align: 'center' });
    }
    if (params.flagged && s.killedAt !== null) verdict(ctx, `재배포 없이 이벤트만 꺼짐 · 메모리 ${Math.round(g.mem)}MB · 게임 계속`, true, 168);
    else if (!params.flagged && g.alive) verdict(ctx, s.ignored ? '스위치를 눌러도 이벤트가 계속 돈다' : '메모리가 계속 샌다', false, 168);
    D.drawPopups(ctx, s);
  },
};
