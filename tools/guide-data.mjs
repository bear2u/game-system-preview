// 원문 용어 목록과 작업 결과를 합친다. 정의·시킬 때·판단 기준은 항상 원문에서 가져온다.
const norm = (s) => s.replace(/\s+/g, '');

const KINDS = new Set(['real', 'sim', 'concept']);

export function mergeTerms({ source, done, testNames, gifInfo }) {
  const errors = [];
  const seen = new Set();
  for (const d of done) {
    const key = `${norm(d.cat)}|${norm(d.term)}`;
    if (seen.has(key)) errors.push(`중복: ${d.cat} / ${d.term}`);
    seen.add(key);
    const inSource = source.some((c) => norm(c.cat) === norm(d.cat) && c.items.some((s) => norm(s.term) === norm(d.term)));
    if (!inSource) errors.push(`원문에 없는 용어: ${d.cat} / ${d.term}`);
    if (!KINDS.has(d.kind)) errors.push(`분류값이 잘못됨: ${d.term} → ${d.kind}`);
    for (const t of d.tests || []) if (!testNames.has(t)) errors.push(`없는 테스트 이름: ${d.term} → ${t}`);
    const g = gifInfo(d.demo);
    if (!g.exists) errors.push(`GIF 없음: ${d.demo}`);
    else if (g.gifMtime < g.demoMtime) errors.push(`GIF가 데모보다 오래됨: ${d.demo}`);
  }
  let no = 0;
  const cats = source.map((c, ci) => ({
    cat: c.cat,
    no: ci + 1,
    items: c.items.map((s) => {
      const d = done.find((x) => norm(x.cat) === norm(c.cat) && norm(x.term) === norm(s.term));
      const text = { def: s.def, ...(s.ask ? { ask: s.ask } : {}), ...(s.judge ? { judge: s.judge } : {}) };
      no += 1;
      return d ? { ...d, ...text, term: s.term, cat: c.cat, no, status: 'done' } : { term: s.term, cat: c.cat, no, ...text, status: 'pending' };
    }),
  }));
  return { cats, errors };
}
