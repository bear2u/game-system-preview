# 작업 단위 지시서 (3단계 서브에이전트용)

프로젝트: `/Users/symverse/game-system-preview` — 게임 개발 용어 308개를 2D 데모 GIF로 보여 주는 가이드. 게임 필 37개는 이미 끝났다. 너는 용어 몇 개로 된 **작업 단위 하나**를 맡는다.

## 먼저 읽을 것
- `plan.md`의 "3단계" 절
- 엔진: `src/engine/draw.js`(그리기 도구, 팔레트 `C`), `src/engine/harness.js`(데모 형식), `src/engine/presets.js`(플랫포머 뼈대)
- 예시 데모: `demos/coyote-time.js`(실제 동작), `demos/client-prediction.js`(시뮬레이션), `demos/haptics.js`, `demos/adaptive-trigger.js`(시각화)
- 예시 데이터: `data/terms.mjs`의 `GAME_FEEL` 항목 몇 개 (특히 `watch` 문장의 구체성)
- 원문: `data/source-terms.json` (용어 이름·정의·시킬 때·판단 기준). 계획 분류: `data/terms.mjs`의 `ROADMAP`
- 스프라이트: `assets/manifest.json` (hero, blob, gem, crate, tree, npc, tower). 데모에서는 `assets.<이름>`으로 쓴다. `D.sprite(ctx, img, cx, feetY, height, opts)`

## 데모 형식 (요약)
- `export default { id, keys, frames, variants, input(f), init(ctx), update(s, inp, ctx), draw(ctx, s, ctx), speed?(f), panelW?, caption? }`
- 패널 하나는 320×180. 보통 `variants`는 OFF/ON 두 개이고 **같은 `input`이 두 패널에 똑같이 들어간다**. 차이는 `params`에서만 나와야 한다.
- 개념(concept) 용어는 한 패널(`variants` 1개) 또는 비교 두 패널의 짧은 개념 그림이어도 된다. 라벨은 "개념".
- 시뮬레이션(sim)은 패널 안에 "(시뮬레이션)" 같은 표시를 넣는다.
- 글자는 한국어, 이모지 금지. 말풍선(`D.popup`)과 글자가 패널 밖으로 잘리지 않게 x를 패널 안쪽으로 둔다.
- 길이: `frames`는 보통 속도 기준 300 이하(녹화 약 150장), GIF 400KB 이하. 넘으면 짧게 줄이거나 장면을 단순하게.

## 앞 단위에서 배운 것
- 하네스는 `update`보다 `draw`를 먼저 한 번 부른다. `draw`가 쓰는 상태는 전부 `init`에서 채워 둔다(안 그러면 녹화가 죽는다).
- 화면 전체에 흩어진 움직이는 스프라이트가 많으면 GIF가 400KB를 쉽게 넘는다(디더링). 무리는 단색 도형으로 그리고, 움직이는 영역을 좁힌다.
- 배지(`variants[].label`)는 짧게("OFF", "ON", "개념"). 긴 설명은 `sub`에 둔다. 패널이 3개면 `panelW`를 줄이고, 시트는 `python3 tools/sheet.py <out> 0.45 3 <id>`처럼 열 수를 줄여 글자를 읽을 수 있게 본다.
- 하네스에 없는 입력(클릭 등)은 `keys`에 그 이름을 그대로 넣고 `input(f)`에서 같은 키로 주면 하단 입력 표시에 뜬다. 누른 순간은 `inp.<키>`와 이전 값을 비교해 데모에서 직접 판정한다.
- 패널 안 숫자 카드는 고정 문구 말고 실제로 계산·측정한 값을 보여 준다.
- `D.solids`는 높이 20px 이상 사각형을 가정한다(얇은 발판은 흙 무늬가 삐져나옴). 오른쪽 끝 글자를 x=314처럼 고정하면 `panelW`가 작을 때 잘린다. 패널 폭을 기준으로 계산한다.
- GIF 용량을 키우는 것: 화면 전체 스크롤, 움직이는 격자선, 큰 스프라이트의 긴 이동. 배경 그라데이션은 괜찮다.
- 3D 깊이 기반 용어를 2D로 옮길 때는 "바닥이 깊이 지도에 들어가는가(아크네)"와 "그 물체가 빛 쪽에서 봐도 얇은가"를 먼저 정한다.
- 바닥 그림자·하이라이트처럼 작은 차이는 반 크기 시트에서도 보일 만큼 진하고 크게 그린다. 메인 세션은 반 크기 시트로 검수한다.
- 개념(concept) 카드라도 GIF의 계산을 검증하는 테스트가 있으면 `tests`에 넣는다.
- 테스트를 먼저 쓰고 실패를 확인한 다음 구현한다. 처음부터 통과하는 테스트는 무엇을 검증하는지 다시 본다.
- 결과가 "가상의 플레이어/주민의 행동 규칙"에서 나오면(키 입력이 아니라 규칙이 길을 고름) real이 아니라 sim이다(위니, 길 찾기, 브레드크럼이 그렇게 낮춰졌다).
- 같은 slug를 쓰는 앞 단위의 데모 id가 이미 `demos/`에 있다. 새 데모를 만들기 전에 `ls demos/<slug>-*`로 확인하고, 있는 파일은 절대 덮어쓰지 않는다.
- `draw`에서 패널 일부만 칠하면 GIF가 크게 불어난다(1891KB → 배경을 패널 전체에 채우자 194KB). 매 프레임 배경을 패널 전체에 먼저 칠한다.

