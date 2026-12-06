import { createFight, attack, firstDesync } from '../src/core/net-c.js';
import * as D from '../src/engine/draw.js';
import { tag, card, mono } from '../src/engine/net-c-ui.js';

// 테스트도 같은 값을 쓴다
export const DET = {
  attacks: [20, 42, 64, 86, 108, 130],
  seeds: { original: 1712, rerunClock: 1894 }, // OFF 리플레이는 '오늘 실행 시각'을 시드로 쓴다
};
const ROWS = [{ name: '원본 플레이', gy: 92 }, { name: '리플레이', gy: 162 }];
const HERO_X = 46, BLOB_X = 96;
const hex = (h) => h.toString(16).padStart(8, '0').slice(0, 4);

export default {
  id: 'net-determinism',
  keys: ['attack'],
  frames: 170,
  variants: [
    { label: 'OFF', sub: '난수 시드 = 실행 시각 (저장 안 함)', params: { saveSeed: false } },
    { label: 'ON', sub: '난수 시드를 리플레이 파일에 저장', params: { saveSeed: true } },
  ],
  input: (f) => ({ attack: DET.attacks.some((a) => f >= a && f < a + 4) }),
  init: ({ params }) => {
    const seeds = [DET.seeds.original, params.saveSeed ? DET.seeds.original : DET.seeds.rerunClock];
    return { seeds, fights: seeds.map((seed) => createFight({ hp: 100, rand: D.rng(seed) })), swing: 0, hitAt: -99, f: 0, desync: null };
  },
  update(s, inp, { frame }) {
    s.f = frame;
    if (s.swing > 0) s.swing--;
    if (!inp.attackPressed) return;
    s.swing = 8; s.hitAt = frame;
    s.fights.forEach((fight, i) => {
      if (fight.hp <= 0) return;
      const e = attack(fight);
      D.popup(s, e.crit ? `치명타 -${e.dmg}` : `-${e.dmg}`, BLOB_X + 4, ROWS[i].gy - 40, e.crit ? D.C.accent : D.C.ink, 26);
    });
    const d = firstDesync(s.fights[0].log, s.fights[1].log);
    if (s.desync === null && d !== null) s.desync = d;
  },
  trace: (s) => ({ hp: s.fights.map((f) => f.hp), dmg: s.fights.map((f) => f.log.map((e) => e.dmg).join(',')), desync: s.desync }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { hills: false });
    tag(ctx, '같은 시작 상태 + 같은 입력 6번 · 실제 계산', 30);
    const n = Math.max(s.fights[0].log.length, s.fights[1].log.length);
    ROWS.forEach((row, i) => {
      const fight = s.fights[i], gy = row.gy;
      ctx.fillStyle = D.C.dirt; ctx.fillRect(0, gy, D.PANEL_W, 8);
      ctx.fillStyle = D.C.grass; ctx.fillRect(0, gy, D.PANEL_W, 3);
      const swing = s.swing > 0;
      D.sprite(ctx, assets.hero, HERO_X + (swing ? 6 : 0), gy + 1, 30, { rot: swing ? 0.3 : 0 });
      const hit = s.f - s.hitAt < 6;
      if (fight.hp > 0) D.sprite(ctx, assets.blob, BLOB_X, gy + 1, 22, { flash: hit ? 0.8 : 0 });
      else D.text(ctx, '쓰러짐', BLOB_X, gy - 10, { size: 9, color: D.C.white, bg: D.C.off, align: 'center' });
      D.bar(ctx, BLOB_X - 18, gy - 30, 36, 4, fight.hp / 100, fight.hp > 30 ? D.C.on : D.C.off);
      // 오른쪽 카드: 시드, 체력, 해시
      const cx = 138, cy = gy - (i === 0 ? 54 : 50);
      card(ctx, cx, cy, 178, 44);
      D.text(ctx, `${row.name} · 시드 ${s.seeds[i]}`, cx + 5, cy + 8, { size: 9 });
      D.text(ctx, `적 체력 ${fight.hp}`, cx + 5, cy + 21, { size: 9, color: fight.hp === s.fights[0].hp ? D.C.ink : D.C.off });
      // 공격마다 상태 해시 앞 4자리, 원본과 다르면 빨강
      fight.log.forEach((e, k) => {
        const same = s.fights[0].log[k] && s.fights[0].log[k].hash === e.hash;
        mono(ctx, hex(e.hash), cx + 5 + k * 29, cy + 35, { size: 8, color: i === 0 || same ? D.C.ink : D.C.off });
      });
    });
    // 가운데 판정 줄
    const ok = s.desync === null;
    const msg = n === 0 ? '공격마다 상태 해시 비교' : ok ? `해시 ${n}/${n} 일치 · 검증 통과` : `${s.desync + 1}번째 공격부터 불일치`;
    D.text(ctx, msg, D.PANEL_W - 6, 101, { align: 'right', size: 9, color: D.C.white, bg: n === 0 ? 'rgba(27,31,39,0.7)' : ok ? D.C.on : D.C.off });
    D.drawPopups(ctx, s);
  },
};
