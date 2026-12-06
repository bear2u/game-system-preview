// game-term 스킬 데이터를 만든다. 사용법: node tools/export-terms.mjs <스킬 폴더>
// 쓰는 것: data/terms.json, references/categories/<slug>.md, reference/(src/core, src/engine/draw.js, 참조된 테스트)
// 스킬 쪽 파일은 손으로 고치지 않는다. 이 저장소가 원본이다.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { loadGuide } from './guide-load.mjs';
import { findReferences, termRecord, renderCategory, attachAliases } from './term-export.mjs';

const SITE = 'https://bear2u.github.io/game-system-preview/';
const REPO = 'https://github.com/bear2u/game-system-preview/blob/main/';
const out = process.argv[2];
if (!out) { console.error('사용법: node tools/export-terms.mjs <스킬 폴더>'); process.exit(2); }

const { cats, testFiles } = await loadGuide();
const pending = cats.flatMap((c) => c.items).filter((t) => t.status !== 'done');
if (pending.length) throw new Error(`진행 전 용어가 있어 내보내지 않습니다: ${pending.length}개`);
const files = testFiles.map((p) => ({ path: p, src: readFileSync(p, 'utf8') }));
const base = cats.flatMap((c) => c.items.map((t) => termRecord({ ...t, slug: c.slug }, findReferences(t.tests || [], files), SITE, REPO)));
const aliasFiles = Object.fromEntries(cats.map((c) => [c.slug, existsSync(`data/term-aliases/${c.slug}.json`) ? JSON.parse(readFileSync(`data/term-aliases/${c.slug}.json`, 'utf8')) : []]));
const { records, errors: aliasErrors } = attachAliases(base, aliasFiles);
if (aliasErrors.length) throw new Error(`별칭 데이터 오류 ${aliasErrors.length}건:\n${aliasErrors.slice(0, 20).join('\n')}`);

// 참고 함수가 실제로 export되는지, 비어 있지 않은지 확인한다(이름만 맞고 없는 함수를 안내하지 않게).
const missing = [];
for (const r of records) for (const ref of r.refs) {
  const mod = await import(pathToFileURL(path.resolve(ref.module)).href);
  if (!ref.functions.length) missing.push(`${r.term}: ${ref.module} (함수 목록이 비어 있음)`);
  for (const fn of ref.functions) if (!(fn in mod)) missing.push(`${r.term}: ${ref.module} ${fn}`);
}
if (missing.length) throw new Error(`잘못된 참고 함수 ${missing.length}개:\n${missing.join('\n')}`);

for (const d of ['data', 'references/categories', 'reference']) rmSync(path.join(out, d), { recursive: true, force: true });
mkdirSync(path.join(out, 'data'), { recursive: true });
mkdirSync(path.join(out, 'references/categories'), { recursive: true });
writeFileSync(path.join(out, 'data/terms.json'), JSON.stringify(records, null, 1) + '\n');
for (const c of cats) writeFileSync(path.join(out, `references/categories/${c.slug}.md`), renderCategory(records.filter((r) => r.slug === c.slug)));

// 참고 구현 복사: src/core 전부(서로 import한다)와 draw.js(rng), 참조된 테스트 파일.
const copy = (rel) => { mkdirSync(path.dirname(path.join(out, 'reference', rel)), { recursive: true }); copyFileSync(rel, path.join(out, 'reference', rel)); };
for (const f of readdirSync('src/core')) copy(`src/core/${f}`);
for (const f of readdirSync('src/engine')) copy(`src/engine/${f}`);
const usedTests = [...new Set(records.flatMap((r) => r.refs.map((x) => x.testFile)))].sort();
for (const t of usedTests) copy(t);
// 일부 테스트는 데모 파일을 직접 불러 장면을 검사한다. 그 데모만 같이 복사한다.
const demos = [...new Set(usedTests.flatMap((t) => [...readFileSync(t, 'utf8').matchAll(/\.\.\/(demos\/[\w-]+\.js)/g)].map((m) => m[1])))];
for (const d of demos) copy(d);
// 복사본만으로 테스트가 돌아가야 스킬 사용자가 참고 사례를 실행해 볼 수 있다.
try {
  execFileSync('node', ['--test', ...usedTests], { cwd: path.join(out, 'reference'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
} catch (e) {
  throw new Error(`복사한 참고 테스트가 실패합니다:\n${(e.stdout || e.message).split('\n').filter((l) => /^not ok|error:/.test(l.trim())).slice(0, 20).join('\n')}`);
}
mkdirSync(path.join(out, 'scripts'), { recursive: true });
copyFileSync('tools/term-lookup.mjs', path.join(out, 'scripts/term-lookup.mjs'));

const withRefs = records.filter((r) => r.refs.length);
console.log(JSON.stringify({
  out, terms: records.length, withRefs: withRefs.length,
  byKind: records.reduce((a, r) => (a[r.kind] = (a[r.kind] || 0) + 1, a), {}),
  refsByKind: withRefs.reduce((a, r) => (a[r.kind] = (a[r.kind] || 0) + 1, a), {}),
  testFiles: usedTests.length, demosCopied: demos.length,
}));
