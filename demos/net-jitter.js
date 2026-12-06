import { createJitterBuffer, netSchedule, createLink } from '../src/core/net-a.js';
import * as D from '../src/engine/draw.js';
import { simTag } from '../src/engine/net-a-ui.js';

// 음성 패킷을 4프레임(67ms)마다 보낸다. 편도 지연 67~233ms로 들쭉날쭉하다.
export const NET = { interval: 4, base: 4, jitter: 10, delay: 10, seed: 7, frames: 210, talk: [6, 170] };
const X0 = 46;
const SX = 265 / NET.frames;
const tx = (f) => X0 + f * SX;
const ROW = { send: 52, arrive: 80, play: 108 };

export default {
  id: 'net-jitter',
  keys: [],
  frames: NET.frames,
  variants: [
    { label: 'OFF', sub: '버퍼 없음: 제때 못 온 패킷은 버림', params: { delay: 0 } },
    { label: 'ON', sub: '0.17초 모아 두었다가 일정하게 재생', params: { delay: NET.delay } },
  ],
  input: () => ({}),
  init: ({ params }) => ({
    link: createLink(netSchedule(D.rng(NET.seed), 80, NET)), jb: createJitterBuffer({ delay: params.delay, interval: NET.interval }),
    seq: 0, sends: [], arrivals: [], plays: [], gaps: 0, playing: null, f: 0,
  }),
  update(s, inp, { frame }) {
    s.f = frame;
    if (frame >= NET.talk[0] && frame < NET.talk[1] && (frame - NET.talk[0]) % NET.interval === 0) {
      const p = { seq: s.seq++, sentAt: frame };
      s.link.send(p, frame);
      s.sends.push(p);
    }
    for (const p of s.link.receive(frame)) {
      const lateBefore = s.jb.late;
      s.jb.push(p, frame);
      s.arrivals.push({ ...p, at: frame, late: s.jb.late > lateBefore });
    }
    const out = s.jb.pop(frame);
    if (out && out.seq < Math.ceil((NET.talk[1] - NET.talk[0]) / NET.interval)) {
      s.plays.push({ at: frame, ok: out.ok });
      if (!out.ok) s.gaps++;
      s.playing = { ok: out.ok, t: frame };
    }
  },
  trace: (s) => ({ gaps: s.gaps, late: s.jb.late, played: s.plays.length, buf: s.jb.size }),
  draw(ctx, s, { params }) {
    D.background(ctx, { hills: false, pit: false });
    simTag(ctx, '편도 67~233ms 들쭉날쭉 (시뮬레이션)', 30);
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; D.roundRect(ctx, 4, 40, 312, 82, 6); ctx.fill();
    for (const [k, y] of Object.entries(ROW)) {
      D.text(ctx, { send: '보냄', arrive: '도착', play: '재생' }[k], 8, y, { size: 9 });
      ctx.fillStyle = 'rgba(27,31,39,0.15)'; ctx.fillRect(X0, y, 265, 1);
    }
    // 보낸 순간 → 도착한 순간 (기울기가 들쭉날쭉한 지연)
    for (const a of s.arrivals) {
      ctx.strokeStyle = a.late ? 'rgba(229,72,77,0.7)' : 'rgba(62,99,221,0.45)';
      ctx.beginPath(); ctx.moveTo(tx(a.sentAt), ROW.send + 4); ctx.lineTo(tx(a.at), ROW.arrive - 4); ctx.stroke();
      ctx.fillStyle = a.late ? D.C.off : D.C.info; ctx.fillRect(tx(a.at) - 1, ROW.arrive - 5, 2, 10);
    }
    for (const p of s.sends) { ctx.fillStyle = D.C.ink; ctx.fillRect(tx(p.sentAt) - 1, ROW.send - 5, 2, 10); }
    for (const p of s.plays) { ctx.fillStyle = p.ok ? D.C.on : D.C.off; ctx.fillRect(tx(p.at), ROW.play - (p.ok ? 5 : 8), NET.interval * SX - 0.6, p.ok ? 10 : 16); }
    ctx.fillStyle = 'rgba(27,31,39,0.5)'; ctx.fillRect(tx(s.f), 44, 1, 74);
    // 지금 소리 상태
    const now = s.playing && s.f - s.playing.t < NET.interval + 1 ? s.playing : null;
    const label = !now ? '조용함' : now.ok ? '목소리 재생 중' : '끊김!';
    D.text(ctx, label, 160, 136, { size: 11, color: D.C.white, bg: !now ? '#5b616e' : now.ok ? D.C.on : D.C.off, align: 'center' });
    D.text(ctx, `버퍼 ${s.jb.size}개`, 312, 136, { size: 9, align: 'right' });
    D.text(ctx, `끊김 ${s.gaps}번 · 늦게 와서 버린 패킷 ${s.jb.late}개 · 재생 지연 +${Math.round((params.delay * 1000) / 60)}ms`, 8, 168, { size: 10, color: D.C.white, bg: s.gaps ? D.C.off : D.C.on });
  },
};
