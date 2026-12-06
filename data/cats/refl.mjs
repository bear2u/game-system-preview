// 3단계 작업 단위: 반사 (6개). 2D 옆모습 호숫가 장면에서 수면(y=64) 아래에 위 장면이 뒤집혀 비친다.
const cat = '반사';

export default [
  { cat, term: '스크린 스페이스 반사(SSR)', kind: 'sim', demo: 'refl-ssr',
    watch: '왼쪽 정답은 장면을 뒤집어 다시 그리고, 오른쪽 SSR은 화면에 보이는 픽셀(수면 위 64줄)만 뒤집어 쓰는 2D 시뮬레이션이다. 반사 116줄 중 아래 52줄(45%)은 화면 위 바깥을 읽어야 해서 빨간 점선 아래가 비고, 화면 위로 솟은 탑의 반사는 62%에서 끊긴다. 보석이 화면 위로 떠오르면 SSR 쪽 반사는 0%로 사라지고, 주인공이 점프해 머리가 화면 밖으로 나가면 반사도 머리부터 잘린다(정점에서 31%만 남음).',
    tests: ['shouldMissWhenMirroredSampleIsAboveScreenTop', 'shouldCountRowsBelowDoubleWaterLineAsFailedPixels', 'shouldCutReflectionOfObjectByHeightAboveScreenTop'] },
  { cat, term: '레이 트레이싱 반사', kind: 'concept', demo: 'refl-raytrace',
    watch: '점선 상자가 카메라 화면이고 그 위 어두운 띠는 화면 밖이다. 물에서 오른쪽 위로 쏜 반사 광선이 SSR에서는 화면 위 끝에서 빨간 X로 멈춰 물 칸의 59%가 검정(정보 없음)이 된다. RT는 세계 전체를 추적해 실패 0%, 화면 밖의 탑 꼭대기와 떠다니는 보석을 맞힌 칸이 5~11%이고, 물에 그 색(빨강·파랑)이 찍힌다.',
    tests: ['shouldHitOffscreenPartOfObjectWhenTracingRaysInWorld', 'shouldFailWhenScreenSpaceRayLeavesScreenBeforeHit'] },
  { cat, term: '평면 반사', kind: 'real', demo: 'refl-planar',
    watch: '같은 키 입력(→, 점프, ←, 점프)으로 주인공이 물웅덩이 위를 걷는다. OFF는 장면을 프레임마다 1번 그려 물에 아무것도 비치지 않는다. ON은 장면을 수면 기준으로 뒤집어 1번 더 그려(2회) 나무, 탑, 주인공, 보석이 거꾸로 정확히 비치고, 점프해 화면 위로 나간 머리와 화면 밖 보석까지 반사에 남는다.',
    tests: [] },
  { cat, term: '반사 프로브/박스 투영', kind: 'concept', demo: 'refl-probe',
    watch: '방 가운데 프로브(둘레 색 = 그 자리에서 찍은 벽)가 있고, 주인공이 걸어가며 반짝이는 바닥을 본다. OFF는 반사 방향만으로 프로브를 찾아 빨간 선이 엉뚱한 벽 점을 가리키고, 바닥에 비친 노란 채광창이 흰 점선 "정답 자리"에서 어긋난다(표본 점 기준 19~133px). ON은 반사 광선이 방 상자 벽에 닿는 점을 먼저 구해 그 점으로 프로브를 찾으므로 어긋남이 0px이다.',
    tests: ['shouldReturnWallPointWhereRayLeavesRoomBox', 'shouldMatchTrueWallPointOnlyWhenProbeIsBoxProjected'] },
  { cat, term: '광택 반사', kind: 'sim', demo: 'refl-glossy',
    watch: '같은 장면의 반사를 거칠기 0·0.3·0.7로 실제로 흐린 2D 시뮬레이션이다. 수면에서 멀수록 더 흐려서, 흐림 반경이 거칠기 0.3은 수면 근처 0.4px에서 아래 끝 5.2px, 0.7은 0.8px에서 10px까지 커진다. 그래서 탑과 주인공의 발밑 반사는 또렷하게 붙어 있고, 탑 꼭대기 쪽 반사는 번져 형태만 남는다. 거칠기 0은 끝까지 거울상이다.',
    tests: ['shouldBlurReflectionMoreWhenRougherAndFartherFromSurface'] },
  { cat, term: '하이브리드 반사(스크린 스페이스 + 레이 트레이싱 + 프로브 폴백)', kind: 'concept', demo: 'refl-hybrid',
    watch: '왼쪽 SSR만은 점선 아래(반사의 45%)가 빈 물로 남는다. 오른쪽 혼합은 반사 칸마다 화면에 있으면 SSR(55%), 화면 밖인데 반사 광선 92px 안에 물체가 있으면 레이 트레이싱(파랑, 3~7%), 나머지는 미리 찍어 흐린 프로브(주황, 38~42%)로 채운다. 프로브에는 움직이는 것이 없어서, 떠오른 보석과 점프한 주인공 머리가 92px보다 멀어지면 주황 영역에서 사라지고 탑 꼭대기는 흐리게만 남는다. 레이 트레이싱 층은 진짜 광선 추적이 아니라, 뒤집어 다시 그린 장면에서 잘라 쓰는 근사다(물체 판정은 바운딩 상자).',
    tests: ['shouldPickSsrThenRayTraceThenProbeForReflectionPixel', 'shouldReportShareOfPixelsServedByEachSource'] },
];
