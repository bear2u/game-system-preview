// guide/index.html 생성: 원문 용어(data/source-terms.json) + 작업 결과 + 실제 테스트 실행 결과.
// 사용법: node tools/build-guide.mjs [--strict]   (--strict: 진행 전 용어가 하나라도 있으면 실패)
import { readFileSync, writeFileSync, copyFileSync, statSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { GAME_FEEL, PILOT_SIM, ROADMAP } from '../data/terms.mjs';
import { mergeTerms } from './guide-data.mjs';

const SLUG = {
  '게임 필': 'feel', '재미와 동기': 'fun', '반응성': 'resp', '인터페이스': 'ui', '반응성과 멀티플레이어': 'net',
  '성능': 'perf', '빛': 'light', '그림자 및 어둠': 'shadow', '재질 및 표면': 'mat', '반사': 'refl',
  '하늘, 공기 및 물': 'sky', '카메라': 'cam', '지오메트리 및 디테일': 'geo', '자연': 'nature', '오디오': 'audio', '제작 및 품질': 'prod',
};
const testFiles = readdirSync('test').filter((f) => f.endsWith('.test.js')).map((f) => `test/${f}`);

function passingTests() {
  let out;
  try {
    out = execFileSync('node', ['--test', ...testFiles], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  } catch (e) {
    throw new Error(`테스트 실패: 가이드를 만들지 않습니다.\n${e.stdout || e.message}`);
  }
  const pass = Number(/# pass (\d+)/.exec(out)?.[1]);
  const fail = Number(/# fail (\d+)/.exec(out)?.[1]);
  if (!pass || fail) throw new Error(`테스트 결과를 읽을 수 없거나 실패가 있습니다: pass=${pass} fail=${fail}`);
  return pass;
}

const testNames = new Set(testFiles.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/test\('([^']+)'/g)].map((m) => m[1])));
const mtime = (p) => statSync(p).mtimeMs;
const gifInfo = (id) => {
  const gif = `guide/gifs/${id}.gif`, demo = `demos/${id}.js`;
  if (!existsSync(gif) || !existsSync(demo)) return { exists: false };
  return { exists: true, gifMtime: mtime(gif), demoMtime: mtime(demo) };
};

const source = JSON.parse(readFileSync('data/source-terms.json', 'utf8'));
const catFiles = existsSync('data/cats') ? readdirSync('data/cats').filter((f) => f.endsWith('.mjs')).sort() : [];
const fromCats = [];
for (const f of catFiles) fromCats.push(...(await import(pathToFileURL(`data/cats/${f}`).href)).default);
const done = [
  ...GAME_FEEL.map((t) => ({ ...t, cat: '게임 필' })),
  ...PILOT_SIM,
  ...fromCats,
];

const { cats, errors } = mergeTerms({ source, done, testNames, gifInfo });
if (errors.length) throw new Error(`가이드 데이터 오류 ${errors.length}건:\n${errors.join('\n')}`);
const norm = (s) => s.replace(/\s+/g, '');
const planned = (cat, term) => ROADMAP.find((c) => c.cat === cat)?.items.find((i) => norm(i.term) === norm(term))?.kind;
for (const c of cats) {
  c.slug = SLUG[c.cat];
  if (!c.slug) throw new Error(`카테고리 slug 없음: ${c.cat}`);
  for (const t of c.items) if (t.status !== 'done') t.plan = planned(c.cat, t.term) || 'concept';
}
const pending = cats.flatMap((c) => c.items).filter((t) => t.status !== 'done');
if (process.argv.includes('--strict') && pending.length) throw new Error(`진행 전 용어 ${pending.length}개: ${pending.map((t) => t.term).join(', ')}`);

const doneItems = cats.flatMap((c) => c.items).filter((t) => t.status === 'done');
const gifBytes = doneItems.reduce((n, t) => n + statSync(`guide/gifs/${t.demo}.gif`).size, 0);
const data = {
  cats,
  tests: passingTests(),
  foot: `마지막 생성 ${new Date().toLocaleDateString('sv-SE')} · 스프라이트: /generate2dsprite, 경로 local:codex-cli(구독 사용, API 요금 기록 없음) · GIF ${doneItems.length}개, 합계 ${(gifBytes / 1048576).toFixed(1)}MB · 원문: data/source-guide.md`,
};

const tpl = readFileSync('tools/guide-template.html', 'utf8');
if (!tpl.includes('/*DATA*/null')) throw new Error('템플릿에 /*DATA*/ 자리가 없습니다');
const json = JSON.stringify(data).replace(/</g, '\\u003c');
writeFileSync('guide/index.html', tpl.replace('/*DATA*/null', json));
copyFileSync('assets/hero.png', 'guide/hero.png');
console.log(JSON.stringify({ out: 'guide/index.html', done: doneItems.length, total: doneItems.length + pending.length, pending: pending.length, tests: data.tests, gifMB: +(gifBytes / 1048576).toFixed(1) }));
