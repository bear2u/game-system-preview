// 가이드 데이터 조립: 원문 용어(data/source-terms.json) + 작업 결과(data/terms.mjs, data/cats/*.mjs)를 검증하며 합친다.
// build-guide.mjs(페이지)와 export-terms.mjs(스킬 데이터)가 같은 데이터를 쓰도록 한곳에 둔다.
import { readFileSync, statSync, readdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { GAME_FEEL, PILOT_SIM, ROADMAP } from '../data/terms.mjs';
import { mergeTerms } from './guide-data.mjs';

export const SLUG = {
  '게임 필': 'feel', '재미와 동기': 'fun', '반응성': 'resp', '인터페이스': 'ui', '반응성과 멀티플레이어': 'net',
  '성능': 'perf', '빛': 'light', '그림자 및 어둠': 'shadow', '재질 및 표면': 'mat', '반사': 'refl',
  '하늘, 공기 및 물': 'sky', '카메라': 'cam', '지오메트리 및 디테일': 'geo', '자연': 'nature', '오디오': 'audio', '제작 및 품질': 'prod',
};

export async function loadGuide() {
  const testFiles = readdirSync('test').filter((f) => f.endsWith('.test.js')).map((f) => `test/${f}`);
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
  for (const f of catFiles) fromCats.push(...(await import(pathToFileURL(path.resolve(`data/cats/${f}`)).href)).default);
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
  return { cats, testFiles };
}
