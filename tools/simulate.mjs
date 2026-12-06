// 캔버스 없이 데모의 update만 돌려 타이밍을 확인한다: node tools/simulate.mjs <id> [field...]
const id = process.argv[2];
const demo = (await import(`../demos/${id}.js`)).default;
const states = demo.variants.map((v, i) => demo.init({ params: v.params || {}, assets: {}, variant: v, index: i }));
let prev = {};
for (let f = 0; f < demo.frames; f++) {
  const raw = demo.input ? demo.input(f) : {};
  const inp = { ...raw };
  for (const k of ['left','right','up','down','jump','attack','dodge','fire']) inp[`${k}Pressed`] = !!raw[k] && !prev[k];
  states.forEach((s, i) => demo.update(s, inp, { frame: f, params: demo.variants[i].params || {}, assets: {}, variant: demo.variants[i], index: i }));
  prev = raw;
  const pops = states.map((s) => (s.popups || []).filter((p) => p.t === 0).map((p) => p.str));
  if (pops.some((p) => p.length) || (demo.trace && f % 10 === 0)) console.log(f, JSON.stringify(pops), demo.trace ? JSON.stringify(states.map(demo.trace)) : '');
  states.forEach((s) => { for (const p of s.popups || []) p.t++; });
}
console.log('final', JSON.stringify(states.map((s) => s.body ? { x: +s.body.x.toFixed(1), y: +s.body.y.toFixed(1) } : null)));
