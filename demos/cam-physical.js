import * as D from '../src/engine/draw.js';
import * as P from '../src/engine/cam-a-post.js';
import { ev100, exposureFromEv100, cocRadius, diskBlur, shutterTimes } from '../src/core/cam-a.js';

// 개념 그림: 같은 장면을 노출값(EV100)이 같은 세 설정으로 찍는다. 밝기는 같고 부작용만 다르다.
//  조리개(f값)를 열면 배경이 흐려지고, 셔터를 오래 열면 달리는 블롭이 끌리고, ISO를 올리면 노이즈가 생긴다.
const PW = 240, H = 180, GROUND = 138;
const BG_DEPTH = 40, FOCUS = 8, K = 140; // CoC 상수: f/2면 배경 반경 7px
const SPEED = 7; // 블롭 속도 px/프레임 (60fps)
const SCENE_SCALE = 1.2 * 2 ** ev100(2, 1 / 250, 100); // 기준 설정(A)에서 노출 배수가 1이 되도록
const LAMPS = [[30, 70], [86, 64], [142, 72], [198, 66]];

const SETTINGS = [
  { N: 2, t: 1 / 250, iso: 100, tlabel: '1/250' },
  { N: 8, t: 1 / 15, iso: 100, tlabel: '1/15' },
  { N: 8, t: 1 / 250, iso: 1600, tlabel: '1/250' },
];
const blobX = (f) => ((f * SPEED) % (PW + 80)) - 40;

function drawBackground(c, assets) {
  P.sky(c, PW, H, '#7fb8e8', '#e3eef7', GROUND);
  P.hills(c, PW, 104, '#9fcdb0', 7, 0.04, 0, H);
  if (assets.tree) for (const x of [16, 112, 214]) D.sprite(c, assets.tree, x, 120, 54);
  c.fillStyle = '#3d4f63';
  for (const [x, y] of LAMPS) { c.fillRect(x - 1, y, 2, 120 - y); c.fillStyle = '#fff3c4'; c.fillRect(x - 2, y - 3, 5, 4); c.fillStyle = '#3d4f63'; }
  c.fillStyle = '#88a07a'; c.fillRect(0, 118, PW, GROUND - 118);
}

function settingOf(params) {
  const s = SETTINGS[params.k];
  const ev = ev100(s.N, s.t, s.iso);
  return { ...s, ev, gain: SCENE_SCALE * exposureFromEv100(ev), coc: cocRadius(BG_DEPTH, FOCUS, s.N, K), streak: SPEED * s.t * 60, noise: 0.012 * Math.sqrt(s.iso / 100) };
}

export default {
  id: 'cam-physical',
  keys: [],
  frames: 240,
  panelW: PW,
  variants: SETTINGS.map((s, k) => ({ label: '개념', color: D.C.info, sub: `f/${s.N} · ${s.tlabel}초 · ISO ${s.iso}`, params: { k } })),
  init: () => ({ bx: blobX(0) }),
  update(s, inp, { frame }) { s.bx = blobX(frame); },
  draw(ctx, s, { assets, params, index }) {
    const st = settingOf(params);
    // 1) 배경(깊이 40m): 가로등 전구는 밝은 HDR 점 → 조리개만큼 원판 흐림(보케). 정지 장면이라 한 번만 계산
    if (!s.bg) {
      const bgS = P.surface(`phy-bg-${index}`, PW, H);
      drawBackground(bgS.ctx, assets);
      const bg = P.readLinear(bgS);
      for (const [x, y] of LAMPS) for (let dy = -2; dy <= 0; dy++) for (let dx = -1; dx <= 1; dx++) {
        const i = ((y + dy) * PW + x + dx) * 3; bg[i] = 14; bg[i + 1] = 12; bg[i + 2] = 7;
      }
      s.bg = diskBlur(bg, PW, H, 3, st.coc);
      const r = D.rng(7 + index);
      s.grain = Float32Array.from({ length: PW * H }, () => (r() + r() + r() - 1.5) * 1.6); // 고정 무늬(용량 때문에 프레임마다 바꾸지 않음)
    }
    const buf = Float32Array.from(s.bg);
    // 2) 초점면(8m): 땅·주인공은 선명
    const fg = P.surface(`phy-fg-${index}`, PW, H);
    fg.ctx.clearRect(0, 0, PW, H);
    P.ground(fg.ctx, PW, GROUND, H);
    if (assets.hero) D.sprite(fg.ctx, assets.hero, 44, GROUND + 1, 42);
    P.over(buf, P.readLinear(fg, true));
    // 3) 달리는 블롭: 셔터가 열린 동안의 위치를 서브프레임으로 그려 평균(누적)
    const n = Math.max(1, Math.min(24, Math.ceil(st.streak / 1.5)));
    const mv = P.surface(`phy-mv-${index}`, PW, H);
    const acc = new Float32Array(PW * H * 4);
    for (const t of shutterTimes(n, st.t * 60)) {
      mv.ctx.clearRect(0, 0, PW, H);
      if (assets.blob) D.sprite(mv.ctx, assets.blob, s.bx + SPEED * t, GROUND + 1, 26);
      const l = P.readLinear(mv, true);
      for (let i = 0; i < acc.length; i++) acc[i] += l[i] / n;
    }
    P.over(buf, acc);
    // 4) 노출(EV100) 곱하기 + ISO 노이즈
    for (let i = 0; i < PW * H; i++) {
      const g = s.grain[i] * st.noise;
      for (let k = 0; k < 3; k++) buf[i * 3 + k] = buf[i * 3 + k] * st.gain + g;
    }
    P.present(ctx, `phy-${index}`, buf, PW, H);

    // 글자: EV와 세 부작용
    P.card(ctx, `EV100 ${st.ev.toFixed(2)} → 밝기 ×${st.gain.toFixed(2)}`, 8, 30, 'rgba(27,31,39,0.82)');
    const rows = [
      ['배경 흐림', st.coc, 8, `${st.coc.toFixed(1)}px`],
      ['움직임 꼬리', st.streak, 30, `${st.streak.toFixed(1)}px`],
      ['노이즈', st.noise * 100, 5, `±${(st.noise * 100).toFixed(1)}%`],
    ];
    const bx = 8, by = 146;
    ctx.fillStyle = 'rgba(27,31,39,0.82)'; ctx.fillRect(bx - 4, by - 8, 150, 40);
    rows.forEach(([name, v, max, str], i) => {
      const y = by + i * 12;
      D.text(ctx, name, bx, y, { size: 8, color: D.C.white });
      const big = v / max > 0.5;
      D.bar(ctx, bx + 52, y - 3, 50, 6, v / max, big ? D.C.accent : '#8b93a7');
      D.text(ctx, str, bx + 108, y, { size: 8, color: big ? D.C.accent : '#c9cfdb' });
    });
    P.tag(ctx, '개념 그림 · 같은 EV', 30, PW);
  },
};
