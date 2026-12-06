import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findReferences, termRecord, renderCategory, attachAliases } from '../tools/term-export.mjs';

const named = {
  path: 'test/resp.test.js',
  src: `import { test } from 'node:test';
import { createDebounce, createThrottle } from '../src/core/resp.js';
import { rng } from '../src/engine/draw.js';
const run = (f) => f;
test('shouldDebounce', () => {
  const d = createDebounce(18);
  run(d);
});
test('shouldThrottle', () => { createThrottle(5); rng(1); });
`,
};
const ns = {
  path: 'test/cam-a.test.js',
  src: `import { test } from 'node:test';
import * as K from '../src/core/cam-a.js';
test("shouldBloom", () => {
  K.bloom([1]); K.threshold(2); K.bloom([3]);
});
`,
};

test('shouldFindCoreFunctionsUsedInsideNamedTestBody', () => {
  assert.deepEqual(findReferences(['shouldDebounce'], [named, ns]), [
    { module: 'src/core/resp.js', functions: ['createDebounce'], tests: ['shouldDebounce'], testFile: 'test/resp.test.js' },
  ]);
});

test('shouldFindNamespaceCallsAndMergeSameModuleAcrossTests', () => {
  assert.deepEqual(findReferences(['shouldBloom'], [named, ns]), [
    { module: 'src/core/cam-a.js', functions: ['bloom', 'threshold'], tests: ['shouldBloom'], testFile: 'test/cam-a.test.js' },
  ]);
  const both = findReferences(['shouldDebounce', 'shouldThrottle'], [named]);
  assert.deepEqual(both[0].functions, ['createDebounce', 'createThrottle']);
  assert.deepEqual(both[0].tests, ['shouldDebounce', 'shouldThrottle']);
});

test('shouldIgnoreNonCoreImportsAndUnknownTests', () => {
  assert.deepEqual(findReferences(['shouldThrottle'], [named])[0].functions, ['createThrottle']);
  assert.deepEqual(findReferences(['shouldMissing'], [named]), []);
});

test('shouldBuildTermRecordWithGuideLinks', () => {
  const t = { no: 7, cat: '게임 필', slug: 'feel', term: '코요테 타임', def: 'd', ask: 'a', kind: 'real', demo: 'coyote-time', watch: 'w', tests: ['x'] };
  const r = termRecord(t, [{ module: 'src/core/platformer.js', functions: ['step'], tests: ['x'], testFile: 'test/platformer.test.js' }], 'https://ex.io/g/', 'https://gh.io/r/blob/main/');
  assert.deepEqual(r, {
    no: 7, cat: '게임 필', slug: 'feel', term: '코요테 타임', def: 'd', ask: 'a', kind: 'real', watch: 'w',
    guide: 'https://ex.io/g/#t-7', gif: 'https://ex.io/g/gifs/coyote-time.gif', demo: 'demos/coyote-time.js',
    demoUrl: 'https://gh.io/r/blob/main/demos/coyote-time.js',
    refs: [{ module: 'src/core/platformer.js', functions: ['step'], tests: ['x'], testFile: 'test/platformer.test.js' }],
  });
  assert.equal(termRecord({ ...t, ask: undefined, judge: 'j' }, [], 'https://ex.io/g/').judge, 'j');
});

