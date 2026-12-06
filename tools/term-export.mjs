// 스킬(game-term)로 내보낼 용어 데이터를 만든다: 용어마다 가이드 링크와, 카드의 테스트가 실제로 부르는 src/core 함수.

// 테스트 파일에서 test('이름', ...) 블록마다 본문 텍스트를 잘라 낸다(다음 test( 전까지).
function testBlocks(src) {
  const marks = [...src.matchAll(/^test\(\s*(['"])(.+?)\1/gm)];
  return new Map(marks.map((m, i) => [m[2], src.slice(m.index, marks[i + 1]?.index ?? src.length)]));
}

// ../src/core/*.js 가져오기만 본다: import { a, b } from ... 와 import * as K from ...
function coreImports(src) {
  const out = [];
  for (const m of src.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]\.\.\/(src\/core\/[^'"]+)['"]/g)) {
    out.push({ module: m[2], names: m[1].split(',').map((s) => s.trim().split(/\s+as\s+/).pop()).filter(Boolean) });
  }
  for (const m of src.matchAll(/import\s*\*\s*as\s*(\w+)\s*from\s*['"]\.\.\/(src\/core\/[^'"]+)['"]/g)) out.push({ module: m[2], ns: m[1] });
  return out;
}

const uniq = (xs) => [...new Set(xs)];

// 블록 첫 문장(test(...) 호출) 뒤로 이어지는 다음 맨 위 수준 문장의 시작 위치.
function topLevelEnd(block) {
  const m = block.slice(1).search(/^(?:const|let|function|\/\/|import\s)/m);
  return m < 0 ? block.length : m + 1;
}

// 파일 맨 위 수준의 도우미 정의(const/let/function 이름 = 본문). 다음 맨 위 수준 문장 전까지를 본문으로 본다.
function topLevelHelpers(src) {
  const starts = [...src.matchAll(/^(?:test\(|import\s|\/\/|(?:const|let|function)\s+(\w+))/gm)];
  return new Map(starts.filter((m) => m[1]).map((m) => [m[1], src.slice(m.index, starts[starts.indexOf(m) + 1]?.index ?? src.length)]));
}

// 본문이 부르는 도우미를 따라가(도우미가 부르는 도우미까지) 그 텍스트를 모은다.
function helperText(body, helpers) {
  const seen = new Set();
  let frontier = body;
  for (;;) {
    const next = [...helpers.keys()].filter((n) => !seen.has(n) && new RegExp(`\\b${n}\\b`).test(frontier));
    if (!next.length) break;
    next.forEach((n) => seen.add(n));
    frontier = next.map((n) => helpers.get(n)).join('\n');
  }
  return [...seen].map((n) => helpers.get(n)).join('\n');
}

const coreUse = (imp, text) => (imp.ns
  ? [...text.matchAll(new RegExp(`\\b${imp.ns}\\.(\\w+)`, 'g'))].map((m) => m[1])
  : imp.names.filter((n) => new RegExp(`\\b${n}\\b`).test(text)));

export function findReferences(testNames, files) {
  const byModule = new Map();
  for (const name of testNames) {
    for (const f of files) {
      const body = testBlocks(f.src).get(name);
      if (body === undefined) continue;
      // 본문만 보면 test() 다음에 오는 도우미 정의까지 잘려 들어오므로, test( 호출문 자체만 본다.
      const call = body.slice(0, topLevelEnd(body));
      let imps = coreImports(f.src).map((imp) => ({ ...imp, used: coreUse(imp, call) }));
      // 본문이 파일의 도우미만 부르면 그 도우미가 쓰는 core 함수를 따라간다.
      if (!imps.some((i) => i.used.length)) {
        const via = helperText(call, topLevelHelpers(f.src));
        imps = imps.map((imp) => ({ ...imp, used: coreUse(imp, via) }));
      }
      for (const { module, used } of imps) {
        if (!used.length) continue;
        const r = byModule.get(module) || { module, functions: [], tests: [], testFile: f.path };
        r.functions = uniq([...r.functions, ...used]);
        r.tests = uniq([...r.tests, name]);
        byModule.set(module, r);
      }
    }
  }
  return [...byModule.values()];
}

export function termRecord(t, refs, site, repo) {
  return {
    no: t.no, cat: t.cat, slug: t.slug, term: t.term, def: t.def,
    ...(t.ask ? { ask: t.ask } : {}), ...(t.judge ? { judge: t.judge } : {}),
    kind: t.kind, watch: t.watch,
    guide: `${site}#t-${t.no}`, gif: `${site}gifs/${t.demo}.gif`, demo: `demos/${t.demo}.js`, demoUrl: `${repo}demos/${t.demo}.js`,
    refs,
  };
}

const KIND = { real: '실제 동작', sim: '시뮬레이션', concept: '개념 시각화' };

// 카테고리 하나의 용어 목록 문서 (스킬의 references/categories/<slug>.md)
export function renderCategory(recs) {
  const head = `# ${recs[0].cat} (${recs[0].slug})\n\n분류: 실제 동작 = 데모 코드에서 그 기능이 돌아가고 테스트가 그 계산을 검증 / 시뮬레이션 = 원리를 2D로 줄여 흉내 / 개념 시각화 = 그림 설명.\n`;
  const ref = (r) => `\`${r.module}\` ${r.functions.join(', ')} (테스트 \`${r.testFile}\`: ${r.tests.join(', ')})`;
  const items = recs.map((t) => [
    `## ${t.no}. ${t.term} [${KIND[t.kind]}]`,
    ...(t.en?.length ? [`- 영어: ${t.en.join(', ')}`] : []),
    `- 정의: ${t.def}`,
    ...(t.symptoms?.length ? [`- 이럴 때: ${t.symptoms.join(' / ')}`] : []),
    t.ask ? `- 시킬 때: ${t.ask}` : `- 판단 기준: ${t.judge}`,
    `- GIF에서 볼 것: ${t.watch}`,
    `- 가이드: ${t.guide} · GIF: ${t.gif} · 데모 소스: ${t.demoUrl}`,
    `- 참고 구현: ${t.refs.length ? t.refs.map(ref).join(' / ') : '없음'}`,
  ].join('\n'));
  return `${head}\n${items.join('\n\n')}\n`;
}

// data/term-aliases/<slug>.json 의 영어 이름·다른 이름·증상을 용어에 붙인다. 빠진 용어와 원문에 없는 용어는 오류.
export function attachAliases(records, bySlug) {
  const errors = [];
  const key = (slug, term) => `${slug}|${term.replace(/\s+/g, '')}`;
  const table = new Map();
  for (const [slug, list] of Object.entries(bySlug)) for (const a of list) table.set(key(slug, a.term), a);
  const known = new Set(records.map((r) => key(r.slug, r.term)));
  for (const [k, a] of table) if (!known.has(k)) errors.push(`원문에 없는 별칭: ${k.split('|')[0]} / ${a.term}`);
  const out = records.map((r) => {
    const a = table.get(key(r.slug, r.term));
    if (!a) { errors.push(`별칭 없음: ${r.slug} / ${r.term}`); return r; }
    return { ...r, en: a.en || [], alt: a.alt || [], symptoms: a.symptoms || [] };
  });
  return { records: out, errors };
}
