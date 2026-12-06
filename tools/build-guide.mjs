// guide/index.html 생성: data/terms.mjs + 실제 테스트 실행 결과를 템플릿에 넣는다.
// 사용법: node tools/build-guide.mjs
import { readFileSync, writeFileSync, copyFileSync, statSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { GAME_FEEL, PILOT_SIM, ROADMAP } from '../data/terms.mjs';

function passingTests() {
  let out;
  try {
    out = execFileSync('node', ['--test', ...readdirSync('test').filter((f) => f.endsWith('.test.js')).map((f) => `test/${f}`)], { encoding: 'utf8' });
  } catch (e) {
    throw new Error(`테스트 실패: 가이드를 만들지 않습니다.\n${e.stdout || e.message}`);
  }
  const pass = Number(/# pass (\d+)/.exec(out)?.[1]);
  const fail = Number(/# fail (\d+)/.exec(out)?.[1]);
  if (!pass || fail) throw new Error(`테스트 결과를 읽을 수 없거나 실패가 있습니다: pass=${pass} fail=${fail}`);
  return pass;
}

const all = [...GAME_FEEL, ...PILOT_SIM];
const gifBytes = all.reduce((n, t) => n + statSync(`guide/gifs/${t.demo}.gif`).size, 0);
const road = ROADMAP.flatMap((c) => c.items);
const n = (k) => road.filter((t) => t.kind === k).length;

const data = {
  feel: GAME_FEEL,
  extra: PILOT_SIM,
  roadmap: ROADMAP,
  tests: passingTests(),
  plan: [
    { kind: '실제 동작', n: n('real'), out: '이번과 같은 OFF/ON 비교 GIF. 2D 게임 코드에서 기능을 실제로 켜고 끈다.', effort: '게임 필 묶음의 약 2.3배. 적·소품·타일 스프라이트와 배경 몇 장을 더 만들어야 한다.' },
    { kind: '시뮬레이션', n: n('sim'), out: '원리를 2D 장면이나 그래프로 줄인 GIF(네트워크 지연, 섀도 맵, LOD 전환 등). 카드에 시뮬레이션이라고 표시한다.', effort: '게임 필 묶음의 약 2.5~3배. 3D 렌더링 용어는 2D로 옮기는 설계가 데모마다 따로 필요하다.' },
    { kind: '개념 시각화', n: n('concept'), out: 'GIF 대신 설명 그림 한 장과 판단 기준 카드. “실제 테스트”라고 부르지 않는다.', effort: '게임 필 묶음의 약 0.5배.' },
  ],
  foot: `만든 날짜 2026-12-06 · 스프라이트: /generate2dsprite, 경로 local:codex-cli(구독 사용, API 요금 기록 없음) · GIF ${all.length}개, 합계 ${(gifBytes / 1048576).toFixed(1)}MB · 데이터: data/terms.mjs · 작업량 기준: 게임 필 묶음(GIF 38개)은 파일 시각으로 약 35분, 플랜 5시간 한도의 약 6%를 썼다`,
};

const tpl = readFileSync('tools/guide-template.html', 'utf8');
if (!tpl.includes('/*DATA*/null')) throw new Error('템플릿에 /*DATA*/ 자리가 없습니다');
const json = JSON.stringify(data).replace(/</g, '\\u003c');
writeFileSync('guide/index.html', tpl.replace('/*DATA*/null', json));
copyFileSync('assets/hero.png', 'guide/hero.png');
console.log(JSON.stringify({ out: 'guide/index.html', terms: all.length, roadmap: road.length, tests: data.tests, gifMB: +(gifBytes / 1048576).toFixed(1) }));
