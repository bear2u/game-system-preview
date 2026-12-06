// 코드로 그린 관절 인형 (IK·래그돌·모션 매칭 데모용). 이미지 생성 에셋이 아니라 코드 드로잉이다.
import { C } from './draw.js';

export function limb(ctx, a, b, w, color = '#2c3340') {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.lineWidth = 1;
}

export function head(ctx, p, r = 7) {
  ctx.fillStyle = '#ff8a3d'; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
}

// 래그돌 점 배열(0 머리, 1 가슴, 2 골반, 3·4 손, 5·6 발)을 그린다.
export function drawRagdoll(ctx, pts, color = '#2c3340') {
  const [h, c, p, lh, rh, lf, rf] = pts;
  limb(ctx, p, lf, 5, color); limb(ctx, p, rf, 5, color);
  limb(ctx, c, p, 7, color);
  limb(ctx, c, lh, 4, color); limb(ctx, c, rh, 4, color);
  head(ctx, h);
}