test('shouldRenderCategoryMarkdownWithKindAndReferences', () => {
  const recs = [
    { no: 1, cat: '게임 필', slug: 'feel', term: '코요테 타임', en: ['coyote time'], symptoms: ['떨어져요', '씹혀요'], def: '정의', ask: '시킬 말', kind: 'real', watch: '볼 것', guide: 'G#t-1', gif: 'G/gifs/c.gif', demo: 'demos/c.js', refs: [{ module: 'src/core/platformer.js', functions: ['createBody', 'step'], tests: ['shouldA'], testFile: 'test/platformer.test.js' }] },
    { no: 2, cat: '게임 필', slug: 'feel', term: '임팩트 프레임', def: '정의2', judge: '기준', kind: 'sim', watch: '볼 것2', guide: 'G#t-2', gif: 'G/gifs/i.gif', demo: 'demos/i.js', refs: [] },
  ];
  const md = renderCategory(recs);
  assert.match(md, /^# 게임 필 \(feel\)/);
  assert.match(md, /## 1\. 코요테 타임 \[실제 동작\]\n- 영어: coyote time\n/);
  assert.match(md, /- 이럴 때: 떨어져요 \/ 씹혀요/);
  assert.match(md, /- 시킬 때: 시킬 말/);
  assert.match(md, /- 참고 구현: `src\/core\/platformer\.js` createBody, step \(테스트 `test\/platformer\.test\.js`: shouldA\)/);
  assert.match(md, /## 2\. 임팩트 프레임 \[시뮬레이션\]/);
  assert.match(md, /- 판단 기준: 기준/);
  assert.match(md, /- 참고 구현: 없음/);
});

test('shouldAttributeTestUsingOnlyFileHelperToFileCoreModule', () => {
  const helper = {
    path: 'test/platformer.test.js',
    src: `import { test } from 'node:test';
import { createBody, step } from '../src/core/platformer.js';
const jumpAfter = (n) => step(createBody({}), {}, n);
test('shouldIgnoreLateJump', () => { jumpAfter(5); });
test('shouldStep', () => { step(createBody({}), {}); });
`,
  };
  assert.deepEqual(findReferences(['shouldIgnoreLateJump', 'shouldStep'], [helper]), [
    { module: 'src/core/platformer.js', functions: ['createBody', 'step'], tests: ['shouldIgnoreLateJump', 'shouldStep'], testFile: 'test/platformer.test.js' },
  ]);
});

test('shouldFollowHelperToCoreFunctionsItUsesAndSkipUnrelatedModules', () => {
  const twoModules = {
    path: 'test/net-a.test.js',
    src: `import { test } from 'node:test';
import * as N from '../src/core/net-a.js';
import { createPredictedClient } from '../src/core/net.js';
test('shouldPredict', () => { createPredictedClient({}); });

const jitterRun = (delay) => {
  const buf = N.createJitterBuffer(delay);
  return N.netSchedule(buf);
};

test('shouldPlayOnTime', () => {
  jitterRun(7);
});
`,
  };
  assert.deepEqual(findReferences(['shouldPlayOnTime'], [twoModules]), [
    { module: 'src/core/net-a.js', functions: ['createJitterBuffer', 'netSchedule'], tests: ['shouldPlayOnTime'], testFile: 'test/net-a.test.js' },
  ]);
});

test('shouldAttachAliasesBySlugAndTermAndReportGaps', () => {
  const recs = [{ no: 1, slug: 'feel', term: '코요테 타임' }, { no: 2, slug: 'feel', term: '점프 버퍼링' }];
  const ok = attachAliases(recs, { feel: [{ term: '코요테 타임', en: ['coyote time'], alt: [], symptoms: ['떨어져요'] }, { term: '점프 버퍼링', en: ['jump buffering'], alt: ['점프 버퍼'], symptoms: ['씹혀요'] }] });
  assert.deepEqual(ok.errors, []);
  assert.deepEqual(ok.records[1], { no: 2, slug: 'feel', term: '점프 버퍼링', en: ['jump buffering'], alt: ['점프 버퍼'], symptoms: ['씹혀요'] });
  const bad = attachAliases(recs, { feel: [{ term: '코요테 타임', en: [], alt: [], symptoms: [] }, { term: '없는 용어', en: [], alt: [], symptoms: [] }] });
  assert.match(bad.errors.join('\n'), /별칭 없음: feel \/ 점프 버퍼링/);
  assert.match(bad.errors.join('\n'), /원문에 없는 별칭: feel \/ 없는 용어/);
});
