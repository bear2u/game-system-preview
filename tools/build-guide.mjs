// guide/index.html 생성: 원문 용어(data/source-terms.json) + 작업 결과 + 실제 테스트 실행 결과.
// 사용법: node tools/build-guide.mjs [--strict]   (--strict: 진행 전 용어가 하나라도 있으면 실패)
import { readFileSync, writeFileSync, copyFileSync, statSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { loadGuide } from './guide-load.mjs';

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

const { cats } = await loadGuide();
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
