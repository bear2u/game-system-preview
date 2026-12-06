// 아주 작은 3D 집 모델(상자 + 피라미드 지붕 + 문)을 2D 캔버스에 직접 투영해서 그린다.
// 임포스터 데모에서 "진짜 3D 모델"과 "미리 찍은 사진"을 비교하려고 쓴다.

const ELEV = 0.42; // 살짝 위에서 내려다보는 각도
const LIGHT = norm([-0.6, 0.7, 0.4]);
function norm(v) { const l = Math.hypot(...v); return v.map((x) => x / l); }

// 모델 좌표: 바닥 중심이 원점, y가 위. 한 변 1, 벽 높이 0.7, 지붕 꼭대기 1.25
const V = {
  b0: [-0.5, 0, -0.5], b1: [0.5, 0, -0.5], b2: [0.5, 0, 0.5], b3: [-0.5, 0, 0.5],
  t0: [-0.5, 0.7, -0.5], t1: [0.5, 0.7, -0.5], t2: [0.5, 0.7, 0.5], t3: [-0.5, 0.7, 0.5],
  apex: [0, 1.25, 0],
  d0: [-0.14, 0, 0.5], d1: [0.14, 0, 0.5], d2: [0.14, 0.42, 0.5], d3: [-0.14, 0.42, 0.5],
};
const FACES = [
  { v: ['b3', 'b2', 't2', 't3'], c: [232, 211, 168] },
  { v: ['b2', 'b1', 't1', 't2'], c: [214, 190, 150] },
  { v: ['b1', 'b0', 't0', 't1'], c: [232, 211, 168] },
  { v: ['b0', 'b3', 't3', 't0'], c: [214, 190, 150] },
  { v: ['t3', 't2', 'apex'], c: [200, 80, 70] },
  { v: ['t2', 't1', 'apex'], c: [200, 80, 70] },
  { v: ['t1', 't0', 'apex'], c: [200, 80, 70] },
  { v: ['t0', 't3', 'apex'], c: [200, 80, 70] },
  { v: ['d0', 'd1', 'd2', 'd3'], c: [90, 60, 40], decal: true },
];
// 모델의 삼각형 수 (사각형 = 삼각형 2개)
export const HOUSE_TRIS = FACES.reduce((a, f) => a + f.v.length - 2, 0);

function project(p, th) {
  const [x, y, z] = p;
  const xr = x * Math.cos(th) + z * Math.sin(th);
  const zr = -x * Math.sin(th) + z * Math.cos(th);
  return { x: xr, y: -(y * Math.cos(ELEV)) + zr * Math.sin(ELEV), depth: zr * Math.cos(ELEV) + y * Math.sin(ELEV) };
}
function rotN(n, th) {
  return [n[0] * Math.cos(th) + n[2] * Math.sin(th), n[1], -n[0] * Math.sin(th) + n[2] * Math.cos(th)];
}
function faceNormal(f) {
  const [a, b, c] = f.v.map((k) => V[k]);
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return norm([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]);
}

// (cx, groundY)에 한 변 size px인 집을 th 각도로 돌려 그린다
export function drawHouse3D(ctx, cx, groundY, size, th) {
  const faces = FACES.map((f) => {
    const pts = f.v.map((k) => project(V[k], th));
    const n = rotN(faceNormal(f), th);
    const depth = pts.reduce((a, p) => a + p.depth, 0) / pts.length + (f.decal ? 0.01 : 0);
    // 뒷면 제거: 화면에서 시계 반대 방향이면 버린다
    const [a, b, c] = pts;
    const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    return { f, pts, n, depth, back: cross >= 0 };
  }).filter((x) => !x.back).sort((a, b) => a.depth - b.depth);
  for (const { f, pts, n } of faces) {
    const lit = 0.55 + 0.45 * Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
    ctx.fillStyle = `rgb(${f.c.map((v) => Math.round(v * lit)).join(',')})`;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(cx + p.x * size, groundY + p.y * size) : ctx.moveTo(cx + p.x * size, groundY + p.y * size)));
    ctx.closePath(); ctx.fill();
  }
}
