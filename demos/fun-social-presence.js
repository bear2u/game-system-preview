import { createNpcMind } from '../src/core/fun-c.js';
import { step } from '../src/core/platformer.js';
import * as D from '../src/engine/draw.js';
import { heroBody, drawHero } from '../src/engine/presets.js';
import { card, ground } from '../src/engine/fun-c-ui.js';

const GROUND = 140;
const solids = [{ x: 0, y: GROUND, w: 320, h: 40 }];
const RADIUS = 40;
// 주민: 순찰하는 사람, 수다 떠는 두 사람, 가게 주인
const NPCS = [
  { x: 96, patrol: [72, 120], face: 1, hello: '안녕, 처음 보네!' },
  { x: 176, face: 1, hello: '너도 장 보러 왔어?', pair: 0 },
  { x: 204, face: -1, hello: '어서 와!', pair: 1 },
  { x: 282, face: -1, hello: '사과 하나 줄까?' },
];
const CHAT = ['오늘 장 섰대', '정말? 가 보자'];
const BUBBLE = 54;

export default {
  id: 'fun-social-presence',
  keys: ['right'],
  frames: 260,
  variants: [
    { label: 'OFF', sub: '주민이 정해진 동작만 반복', params: { aware: false } },
    { label: 'ON', sub: '플레이어를 보고 반응, 서로 대화', params: { aware: true } },
  ],
  input: (f) => ({ right: (f >= 10 && f < 60) || (f >= 104 && f < 140) || (f >= 186 && f < 214) }),
  init: () => ({
    body: heroBody(10, GROUND), t: 0, toMe: 0, chats: 0, bubbles: [],
    npcs: NPCS.map((n) => ({ ...n, mind: createNpcMind({ radius: RADIUS }), dir: n.face })),
  }),
  update(s, inp, { frame, params }) {
    s.t = frame;
    step(s.body, inp, { solids }, {});
    const px = s.body.x + s.body.w / 2;
    for (const n of s.npcs) {
      const seen = params.aware ? n.mind.see(n.x, px) : { near: false };
      if (seen.near) n.dir = seen.face;
      else if (n.patrol) {
        n.x += n.dir * 0.6;
        if (n.x < n.patrol[0] || n.x > n.patrol[1]) n.dir *= -1;
      } else n.dir = n.face;
      if (seen.greet) { s.toMe++; s.bubbles.push({ n, str: n.hello, t: 0, me: true }); }
    }
    // 수다 떠는 두 사람 (플레이어가 옆에 없을 때)
    if (params.aware && frame % 60 === 20) {
      const k = Math.floor(frame / 60) % 2;
      const n = s.npcs.find((x) => x.pair === k);
      if (!s.bubbles.some((b) => b.n.pair !== undefined && b.t < BUBBLE)) { s.chats++; s.bubbles.push({ n, str: CHAT[k], t: 0, me: false }); }
    }
    for (const b of s.bubbles) b.t++;
    s.bubbles = s.bubbles.filter((b) => b.t < BUBBLE);
  },
  trace: (s) => `me=${s.toMe} chats=${s.chats} x=${Math.round(s.body.x)}`,
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    ground(ctx, GROUND);
    // 가게
    ctx.fillStyle = '#d8c3a5'; ctx.fillRect(262, 96, 54, 44);
    for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#fff' : D.C.info; ctx.fillRect(258 + i * 12.4, 88, 12.4, 10); }
    for (const n of s.npcs) {
      D.sprite(ctx, assets.npc, n.x, GROUND + 1, 34, { flip: n.dir < 0 });
      if (params.aware && Math.abs(s.body.x + 7 - n.x) <= RADIUS) {
        ctx.fillStyle = D.C.accent; ctx.beginPath(); ctx.arc(n.x, GROUND - 42, 3, 0, 7); ctx.fill();
      }
    }
    drawHero(ctx, assets, s.body, { height: 38 });
    for (const b of s.bubbles) {
      const x = Math.min(D.PANEL_W - 50, Math.max(50, b.n.x));
      D.text(ctx, b.str, x, GROUND - (b.me ? 80 : b.n.pair === 1 ? 64 : 52), { size: 9, color: b.me ? D.C.white : D.C.ink, bg: b.me ? D.C.on : D.C.white, align: 'center' });
    }
    card(ctx, 8, 24, 150, 30);
    D.text(ctx, `나에게 반응 ${s.toMe}번`, 14, 33, { size: 10, weight: 800, color: s.toMe ? D.C.on : D.C.off });
    D.text(ctx, `주민끼리 대화 ${s.chats}번`, 14, 46, { size: 9 });
    D.text(ctx, '주민 반응 규칙 (시뮬레이션)', D.PANEL_W - 8, 30, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'right' });
  },
};
