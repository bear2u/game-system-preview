// 용어 찾기: 이름(띄어쓰기 무시), 영어 이름, 다른 이름, 증상 문장으로 용어 후보를 점수 순으로 돌려준다.
// 의미를 이해하는 검색이 아니라 글자 겹침이다. 최종 판단은 후보의 정의를 읽고 한다.
const norm = (s) => s.toLowerCase().replace(/[\s\p{P}]+/gu, '');
const bigrams = (s) => new Set(s.toLowerCase().split(/[\s\p{P}]+/u).flatMap((w) => [...w].slice(0, -1).map((c, i) => c + w[i + 1])));

// 흔한 글자 조합(어미 "어요", "있어" 등)은 거의 모든 문장에 있어 단서가 되지 않는다. 문서 빈도로 가중치를 낮춘다(IDF).
function idfTable(recs) {
  const df = new Map();
  for (const r of recs) for (const b of bigrams(docText(r))) df.set(b, (df.get(b) || 0) + 1);
  return (b) => Math.log((recs.length + 1) / ((df.get(b) || 0) + 1)) + 0.1;
}
const docText = (r) => `${r.def || ''} ${r.ask || ''} ${r.judge || ''} ${(r.symptoms || []).join(' ')}`;

function overlap(qb, text, idf) {
  let total = 0, hit = 0;
  const tb = bigrams(text);
  for (const b of qb) { const w = idf(b); total += w; if (tb.has(b)) hit += w; }
  return total ? hit / total : 0;
}

export function searchTerms(recs, query, limit = 5) {
  const q = norm(query);
  const qb = bigrams(query);
  if (!q) return [];
  const idf = idfTable(recs);
  const scored = recs.map((r) => {
    const names = [r.term, ...r.term.split(/[/()（）,]/), ...(r.en || []), ...(r.alt || [])].map(norm).filter((n) => n.length >= 2);
    let name = 0;
    for (const n of names) {
      if (n === q) name = Math.max(name, 100);
      else if (q.includes(n)) name = Math.max(name, 40 + n.length);
      else if (n.includes(q) && q.length >= 2) name = Math.max(name, 30);
    }
    const symptom = Math.max(0, ...(r.symptoms || []).map((s) => overlap(qb, s, idf)));
    const text = overlap(qb, `${r.def} ${r.ask || ''} ${r.judge || ''}`, idf);
    return { r, score: name + 30 * symptom + 10 * text };
  });
  return scored.filter((x) => x.score >= 5).sort((a, b) => b.score - a.score || a.r.no - b.r.no).slice(0, limit).map((x) => ({ ...x.r, score: +x.score.toFixed(1) }));
}
