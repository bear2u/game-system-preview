import { nextScale } from '../src/core/perf-c.js';
import * as D from '../src/engine/draw.js';
import { card, frameGraph, BUDGET, MUTED } from '../src/engine/perf-c-ui.js';

const GROUND = 146;
// 마법 효과 개수: 가벼운 장면 → 무거운 장면 → 다시 가벼운 장면
const fxAt = (f) => (f < 24 ? 1 : f < 73 ? 1 + Math.floor((f - 24) / 7) : f < 120 ? 8 : Math.max(1, 8 - Math.floor((f - 120) / 7)));
// GPU 비용 모델(ms): 픽셀 수(배율²)에 효과 수만큼 칠하는 일이 비례한다
const gpuCost = (scale, fx) => 2 + scale * scale * (7 + 3.6 * fx);

let buf = null; // 두 패널이 같이 쓰는 최대 크기 버퍼. 매번 필요한 영역만 지우고 다시 그린다

function scene(o, s, assets) {
  D.background(o, { pit: false });
  D.solids(o, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
  D.sprite(o, assets.tree, 44, GROUND + 2, 64);
  D.sprite(o, assets.tree, 282, GROUND + 2, 58);
  D.sprite(o, assets.tower, 236, GROUND + 2, 70);
  D.sprite(o, assets.hero, 150, GROUND + 1, 46);
  for (let i = 0; i < s.fx; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 8; // 제자리 (움직이는 영역이 넓으면 GIF가 커진다)
    const x = 150 + Math.cos(a) * 56, y = 96 + Math.sin(a) * 26;
    // 단색 원 두 겹 (그라데이션은 GIF 용량을 키운다)
    o.fillStyle = '#b79cff'; o.beginPath(); o.arc(x, y, 13, 0, 7); o.fill();
    o.fillStyle = '#ffffff'; o.beginPath(); o.arc(x, y, 6, 0, 7); o.fill();
  }
}

export default {
  id: 'perf-dynamic-res',
  keys: [],
  frames: 190,
  variants: [
    { label: 'OFF', sub: '항상 320×180으로 그림', params: { dynamic: false } },
    { label: 'ON', sub: '무거우면 작게 그려 키움', params: { dynamic: true } },
  ],
  init: () => ({ scale: 1, fx: 1, t: 0, ms: gpuCost(1, 1), hist: [], hold: 0, shownScale: 1, over: 0 }),
  update(s, inp, { frame, params }) {
    s.hist.push(s.ms); if (s.hist.length > 90) s.hist.shift();
    // 지난 프레임이 길었으면 화면이 그만큼 멈춘다 (프레임 ms는 비용 모델)
    if (s.hold > 0) { s.hold--; return; }
    s.fx = fxAt(frame);
    s.t = frame;
    s.shownScale = s.scale;
    s.ms = gpuCost(s.scale, s.fx);
    if (s.ms > BUDGET) s.over++;
    s.hold = Math.ceil(s.ms / BUDGET) - 1;
    if (params.dynamic) s.scale = nextScale(s.scale, s.ms);
  },
  trace: (s) => ({ fx: s.fx, scale: s.shownScale, ms: +s.ms.toFixed(1) }),
  draw(ctx, s, { assets }) {
    const sc = s.shownScale, w = Math.round(320 * sc), h = Math.round(180 * sc);
    buf ||= new OffscreenCanvas(320, 180);
    const o = buf.getContext('2d');
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.clearRect(0, 0, 320, 180);
    o.setTransform(sc, 0, 0, sc, 0, 0);
    scene(o, s, assets);
    // 작은 버퍼(w×h)를 패널 크기로 확대. 화질 차이가 잘 보이도록 가장 가까운 픽셀로 키운다
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buf, 0, 0, w, h, 0, 0, 320, 180);
    ctx.imageSmoothingEnabled = true;
    // UI는 확대하지 않고 원래 해상도로 그린다
    card(ctx, 206, 24, 110, 84);
    D.text(ctx, '렌더 해상도', 212, 33, { size: 9, color: MUTED });
    D.text(ctx, `${w}×${h} (${Math.round(sc * 100)}%)`, 212, 46, { size: 11, color: sc < 1 ? D.C.info : D.C.ink, weight: 800 });
    D.text(ctx, `GPU ${s.ms.toFixed(1)}ms`, 212, 60, { size: 10, color: s.ms > BUDGET ? D.C.off : D.C.on });
    frameGraph(ctx, { x: 212, y: 68, w: 98, h: 34, hist: s.hist, top: 40 });
    // 움직이는 점: 프레임이 길면 그만큼 멈췄다가 건너뛴다
    ctx.fillStyle = 'rgba(27,31,39,0.55)'; D.roundRect(ctx, 224, 112, 92, 14, 4); ctx.fill();
    ctx.fillStyle = D.C.accent; ctx.beginPath(); ctx.arc(230 + ((s.t * 2) % 80), 119, 4, 0, 7); ctx.fill();
    D.text(ctx, `마법 효과 ${s.fx}개`, 8, 32, { size: 10, color: D.C.white, bg: 'rgba(27,31,39,0.6)' });
    D.text(ctx, `16.7ms 넘은 프레임 ${s.over}개`, 8, 48, { size: 10, color: D.C.white, bg: s.over > 3 ? D.C.off : D.C.on });
    D.text(ctx, 'GPU ms는 픽셀 수 기반 비용 모델', 314, 172, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'right' });
  },
};
