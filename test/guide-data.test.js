import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeTerms } from '../tools/guide-data.mjs';

const source = [
  { cat: '반응성', items: [
    { term: '체감 지연', def: '정의 A', ask: '시킬 A' },
    { term: '디바운스/스로틀', def: '정의 B', judge: '기준 B' },
  ] },
];
const okGif = () => ({ exists: true, gifMtime: 2, demoMtime: 1 });
const base = { source, testNames: new Set(['shouldX']), gifInfo: okGif };

test('shouldCopyDefinitionAndAskFromSource', () => {
  const done = [{ cat: '반응성', term: '체감 지연', kind: 'real', demo: 'resp-latency', watch: 'w', tests: ['shouldX'] }];
  const r = mergeTerms({ ...base, done });
  assert.deepEqual(r.errors, []);
  const item = r.cats[0].items.find((i) => i.term === '체감 지연');
  assert.equal(item.def, '정의 A');
  assert.equal(item.ask, '시킬 A');
  assert.equal(item.status, 'done');
});

test('shouldReportUnknownAndDuplicateTerms', () => {
  const e = { cat: '반응성', kind: 'real', demo: 'resp-latency', watch: 'w', tests: [] };
  const done = [{ ...e, term: '체감 지연' }, { ...e, term: '체감 지연' }, { ...e, term: '없는 용어' }];
  const r = mergeTerms({ ...base, done });
  assert.equal(r.errors.length, 2);
  assert.match(r.errors.join('\n'), /중복.*체감 지연/);
  assert.match(r.errors.join('\n'), /원문에 없는 용어.*없는 용어/);
});

test('shouldReportMissingTestStaleOrMissingGifAndBadKind', () => {
  const gifInfo = (id) => ({ 'resp-old': { exists: true, gifMtime: 1, demoMtime: 5 }, 'resp-none': { exists: false } }[id] || { exists: true, gifMtime: 2, demoMtime: 1 });
  const done = [
    { cat: '반응성', term: '체감 지연', kind: 'real', demo: 'resp-old', watch: 'w', tests: ['shouldNope'] },
    { cat: '반응성', term: '디바운스/스로틀', kind: 'magic', demo: 'resp-none', watch: 'w', tests: [] },
  ];
  const r = mergeTerms({ ...base, gifInfo, done }).errors.join('\n');
  assert.match(r, /없는 테스트.*shouldNope/);
  assert.match(r, /GIF가 데모보다 오래됨.*resp-old/);
  assert.match(r, /GIF 없음.*resp-none/);
  assert.match(r, /분류값.*magic/);
});
