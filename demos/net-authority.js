import { applyMoveClaim, acceptPickup } from '../src/core/net-a.js';
import { createChannel } from '../src/core/net.js';
import * as D from '../src/engine/draw.js';
import { simTag } from '../src/engine/net-a-ui.js';

const GROUND = 140;
const GEM_X = 150;
const RANGE = 16;
const MAX_STEP = 2; // 정상 이동 속도 2px/프레임
const LAT = 4; // 전송 포함 편도 3프레임 = 50ms

// 두 클라이언트가 자기 화면에서 계산한 위치를 서버에 보낸다. 치트 사용자는 속도를 3배로 조작했다.
const PLAYERS = [
  { name: '정직한 플레이어', img: 'hero', x0: 30, speed: 2, dir: 1 },
  { name: '치트 사용자', img: 'npc', x0: 290, speed: 6, dir: -1 },
];

export default {
  id: 'net-authority',
  keys: [],
  frames: 170,
  variants: [
    { label: 'OFF', sub: '클라이언트가 보낸 위치·획득을 그대로 믿음', params: { auth: false } },
    { label: 'ON', sub: '서버가 이동 속도와 거리를 직접 검사', params: { auth: true } },
  ],
  input: () => ({}),
  init: () => ({
    local: PLAYERS.map((p) => p.x0), server: PLAYERS.map((p) => p.x0),
    up: PLAYERS.map(() => createChannel({ latency: LAT })),
    owner: null, takenAt: 0, rejected: 0, rejectedPickup: 0, f: 0,
  }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    PLAYERS.forEach((p, k) => {
      if (frame < 10) return;
      // 클라이언트: 보석까지 달려가서 닿으면 "주웠다"고 보낸다
      const goal = GEM_X - p.dir * 14; // 보석 바로 앞에 선다
      s.local[k] += p.dir * Math.min(p.speed, Math.abs(s.local[k] - goal));
      s.up[k].send({ x: s.local[k], pickup: Math.abs(s.local[k] - GEM_X) <= RANGE });
    });
    PLAYERS.forEach((p, k) => {
      for (const m of s.up[k].tick()) {
        const r = applyMoveClaim(s.server[k], m.x, { authoritative: params.auth, maxStep: MAX_STEP });
        s.server[k] = r.x;
        if (r.rejected) s.rejected++;
        if (m.pickup && s.owner === null) {
          if (acceptPickup({ authoritative: params.auth, serverX: s.server[k], itemX: GEM_X, range: RANGE })) {
            s.owner = k; s.takenAt = frame;
            D.popup(s, `서버 확정: ${p.name}가 보석 획득`, 160, 64, k === 1 ? D.C.off : D.C.on, 90);
          } else if (s.rejectedPickup++ === 0) {
            D.popup(s, `서버: 획득 거부 (서버 위치는 보석에서 ${Math.round(Math.abs(s.server[k] - GEM_X))}px)`, 160, 64, D.C.info, 28);
          }
        }
      }
    });
  },
  trace: (s) => ({ local: s.local, server: s.server, owner: s.owner, rejected: s.rejected, rejPick: s.rejectedPickup }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    simTag(ctx, '편도 50ms · 서버가 본 세계 (시뮬레이션)', 30);
    if (s.owner === null) D.sprite(ctx, assets.gem, GEM_X, GROUND - 2, 20);
    // 치트 클라이언트가 주장하는 위치 (서버가 받아들이지 않으면 서버 위치와 갈라진다)
    if (params.auth && Math.abs(s.local[1] - s.server[1]) > 3) {
      D.sprite(ctx, assets.npc, s.local[1], GROUND + 1, 42, { flip: true, alpha: 0.3 });
      D.text(ctx, '치트가 주장한 위치', s.local[1], GROUND - 52, { size: 8, color: D.C.white, bg: D.C.off, align: 'center' });
    }
    PLAYERS.forEach((p, k) => {
      D.sprite(ctx, assets[p.img], s.server[k], GROUND + 1, 42, { flip: p.dir < 0 });
      D.text(ctx, p.name, s.server[k], GROUND + 12, { size: 8, color: D.C.white, bg: k === 1 ? D.C.off : D.C.info, align: 'center' });
      if (s.owner === k) D.sprite(ctx, assets.gem, s.server[k], GROUND - 46, 16);
    });
    const msg = params.auth ? `서버가 자른 이동 ${s.rejected}번 · 거부한 획득 ${s.rejectedPickup}번` : '서버가 거부한 요청 0번';
    D.text(ctx, msg, 8, 168, { size: 10, color: D.C.white, bg: params.auth ? D.C.on : D.C.off });
    D.drawPopups(ctx, s);
  },
};
