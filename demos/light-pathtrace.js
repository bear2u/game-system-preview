import * as D from '../src/engine/draw.js';
import { roomImage, blit, sunArrow } from '../src/engine/light-a-grid.js';
import { defaultRoom, createPathTracer } from '../src/core/light-a.js';

// 샘플 수 단계: 이 프레임에 이 샘플 수가 되면 화면을 바꾼다. 사이 프레임에는 다음 단계 샘플을 나눠 쌓는다.
const MILES = [{ f: 0, spp: 2 }, { f: 45, spp: 8 }, { f: 90, spp: 32 }, { f: 140, spp: 128 }];
const room = defaultRoom();

function target(f) {
  for (let k = 1; k < MILES.length; k++) {
    const a = MILES[k - 1], b = MILES[k];
    if (f <= b.f) return Math.floor(a.spp + ((b.spp - a.spp) * (f - a.f)) / (b.f - a.f));
  }
  return MILES.at(-1).spp;
}

export default {
  id: 'light-pathtrace',
  keys: [],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '샘플 2개에서 멈춤', params: { grow: false } },
    { label: 'ON', sub: '노이즈가 줄 때까지 샘플을 늘림', params: { grow: true } },
  ],
  init: () => {
    const pt = createPathTracer(room, { depth: 3, rand: D.rng(11) });
    pt.addSamples(MILES[0].spp);
    const s = { pt, shown: pt.spp, img: pt.mean(), noise: pt.noise() * 100, hist: [] };
    s.hist.push({ spp: s.shown, noise: s.noise });
    return s;
  },
  update(s, inp, { frame, params }) {
    if (!params.grow) return;
    const want = target(frame);
    if (want > s.pt.spp) s.pt.addSamples(want - s.pt.spp);
    if (MILES.some((m) => m.spp === s.pt.spp) && s.shown !== s.pt.spp) {
      s.shown = s.pt.spp; s.img = s.pt.mean(); s.noise = s.pt.noise() * 100;
      s.hist.push({ spp: s.shown, noise: s.noise });
    }
  },
  trace: (s) => ({ spp: s.pt.spp, shown: s.shown, noise: s.noise.toFixed(2) }),
  draw(ctx, s, { index }) {
    blit(ctx, roomImage(`pt${index}-${s.shown}`, room, s.img));
    sunArrow(ctx, room);
    D.text(ctx, `샘플 ${s.shown}개/칸 · 노이즈 ${s.noise.toFixed(1)}`, 8, 167, { size: 10, color: D.C.white, bg: s.shown > 8 ? D.C.on : D.C.off });
    // 단계별 노이즈 막대 (오른쪽 아래): 막대 높이 = 노이즈, 아래 숫자 = 샘플 수
    s.hist.forEach((h, k) => {
      const x = 190 + k * 32, hgt = Math.max(2, (h.noise / 5.6) * 14);
      ctx.fillStyle = k === s.hist.length - 1 ? D.C.accent : '#8b93a7';
      ctx.fillRect(x, 171 - hgt, 22, hgt);
      D.text(ctx, `${h.spp}`, x + 11, 175, { size: 8, color: D.C.white, align: 'center' });
    });
    D.text(ctx, '2D 경로 추적 시뮬레이션 · 햇빛=100', 314, 28, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.72)', align: 'right' });
  },
};
