import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchTerms } from '../tools/term-lookup.mjs';

const recs = [
  { no: 1, term: '코요테 타임', def: '발판 끝을 벗어난 직후 잠깐은 점프가 되는 봐주는 시간이다.', en: ['coyote time'], alt: [], symptoms: ['절벽 끝에서 점프를 눌렀는데 그냥 떨어져요'] },
  { no: 2, term: '점프 버퍼링', def: '땅에 닿기 직전에 누른 점프를 기억해 두는 것이다.', en: ['jump buffering'], alt: ['점프 버퍼'], symptoms: ['착지 직전에 누른 점프가 씹혀요'] },
  { no: 3, term: '화면 흔들림/트라우마', def: '폭발 때 화면이 흔들리는 연출이다.', en: ['screen shake', 'trauma'], alt: [], symptoms: ['폭발이 밋밋해요'] },
  { no: 4, term: '러버밴딩', def: '네트워크 지연으로 위치가 뒤로 되돌려지는 현상이다.', en: ['rubber banding'], alt: [], symptoms: ['온라인에서 캐릭터가 뒤로 끌려가요'] },
];

test('shouldPutExactNameFirstIgnoringSpaces', () => {
  assert.equal(searchTerms(recs, '코요테타임')[0].no, 1);
  assert.equal(searchTerms(recs, '점프 버퍼링')[0].no, 2);
});

test('shouldMatchEnglishNameCaseInsensitiveAndPartOfSlashName', () => {
  assert.equal(searchTerms(recs, 'Screen Shake')[0].no, 3);
  assert.equal(searchTerms(recs, '트라우마')[0].no, 3);
});

test('shouldFindTermFromSymptomSentence', () => {
  assert.equal(searchTerms(recs, '발판 끝에서 점프가 안 되고 떨어져요')[0].no, 1);
  assert.equal(searchTerms(recs, '착지하기 직전에 점프 눌렀는데 무시돼요')[0].no, 2);
  assert.equal(searchTerms(recs, '멀티에서 캐릭터가 뒤로 끌려가요')[0].no, 4);
});

test('shouldDiscountCommonSentenceEndingsWhenMatchingSymptoms', () => {
  const common = [
    { no: 1, term: '가', def: '', symptoms: ['그냥 있어요'] },
    { no: 2, term: '나', def: '', symptoms: ['나무가 흔들리고 있어요'] },
    { no: 3, term: '다', def: '', symptoms: ['적이 안 보이고 있어요'] },
    { no: 4, term: '라', def: '', symptoms: ['점수가 그냥 그대로 있어요'] },
    { no: 5, term: '화면 흔들림', def: '', symptoms: ['폭발이 터져도 화면이 조용해요'] },
  ];
  assert.equal(searchTerms(common, '폭발했는데 화면이 그냥 가만히 있어요')[0].no, 5);
});

test('shouldReturnEmptyForUnrelatedQueryAndLimitCount', () => {
  assert.deepEqual(searchTerms(recs, 'xyz qqq'), []);
  assert.equal(searchTerms(recs, '점프', 1).length, 1);
});

// 실제 데이터로 보는 검색 품질: 개발자가 할 법한 말 10개가 맞는 용어를 상위 3개 안에 찾는가.
import { readFileSync, readdirSync } from 'node:fs';
const realRecords = () => {
  const source = JSON.parse(readFileSync('data/source-terms.json', 'utf8'));
  const aliases = readdirSync('data/term-aliases').flatMap((f) => JSON.parse(readFileSync(`data/term-aliases/${f}`, 'utf8')));
  let no = 0;
  return source.flatMap((c) => c.items.map((t) => ({ no: ++no, cat: c.cat, ...t, ...aliases.find((a) => a.term === t.term) })));
};

test('shouldPutRealTermFirstForKoreanAndEnglishNames', () => {
  const recs = realRecords();
  for (const [q, want] of [['coyote time', '코요테 타임'], ['hitstop', '히트스톱'], ['shadow acne', '섀도 바이어스/아크네/피터패닝'], ['클라 예측', '클라이언트 측 예측']]) {
    assert.equal(searchTerms(recs, q)[0].term, want, q);
  }
});

// 바꿔 말한 증상은 글자 겹침의 한계가 있다(예: "화면이 가만히 있어요" = 흔들림 없음). 후보 5개 안에 드는 비율로 본다.
test('shouldFindMostParaphrasedSymptomsInTop5', () => {
  const recs = realRecords();
  const cases = [
    ['낭떠러지에서 한 박자 늦게 점프 누르면 그냥 떨어짐', ['코요테 타임']],
    ['때릴 때 손맛이 없어요', ['히트스톱', '쥬스', '임팩트 프레임']],
    ['폭발했는데 화면이 그냥 가만히 있어요', ['화면 흔들림/트라우마']],
    ['그림자가 물체에서 떠 보여요', ['섀도 바이어스/아크네/피터패닝']],
    ['내가 누르고 한참 뒤에야 캐릭터가 움직여요 핑 때문에', ['클라이언트 측 예측']],
    ['멀리 있는 물체가 갑자기 툭 나타나요', ['스트리밍', 'LOD(디테일 수준)']],
    ['카메라가 캐릭터한테 너무 딱 붙어서 어지러워요', ['카메라 감쇠/스무딩']],
  ];
  const miss = cases.filter(([q, ok]) => !searchTerms(recs, q, 5).some((r) => ok.includes(r.term))).map(([q]) => q);
  assert.ok(miss.length <= 1, `놓친 증상 ${miss.length}개: ${miss.join(' | ')}`);
});