## 네가 만들 수 있는 파일 (이 밖은 절대 수정 금지)
- `demos/<slug>-*.js` (데모 id는 `<slug>-`로 시작, 예: `resp-debounce`)
- `src/core/<unit>.js`, `test/<unit>.test.js`
- `src/engine/<unit>-*.js` (공용 엔진에 필요한 도우미가 있으면 여기에 따로 만든다)
- `data/cats/<unit>.mjs`
- 프레임 시트 등 임시 파일은 `/private/tmp/claude-501/s/168960982420/scratchpad/<unit>/` 아래
- 공용 엔진, 다른 단위의 파일, `data/terms.mjs`, `plan.md`, 템플릿, `tools/`는 읽기만 한다. git 명령은 쓰지 않는다. `tools/build-guide.mjs`는 실행하지 않는다(가이드 HTML을 덮어씀).

## 진행 방법 (용어마다)
1. 분류를 정한다. `ROADMAP` 분류에서 **낮추는 쪽**(real → sim → concept)으로만 바꿀 수 있고, 바꾸면 이유를 보고한다.
2. 데모 핵심 동작이 계산(로직)이면 TDD로: `test/<unit>.test.js`에 실패하는 테스트 하나(`shouldXxxWhenYyy` 같은 이름) → `src/core/<unit>.js`에 통과할 만큼만 구현 → 다음 테스트. 테스트는 자기 파일만 돌린다: `node --test test/<unit>.test.js`. 순수 연출·개념 그림은 테스트 없이 가도 된다.
3. 데모를 만들고 `node tools/simulate.mjs <id>`로 말풍선 타이밍과 결과를 확인한다(데모 `update`에서 `D.popup`을 쓰면 프레임별로 찍힌다).
4. 녹화: `node tools/capture.mjs <id> [<id> ...]` — **반드시 id를 적는다**(생략하면 전체를 다시 녹화한다).
5. 확인: `python3 tools/sheet.py /private/tmp/claude-501/s/168960982420/scratchpad/<unit>/<id>.png 0.5 4 <id>`로 프레임 시트를 만들고 Read로 직접 본다. OFF/ON 차이가 정말 보이는지, 글자가 잘리거나 겹치지 않는지 확인하고, 아니면 고쳐서 다시 녹화한다.
6. `data/cats/<unit>.mjs`에 항목을 쓴다:
   ```js
   export default [
     { cat: '<원문 카테고리 이름>', term: '<원문 용어 이름 그대로>', kind: 'real'|'sim'|'concept', demo: '<id>', watch: '<GIF에서 볼 것: 무엇이 어떻게 다른지, 숫자와 함께 2~3문장>', tests: ['shouldXxx'] },
   ];
   ```
   정의·시킬 때·판단 기준은 쓰지 않는다(빌드가 원문에서 가져온다). `watch`에는 가상의 플레이어나 시뮬레이션이면 그렇다고 적는다.
7. 마지막에 `node tools/check-unit.mjs <unit>`이 `OK`를 내야 한다.

## 품질 기준
- 보는 사람이 GIF만 보고 "OFF는 이렇고 ON은 이렇구나"를 1~2초 안에 알아야 한다. 숫자 표시(지연 ms, 프레임 수, 횟수)와 화살표·강조색(`D.C.off` 빨강, `D.C.on` 초록)을 쓴다.
- 3D 렌더링 용어는 같은 원리를 2D로 옮긴다(예: 섀도 맵 → 광원에서 본 깊이 줄, 레이 → 2D 광선). 억지로 실제 동작이라고 하지 않는다.
- 결정론: `Math.random` 대신 `D.rng(seed)`.

## 마지막 보고 (이 형식으로, 짧게)
- 용어별: 용어 / 최종 분류(바꿨으면 이유) / 데모 id / 테스트 이름 / GIF KB / 프레임 시트에서 본 것 한 줄
- 실행한 테스트 명령과 결과, `check-unit` 결과
- 해결 못한 문제나 의심스러운 점
