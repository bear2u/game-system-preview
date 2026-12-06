// 2D 플랫포머 물리. 단위는 픽셀, 1 step = 1/60초.
// 모든 '게임 필' 장치는 params로 켜고 끈다. 기본값은 전부 꺼진 상태(가장 단순한 물리).
export const DEFAULTS = {
  gravity: 0.45,
  maxFall: 7,
  runSpeed: 2,
  jumpVel: -7,
  coyoteFrames: 0,      // 코요테 타임
  jumpBufferFrames: 0,  // 점프 버퍼링
  variableJump: false,  // 가변 점프 높이
  jumpCut: 0.4,         // 버튼을 떼면 상승 속도에 곱하는 값
  apexGravityMul: 1,    // 정점 근처 중력 배수
  apexThreshold: 0,     // |vy| 가 이보다 작으면 정점 구간
  fallGravityMul: 1,    // 내려갈 때 중력 배수
  fastFallMul: 1,       // 빠른 하강: 아래 입력 시 중력·최대 낙하 속도 배수
  accel: Infinity,      // 가속 (px/frame²). Infinity 면 즉시 최고 속도
  decel: Infinity,      // 감속/마찰
  airControl: 1,        // 공중에서 가속에 곱하는 값 (0 이면 공중 조작 없음)
  keepMomentum: true,   // false 면 점프·착지 때 수평 속도를 잃는다
  stepHeight: 0,        // 턱 판정 여유
  ledgeAssist: 0,       // 모서리 보정
  slopeSnap: 0,         // 경사면에서 바닥에 붙이는 거리
};

export function createBody({ x, y, w, h }) {
  return { x, y, w, h, vx: 0, vy: 0, grounded: false, sinceGround: Infinity, sinceJumpPress: Infinity, jumpHeld: false, landed: false, stepped: 0 };
}

const overlaps = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

const blocked = (body, world) => world.solids.some((s) => overlaps(body, s));

function moveX(body, dx, world, p) {
  body.x += dx;
  for (const s of world.solids) {
    if (!overlaps(body, s)) continue;
    const rise = body.y + body.h - s.y; // 몸 바닥이 발판 윗면보다 얼마나 아래인가
    const lift = body.grounded ? p.stepHeight : p.ledgeAssist;
    if (rise > 0 && rise <= lift) {
      const oldY = body.y;
      body.y = s.y - body.h;
      if (!blocked(body, world)) {
        body.stepped = oldY - body.y;
        if (!body.grounded) { body.vy = 0; body.grounded = true; body.assisted = true; }
        continue;
      }
      body.y = oldY;
    }
    body.x = dx > 0 ? s.x - body.w : s.x + s.w;
    body.vx = 0;
  }
}

function moveY(body, dy, world) {
  const wasGrounded = body.grounded;
  body.y += dy;
  body.grounded = false;
  for (const s of world.solids) {
    if (!overlaps(body, s)) continue;
    if (dy > 0) {
      body.y = s.y - body.h;
      body.grounded = true;
    } else {
      body.y = s.y + s.h;
    }
    body.vy = 0;
  }
  if (world.heightAt) {
    const g = world.heightAt(body.x + body.w / 2);
    if (body.y + body.h >= g && body.vy >= 0) {
      body.y = g - body.h;
      body.vy = 0;
      body.grounded = true;
    }
  }
  body.landed = !wasGrounded && body.grounded;
}

function snapToSlope(body, world, p) {
  if (!world.heightAt || p.slopeSnap <= 0 || body.vy < 0) return;
  const g = world.heightAt(body.x + body.w / 2);
  const gap = g - (body.y + body.h);
  if (gap > 0 && gap <= p.slopeSnap) {
    body.y = g - body.h;
    body.vy = 0;
    body.grounded = true;
  }
}

const axis = (input) => (input.right ? 1 : 0) - (input.left ? 1 : 0);

function approach(v, target, rate) {
  if (rate === Infinity) return target;
  return v < target ? Math.min(v + rate, target) : Math.max(v - rate, target);
}

export function step(body, input, world, params = {}) {
  const p = { ...DEFAULTS, ...params };
  body.sinceGround = body.grounded ? 0 : body.sinceGround + 1;
  body.sinceJumpPress = input.jumpPressed ? 0 : body.sinceJumpPress + 1;
  body.stepped = 0;
  body.assisted = false;
  body.jumped = false;

  // 수평 이동: 가속·감속 곡선, 공중 조작
  const dir = axis(input);
  const target = dir * p.runSpeed;
  const air = body.grounded ? 1 : p.airControl;
  const rate = (dir !== 0 ? p.accel : p.decel) * air;
  if (air > 0) body.vx = approach(body.vx, target, rate);

  // 점프: 코요테 타임 + 점프 버퍼
  const canJump = body.grounded || body.sinceGround <= p.coyoteFrames;
  const wantJump = body.sinceJumpPress <= p.jumpBufferFrames;
  if (wantJump && canJump && body.vy >= 0) {
    body.vy = p.jumpVel;
    body.sinceGround = Infinity;
    body.sinceJumpPress = Infinity;
    body.jumpHeld = true;
    body.jumped = true;
    if (!p.keepMomentum) body.vx = 0;
  }

  // 가변 점프: 상승 중에 버튼을 떼면 상승 속도를 깎는다
  if (body.jumpHeld && !input.jump) {
    body.jumpHeld = false;
    if (p.variableJump && body.vy < 0) body.vy *= p.jumpCut;
  }

  // 중력: 정점 체공, 하강 가속, 빠른 하강
  let g = p.gravity;
  let maxFall = p.maxFall;
  if (!body.grounded) {
    if (Math.abs(body.vy) < p.apexThreshold && input.jump) g *= p.apexGravityMul;
    else if (body.vy > 0) g *= p.fallGravityMul;
    if (input.down && p.fastFallMul > 1) { g *= p.fastFallMul; maxFall *= p.fastFallMul; }
  }
  body.vy = Math.min(body.vy + g, maxFall);

  const wasGrounded = body.grounded;
  moveX(body, body.vx, world, p);
  moveY(body, body.vy, world);
  if (wasGrounded && !body.jumped) snapToSlope(body, world, p);
  if (body.landed && !p.keepMomentum) body.vx = 0;
  return body;
}
