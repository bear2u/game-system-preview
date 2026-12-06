// 작업 단위 하나의 결과만 검사한다 (가이드 HTML은 쓰지 않는다).
// 사용법: node tools/check-unit.mjs <unit>   예: node tools/check-unit.mjs resp
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { mergeTerms } from './guide-data.mjs';

const unit = process.argv[2];
if (!unit) { console.error('사용법: node tools/check-unit.mjs <unit>'); process.exit(2); }
const file = `data/cats/${unit}.mjs`;
const done = (await import(pathToFileURL(file).href)).default;
const source = JSON.parse(readFileSync('data/source-terms.json', 'utf8'));
const testNames = new Set(readdirSync('test').filter((f) => f.endsWith('.test.js'))
  .flatMap((f) => [...readFileSync(`test/${f}`, 'utf8').matchAll(/test\('([^']+)'/g)].map((m) => m[1])));
const gifInfo = (id) => {
  const gif = `guide/gifs/${id}.gif`, demo = `demos/${id}.js`;
  if (!existsSync(gif) || !existsSync(demo)) return { exists: false };
  return { exists: true, gifMtime: statSync(gif).mtimeMs, demoMtime: statSync(demo).mtimeMs };
};
const { errors } = mergeTerms({ source, done, testNames, gifInfo });
const sizes = done.map((d) => existsSync(`guide/gifs/${d.demo}.gif`) ? Math.round(statSync(`guide/gifs/${d.demo}.gif`).size / 1024) : null);
for (const [i, d] of done.entries()) {
  if (!d.watch || d.watch.length < 20) errors.push(`watch 설명이 너무 짧음: ${d.term}`);
  if (sizes[i] > 400) errors.push(`GIF가 400KB 초과: ${d.demo} (${sizes[i]}KB)`);
  if (!d.demo?.startsWith(`${unit.split('-')[0]}-`)) errors.push(`데모 id는 '${unit.split('-')[0]}-'로 시작해야 함: ${d.demo}`);
}
console.log(JSON.stringify({ unit, terms: done.length, kinds: done.reduce((a, d) => (a[d.kind] = (a[d.kind] || 0) + 1, a), {}), kb: Object.fromEntries(done.map((d, i) => [d.demo, sizes[i]])) }));
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('OK');
