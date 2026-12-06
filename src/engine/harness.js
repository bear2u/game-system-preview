// 같은 스크립트 입력으로 여러 변형(OFF/ON)을 나란히 돌리는 하네스.
import { PANEL_W, PANEL_H, FONT, C, badge, roundRect, tickPopups } from './draw.js';

export const FOOT = 24;

export async function loadImages(map) {
  const out = {};
  await Promise.all(Object.entries(map).map(([k, src]) => new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => { out[k] = img; res(); };
    img.onerror = rej;
    img.src = src;
  })));
  return out;
}

const KEY_LABEL = { left: '←', right: '→', up: '↑', down: '↓', jump: '점프', attack: '공격', dodge: '회피', fire: '발사' };

export function createHarness(canvas, demo, assets) {
  const ctx = canvas.getContext('2d');
  const variants = demo.variants;
  const pw = demo.panelW || PANEL_W;
  canvas.width = pw * variants.length;
  canvas.height = PANEL_H + FOOT;
  const states = variants.map((v, i) => demo.init({ params: v.params || {}, assets, variant: v, index: i }));
  let frame = 0;
  let prev = {};
  let last = {};
  const pressAge = {};

  function stepOnce() {
    const raw = demo.input ? demo.input(frame) : {};
    const inp = { ...raw };
    for (const k of Object.keys(KEY_LABEL)) {
      inp[`${k}Pressed`] = !!raw[k] && !prev[k];
      if (inp[`${k}Pressed`]) pressAge[k] = 0;
      else if (pressAge[k] !== undefined) pressAge[k]++;
    }
    states.forEach((s, i) => {
      demo.update(s, inp, { frame, params: variants[i].params || {}, assets, variant: variants[i], index: i });
      tickPopups(s);
    });
    prev = raw;
    last = inp;
    frame++;
  }

  function render() {
    variants.forEach((v, i) => {
      ctx.save();
      ctx.translate(i * pw, 0);
      ctx.beginPath(); ctx.rect(0, 0, pw, PANEL_H); ctx.clip();
      demo.draw(ctx, states[i], { frame, params: v.params || {}, assets, variant: v, index: i });
      badge(ctx, v);
      ctx.restore();
      if (i > 0) { ctx.fillStyle = C.ink; ctx.fillRect(i * pw - 1, 0, 2, PANEL_H); }
    });
    footer();
  }

  function footer() {
    const y = PANEL_H;
    ctx.fillStyle = C.ink;
    ctx.fillRect(0, y, canvas.width, FOOT);
    ctx.font = `700 10px ${FONT}`;
    ctx.textBaseline = 'middle';
    let x = 8;
    ctx.fillStyle = '#8b93a7';
    ctx.fillText('입력', x, y + FOOT / 2 + 1);
    x += 26;
    for (const k of demo.keys || []) {
      const label = KEY_LABEL[k] || k;
      const w = ctx.measureText(label).width + 12;
      const held = !!last[k];
      const age = pressAge[k];
      const ring = age !== undefined && age < 10;
      ctx.fillStyle = held ? C.accent : '#2c3340';
      roundRect(ctx, x, y + 5, w, FOOT - 10, 4); ctx.fill();
      if (ring) { ctx.strokeStyle = `rgba(255,178,36,${1 - age / 10})`; ctx.lineWidth = 2; roundRect(ctx, x - 2, y + 3, w + 4, FOOT - 6, 5); ctx.stroke(); }
      ctx.fillStyle = held ? C.ink : '#c9cfdb';
      ctx.fillText(label, x + 6, y + FOOT / 2 + 1);
      x += w + 6;
    }
    ctx.textAlign = 'right';
    const speed = demo.speed ? demo.speed(frame) : 1;
    const t = `${(frame / 60).toFixed(2)}s · f${String(frame).padStart(3, '0')}`;
    ctx.fillStyle = '#8b93a7';
    ctx.fillText(t, canvas.width - 8, y + FOOT / 2 + 1);
    if (speed < 1) {
      ctx.fillStyle = C.accent;
      ctx.fillText(`${speed}x 슬로모`, canvas.width - 110, y + FOOT / 2 + 1);
    }
    if (demo.caption) {
      ctx.fillStyle = '#c9cfdb';
      ctx.textAlign = 'center';
      ctx.fillText(demo.caption, canvas.width / 2 + 40, y + FOOT / 2 + 1);
    }
    ctx.textAlign = 'left';
  }

  // 30fps GIF 기준: 보통 속도는 2스텝마다, 슬로모(0.5x)는 매 스텝 캡처
  function* captureFrames() {
    render();
    yield canvas.toDataURL('image/png');
    while (frame < demo.frames) {
      const speed = demo.speed ? demo.speed(frame) : 1;
      const every = speed <= 0.25 ? 0.5 : speed < 1 ? 1 : 2;
      if (every === 0.5) {
        // 0.25x: 같은 프레임을 두 번 내보낸다
        stepOnce(); render();
        const d = canvas.toDataURL('image/png');
        yield d; yield d;
        continue;
      }
      for (let i = 0; i < every; i++) stepOnce();
      render();
      yield canvas.toDataURL('image/png');
    }
  }

  return { stepOnce, render, captureFrames, get frame() { return frame; }, states };
}
