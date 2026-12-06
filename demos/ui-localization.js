import { labelOverflow, fitButtonWidth, formatDate } from '../src/core/ui-b.js';
import * as D from '../src/engine/draw.js';
import { card, stat, simTag } from '../src/engine/ui-b-draw.js';

const SWITCH = [60, 120]; // 한국어 → 영어 → 독일어
const LANGS = ['ko', 'en', 'de'];
const TEXT = {
  ko: { name: '한국어', menu: ['이어하기', '새 게임', '설정'], saved: '마지막 저장' },
  en: { name: 'English', menu: ['Continue', 'New Game', 'Settings'], saved: 'Last saved' },
  de: { name: 'Deutsch', menu: ['Spiel fortsetzen', 'Neues Spiel', 'Einstellungen'], saved: 'Zuletzt gespeichert' },
};
const SAVE_DATE = { y: 2026, m: 12, d: 6 };
const FIXED_W = 76;
const PAD = 8;
const FONT = `700 12px ${D.FONT}`;

const langAt = (f) => LANGS[SWITCH.filter((s) => f >= s).length];

export default {
  id: 'ui-localization',
  keys: ['언어 전환'],
  frames: 240,
  variants: [
    { label: 'OFF', sub: '번역만: 버튼 76px 고정', params: { adapt: false } },
    { label: 'ON', sub: '버튼이 글자에 맞춰 늘어남', params: { adapt: true } },
  ],
  input: (f) => ({ '언어 전환': SWITCH.some((s) => f >= s && f < s + 6) }),
  init: () => ({ lang: 'ko' }),
  update(s, inp, { frame }) { s.lang = langAt(frame); },
  trace: (s) => ({ lang: s.lang }),
  draw(ctx, s, { params }) {
    D.background(ctx, { hills: true, pit: false });
    const t = TEXT[s.lang];
    // 언어 탭
    LANGS.forEach((l, i) => {
      const on = l === s.lang;
      D.text(ctx, TEXT[l].name, 140 + i * 60, 34, { size: 10, color: on ? D.C.white : D.C.ink, bg: on ? D.C.info : 'rgba(255,255,255,0.7)', align: 'center' });
    });
    simTag(ctx, 320, '번역 예시 · 시뮬레이션');
    ctx.font = FONT;
    const measure = (str) => ctx.measureText(str).width;
    const w = params.adapt ? fitButtonWidth(t.menu, measure, { pad: PAD, minW: FIXED_W }) : FIXED_W;
    let over = 0;
    t.menu.forEach((label, i) => {
      const b = { x: 160 - w / 2, y: 54 + i * 28, w, h: 22 };
      ctx.fillStyle = '#2c3340';
      D.roundRect(ctx, b.x, b.y, b.w, b.h, 5); ctx.fill();
      // 버튼 밖으로 나간 글자는 잘린다 (엔진의 마스크처럼)
      ctx.save();
      ctx.beginPath(); ctx.rect(b.x + 2, b.y, b.w - 4, b.h); ctx.clip();
      D.text(ctx, label, 160, b.y + b.h / 2, { size: 12, color: '#e8ebf2', align: 'center' });
      ctx.restore();
      const px = labelOverflow(label, measure, b.w, PAD);
      if (px > 0) {
        over++;
        ctx.strokeStyle = D.C.off; ctx.lineWidth = 2;
        D.roundRect(ctx, b.x - 1, b.y - 1, b.w + 2, b.h + 2, 5); ctx.stroke(); ctx.lineWidth = 1;
        D.text(ctx, `+${px}px 잘림`, b.x + b.w + 6, b.y + b.h / 2, { size: 9, color: D.C.white, bg: D.C.off });
      }
    });
    // 저장 날짜: OFF는 한국어 순서를 그대로 쓰고, ON은 지역 순서로 바꾼다
    const date = formatDate(SAVE_DATE, params.adapt ? s.lang : 'ko');
    card(ctx, 40, 140, 240, 20, 'rgba(27,31,39,0.75)');
    D.text(ctx, `${t.saved}: ${date}`, 160, 150, { size: 10, color: D.C.white, align: 'center' });
    const dateOk = params.adapt || s.lang === 'ko';
    stat(ctx, `넘친 버튼 ${over}/3`, 8, 34, over === 0);
    stat(ctx, dateOk ? '날짜 순서 맞음' : '날짜 순서 틀림', 312, 170, dateOk, 'right', 9);
  },
};
