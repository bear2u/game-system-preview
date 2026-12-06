import { cueStrength } from '../src/core/ui-a.js';
import * as D from '../src/engine/draw.js';

const GROUND = 146;
const LEDGE = { x: 196, y: 74, w: 124, h: 20 };
const CHEST = { x: 262, y: LEDGE.y };
const RADIUS = 170; // 소리 단서가 들리는 반경
const LANTERN = 44; // 주인공 등불이 비추는 반경
const SPEED = 2.2;

export default {
  id: 'ui-cue',
  keys: ['right'],
  frames: 210,
  variants: [
    { label: 'OFF', sub: '단서 없음: 상자가 어둠 속에 있음', params: { cue: false } },
    { label: 'ON', sub: '반짝이는 빛 + 가까울수록 커지는 소리', params: { cue: true } },
  ],
  input: (f) => ({ right: (f >= 8 && f < 78) || (f >= 120 && f < 200) }),
  init: () => {
    const dist = Math.hypot(CHEST.x - 24, CHEST.y - 10 - (GROUND - 20));
    return { x: 24, f: 0, rings: [], nextRing: 0, best: 0, dist, k: cueStrength(dist, RADIUS) };
  },
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (inp.right) s.x = Math.min(306, s.x + SPEED);
    const hx = s.x, hy = GROUND - 20;
    s.dist = Math.hypot(CHEST.x - hx, CHEST.y - 10 - hy);
    s.k = cueStrength(s.dist, RADIUS);
    s.best = Math.max(s.best, s.k);
    if (params.cue && s.k > 0 && frame >= s.nextRing) {
      s.rings.push({ t: 0, k: s.k });
      s.nextRing = frame + Math.round(40 - 26 * s.k); // 가까울수록 자주 울린다
    }
    for (const r of s.rings) r.t++;
    s.rings = s.rings.filter((r) => r.t < 30);
  },
  trace: (s) => `${Math.round(s.dist)} ${Math.round(s.k * 100)}%`,
  draw(ctx, s, { params, assets }) {
    ctx.fillStyle = '#3a4150'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#5b4a3c'; ctx.fillRect(0, GROUND, 320, 34); ctx.fillRect(LEDGE.x, LEDGE.y, LEDGE.w, LEDGE.h);
    ctx.fillStyle = '#7a6550'; ctx.fillRect(0, GROUND, 320, 3); ctx.fillRect(LEDGE.x, LEDGE.y, LEDGE.w, 3);
    D.sprite(ctx, assets.crate, CHEST.x, CHEST.y + 1, 22);
    D.sprite(ctx, assets.hero, s.x, GROUND + 1, 38);
    // 어둠: 등불(과 ON의 단서 빛)이 비추는 곳만 보인다
    const dark = (s.dark ||= new OffscreenCanvas(320, 180));
    const g = dark.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, 320, 180);
    g.fillStyle = '#0b0e15'; g.fillRect(0, 0, 320, 180);
    g.globalCompositeOperation = 'destination-out';
    // 부드러운 그라데이션은 GIF 용량을 키우므로 테두리가 단단한 원으로 밝힌다
    const hole = (x, y, r) => {
      g.fillStyle = 'rgba(0,0,0,1)'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    };
    hole(Math.round(s.x), GROUND - 22, LANTERN);
    const pulse = 0.5 + 0.5 * Math.sin(s.f / 6);
    if (params.cue) hole(CHEST.x, CHEST.y - 10, 22 + 2 * Math.round(3 * pulse));
    ctx.drawImage(dark, 0, 0);
    if (params.cue) {
      // 반짝임
      ctx.fillStyle = '#ffe68c';
      for (const [dx, dy, ph] of [[-12, -22, 0], [10, -26, 2], [14, -8, 4]]) {
        const a = 0.5 + 0.5 * Math.sin(s.f / 5 + ph);
        const r = 1 + 2 * Math.round(1.5 * a);
        ctx.fillRect(CHEST.x + dx - r, CHEST.y + dy - 0.75, r * 2, 1.5);
        ctx.fillRect(CHEST.x + dx - 0.75, CHEST.y + dy - r, 1.5, r * 2);
      }
      // 소리 고리: 세기만큼 진하고 크다
      for (const r of s.rings) {
                ctx.strokeStyle = D.C.accent;
        ctx.lineWidth = Math.max(1, Math.round(3 * r.k * (1 - r.t / 30)));
        ctx.beginPath(); ctx.arc(CHEST.x, CHEST.y - 10, 10 + r.t * (0.6 + r.k), 0, Math.PI * 2); ctx.stroke();
      }
      ctx.lineWidth = 1;
    }
    // 수치 카드
    const k = Math.round(s.k * 100);
    D.text(ctx, `상자까지 ${Math.round(s.dist)}px`, 8, 30, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.8)' });
    if (params.cue) {
      D.text(ctx, `소리 단서 세기 ${k}%`, 8, 48, { size: 10, color: D.C.white, bg: k > 0 ? D.C.on : '#5b616e' });
      D.bar(ctx, 8, 60, 100, 6, s.k, D.C.accent);
      D.text(ctx, `반경 ${RADIUS}px 안에서 1 - 거리/${RADIUS}`, 8, 74, { size: 8, color: '#c9cfdb' });
    } else {
      D.text(ctx, '단서 0% · 등불 밖은 안 보임', 8, 48, { size: 10, color: D.C.white, bg: D.C.off });
    }
  },
};
