import { buildFor } from '../src/core/resp.js';
import * as D from '../src/engine/draw.js';
import { card, simTag } from '../src/engine/resp-ui.js';

const SWITCH = 120; // 이 프레임에 저사양 → 고사양 기기로 바꿔 실행
const DEVICES = [{ name: '저사양 기기', caps: { reflection: false } }, { name: '고사양 기기', caps: { reflection: true } }];
const FEATURES = [{ name: 'menu', needs: null }, { name: 'reflection', needs: 'reflection' }];
const MENU = ['시작', '설정', '종료'];
const SCR = { x: 60, y: 40, w: 200, h: 104 };
const WATER = SCR.y + 70;
const TOWER_X = SCR.x + 150;

function menu(ctx, sel) {
  D.text(ctx, '모험의 탑', SCR.x + 12, SCR.y + 18, { size: 13, color: D.C.white, weight: 800 });
  MENU.forEach((m, i) => {
    const y = SCR.y + 36 + i * 13;
    D.text(ctx, i === sel ? `▶ ${m}` : `   ${m}`, SCR.x + 16, y, { size: 10, color: i === sel ? D.C.accent : '#c9cfdb' });
  });
}

export default {
  id: 'resp-progressive',
  keys: ['down'],
  frames: 240,
  variants: [
    { label: 'OFF', sub: '고사양 전제로 만듦: 반사 없으면 실행 불가', params: { strategy: 'high-only' } },
    { label: 'ON', sub: '기본 메뉴는 어디서나, 반사는 되는 기기만', params: { strategy: 'progressive' } },
  ],
  input: (f) => ({ down: [30, 60, 90, 150, 180, 210].some((p) => f >= p && f < p + 4) }),
  init: () => ({ sel: 0, f: 0, dev: 0, build: null }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    s.dev = frame < SWITCH ? 0 : 1;
    if (frame === SWITCH) s.sel = 0;
    s.build = buildFor(DEVICES[s.dev].caps, FEATURES, params.strategy);
    if (inp.downPressed && s.build.runs) s.sel = (s.sel + 1) % MENU.length;
  },
  trace: (s) => ({ dev: s.dev, ...s.build, sel: s.sel }),
  draw(ctx, s, { params, assets }) {
    D.background(ctx, { hills: false, pit: false });
    const build = s.build || buildFor(DEVICES[0].caps, FEATURES, params.strategy);
    const dev = DEVICES[s.dev];
    D.text(ctx, dev.name, SCR.x - 4, 31, { size: 10, color: D.C.white, bg: s.dev ? D.C.info : '#5b616e' });
    // 기기 화면
    ctx.fillStyle = '#2c3340'; D.roundRect(ctx, SCR.x - 6, SCR.y - 2, SCR.w + 12, SCR.h + 8, 8); ctx.fill();
    ctx.fillStyle = '#1e2a44'; ctx.fillRect(SCR.x, SCR.y + 4, SCR.w, SCR.h - 2);
    ctx.save(); ctx.beginPath(); ctx.rect(SCR.x, SCR.y + 4, SCR.w, SCR.h - 2); ctx.clip();
    if (!build.runs) {
      D.text(ctx, '실행할 수 없음', SCR.x + 100, SCR.y + 44, { size: 12, color: D.C.white, bg: D.C.off, align: 'center' });
      D.text(ctx, '반사 효과를 지원하지 않는 기기', SCR.x + 100, SCR.y + 66, { size: 9, color: '#c9cfdb', align: 'center' });
    } else {
      ctx.fillStyle = '#16315a'; ctx.fillRect(SCR.x, WATER, SCR.w, SCR.h);
      D.sprite(ctx, assets.tower, TOWER_X, WATER + 2, 58);
      if (build.features.includes('reflection')) {
        // 물에 비친 탑: 위아래를 뒤집고 2px 줄마다 살짝 흔든다
        for (let y = 0; y < 36; y += 2) {
          ctx.save();
          ctx.beginPath(); ctx.rect(SCR.x, WATER + y, SCR.w, 2); ctx.clip();
          D.sprite(ctx, assets.tower, TOWER_X + Math.sin(s.f * 0.15 + y * 0.6) * 2, WATER, 58, { sy: -1, alpha: 0.45 });
          ctx.restore();
        }
      }
      menu(ctx, s.sel);
    }
    ctx.restore();
    // 기능 목록
    card(ctx, 8, 152, 304, 22);
    const menuOn = build.features.includes('menu'), refl = build.features.includes('reflection');
    D.text(ctx, `메뉴 ${menuOn ? '동작' : '없음'}`, 90, 163, { size: 10, color: D.C.white, bg: menuOn ? D.C.on : D.C.off, align: 'center' });
    D.text(ctx, `반사 효과 ${refl ? '켬' : '없음'}`, 210, 163, { size: 10, color: D.C.white, bg: refl ? D.C.on : '#5b616e', align: 'center' });
    simTag(ctx, '가정한 기기 (시뮬레이션)', 31);
  },
};
