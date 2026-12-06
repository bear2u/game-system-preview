import { createPhotoMode } from '../src/core/fun-c.js';
import { step } from '../src/core/platformer.js';
import * as D from '../src/engine/draw.js';
import { heroBody, drawHero } from '../src/engine/presets.js';
import { card, ground } from '../src/engine/fun-c-ui.js';

const GROUND = 140;
const solids = [{ x: 0, y: GROUND, w: 320, h: 40 }];
const MODE = '사진';
const SHOT = '찰칵';
const VIEW = { w: 160, h: 90 }; // 카메라 화면 (2배 확대)
const CAM_SPEED = 2;
const press = (f, at) => f >= at && f < at + 5;

function scene(ctx, s, assets) {
  D.background(ctx, { pit: false });
  D.sprite(ctx, assets.tower, 268, GROUND + 2, 110, { alpha: 0.9 });
  D.sprite(ctx, assets.tree, 222, GROUND + 2, 74);
  ground(ctx, GROUND);
  D.sprite(ctx, assets.blob, s.blob.x, s.blob.y, 26);
  drawHero(ctx, assets, s.body);
}

function hud(ctx, pw) {
  for (let i = 0; i < 3; i++) { ctx.fillStyle = D.C.off; D.roundRect(ctx, 10 + i * 15, 26, 12, 11, 3); ctx.fill(); }
  D.text(ctx, '점수 1200', 58, 32, { size: 10, color: D.C.white, bg: 'rgba(27,31,39,0.7)' });
  D.text(ctx, '퀘스트: 슬라임 3마리', pw - 8, 168, { size: 10, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'right' });
}

export default {
  id: 'fun-photo-mode',
  keys: [MODE, 'right', 'up', SHOT],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '사진 모드 없음: 화면 그대로 캡처', params: { photoMode: false } },
    { label: 'ON', sub: '멈춤 · HUD 숨김 · 카메라 자유', params: { photoMode: true } },
  ],
  input: (f) => ({ [MODE]: press(f, 50), right: f >= 58 && f < 88, up: f >= 92 && f < 106, [SHOT]: press(f, 116) }),
  init: ({ params }) => ({ body: heroBody(70, GROUND), blob: { x: 170, y: GROUND + 1 }, t: 0, photo: createPhotoMode({ range: 56 }), prev: {}, shot: null, flash: 0, on: params.photoMode }),
  update(s, inp, { params }) {
    const pressed = (k) => inp[k] && !s.prev[k];
    if (pressed(MODE)) {
      if (params.photoMode) {
        s.photo.enter({ x: s.body.x + s.body.w / 2, y: s.body.y + s.body.h / 2 });
        D.popup(s, '일시정지 · HUD 숨김', 160, 160, D.C.on, 50);
      } else D.popup(s, '사진 모드 없음 · 게임은 계속', 160, 160, D.C.off, 50);
    }
    if (s.photo.paused) {
      s.photo.move((inp.right ? CAM_SPEED : 0) - (inp.left ? CAM_SPEED : 0), (inp.down ? CAM_SPEED : 0) - (inp.up ? CAM_SPEED : 0));
    } else {
      // 게임이 그대로 돈다: 방향키는 주인공을 움직이고 슬라임은 계속 뛴다
      s.t++;
      step(s.body, inp, { solids }, {});
      s.blob.x = 170 + Math.sin(s.t / 40) * 22;
      s.blob.y = GROUND + 1 - Math.abs(Math.sin(s.t / 11)) * 34;
    }
    if (pressed(SHOT)) {
      const cam = s.photo.paused ? s.photo.cam : null;
      s.shot = { cam, hud: s.photo.hudVisible, img: null };
      s.flash = 8;
    }
    if (s.flash > 0) s.flash--;
    s.prev = { ...inp };
  },
  trace: (s) => `paused=${s.photo.paused} cam=${s.photo.cam ? `${s.photo.cam.x},${s.photo.cam.y}` : '-'} hero=${Math.round(s.body.x)}`,
  draw(ctx, s, { assets, params }) {
    const pw = D.PANEL_W;
    scene(ctx, s, assets);
    if (s.photo.hudVisible) hud(ctx, pw);
    // 찍는 순간의 화면을 따로 그려 사진으로 남긴다
    if (s.shot && !s.shot.img) {
      const cv = new OffscreenCanvas(pw, D.PANEL_H);
      const c = cv.getContext('2d');
      scene(c, s, assets);
      if (s.shot.hud) hud(c, pw);
      s.shot.img = cv;
    }
    if (s.photo.paused) {
      const { x, y } = s.photo.cam;
      const l = x - VIEW.w / 2, t = y - VIEW.h / 2;
      ctx.fillStyle = 'rgba(15,18,26,0.45)';
      ctx.fillRect(0, 0, pw, t); ctx.fillRect(0, t + VIEW.h, pw, D.PANEL_H); ctx.fillRect(0, t, l, VIEW.h); ctx.fillRect(l + VIEW.w, t, pw, VIEW.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1;
      for (let i = 1; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(l + (VIEW.w * i) / 3, t); ctx.lineTo(l + (VIEW.w * i) / 3, t + VIEW.h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(l, t + (VIEW.h * i) / 3); ctx.lineTo(l + VIEW.w, t + (VIEW.h * i) / 3); ctx.stroke();
      }
      ctx.strokeStyle = D.C.white; ctx.lineWidth = 2; ctx.strokeRect(l, t, VIEW.w, VIEW.h); ctx.lineWidth = 1;
      D.text(ctx, `카메라 이동 ${Math.round(x - s.photo.anchor.x)}, ${Math.round(s.photo.anchor.y - y)}px · 범위 ±56`, Math.max(6, l + 4), t - 8, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.7)' });
      D.text(ctx, '일시정지', 8, 32, { size: 10, color: D.C.white, bg: D.C.on });
    }
    if (s.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${s.flash / 8})`; ctx.fillRect(0, 0, pw, D.PANEL_H); }
    if (s.shot?.img && s.flash === 0) {
      const tw = 120, th = 68, tx = pw - tw - 10, ty = 44;
      card(ctx, tx - 4, ty - 14, tw + 8, th + 18);
      D.text(ctx, params.photoMode ? '찍은 사진: 구도 잡음 · HUD 없음' : '찍은 사진: 화면 그대로 · HUD 포함', tx, ty - 6, { size: 8, weight: 800 });
      if (s.shot.cam) ctx.drawImage(s.shot.img, s.shot.cam.x - VIEW.w / 2, s.shot.cam.y - VIEW.h / 2, VIEW.w, VIEW.h, tx, ty, tw, th);
      else ctx.drawImage(s.shot.img, 0, 0, pw, D.PANEL_H, tx, ty, tw, th);
      ctx.strokeStyle = params.photoMode ? D.C.on : D.C.off; ctx.lineWidth = 2; ctx.strokeRect(tx, ty, tw, th); ctx.lineWidth = 1;
    }
    D.drawPopups(ctx, s);
  },
};
