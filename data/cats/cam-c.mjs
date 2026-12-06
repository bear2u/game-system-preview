// 3단계 작업 단위: 카메라 (cam-c, 9개). 시간 누적·디노이징·앨리어싱·텍스처 필터링·디더링.
// 모든 그림은 작은 버퍼(64x36 등)에서 실제로 계산하고 4배(3배)로 확대해 그린다.
const cat = '카메라';

export default [
  { cat, term: '고스팅', kind: 'sim', demo: 'cam-ghosting',
    watch: '주인공이 오른쪽으로 갔다가 돌아오는 동안 매 프레임 히스토리 90%와 지금 프레임 10%를 섞는 2D 시뮬레이션이다. OFF는 같은 칸의 히스토리를 그대로 섞어 주인공이 반투명하게 번지고 뒤로 최대 9칸까지 흐린 잔상(빨간 점선 상자, 정답과 다른 칸 160~190개)이 끌려온다. ON은 모션 벡터로 이전 위치를 찾고 물체 id가 다른 히스토리는 버려 잔상 칸이 0이다.',
    tests: ['shouldLeaveGhostBehindMovingObjectWhenBlendingWithoutMotionVectors', 'shouldRemoveGhostWhenReprojectingAndRejectingMismatchedIds'] },
  { cat, term: '디스오클루전', kind: 'sim', demo: 'cam-disocclusion',
    watch: '칸마다 표본 1개(밝기 ±50% 노이즈)를 최대 48프레임 누적하는 2D 시뮬레이션이고, 세 패널 모두 모션 벡터로 재투영한다. 주인공이 비켜서 드러난 벽 칸은 지난 프레임에 주인공이 있던 자리라 쓸 만한 히스토리가 없다. OFF는 그걸 감지하지 않아 주인공 색이 뒤로 길게 번지고(드러난 벽 오차 평균 29%), 리셋은 id가 달라진 칸(노란 테두리, 프레임마다 16칸)을 감지해 히스토리를 버려 색은 맞지만 표본이 적은 띠가 지글거린다(오차 6%, 깜빡인 칸 평균 95개). ON은 감지한 칸을 같은 벽 이웃의 히스토리로 채워 띠가 차분하다(오차 3%, 깜빡임 20개). 대신 그 자리의 벽돌 줄눈이 잠시 흐려진다. 노이즈는 독립 난수가 아니라 칸마다 위상이 다른 황금비 수열이라, 독립 난수였다면 누적한 칸도 더 지글거린다.',
    tests: ['shouldMarkOnlyRevealedColumnBehindMovingObjectWhenRejecting', 'shouldReduceNoiseInFreshPixelsWhenFilledFromSameIdNeighbors'] },
  { cat, term: '모션 벡터', kind: 'sim', demo: 'cam-motion-vectors',
    watch: '줄무늬 셔츠를 입은 주인공이 프레임마다 1칸씩 움직이고, 두 패널 모두 히스토리 90%+지금 10%로 섞으며 id가 다른 히스토리는 버리는 2D 시뮬레이션이다. 차이는 아래 "모션 벡터 지도"뿐이다. OFF는 지도가 비어(0, 0) 같은 칸에서 히스토리를 가져와 셔츠 줄무늬가 주황색으로 뭉개진다(주인공 오차 15%, 최대 21%). ON은 주인공 칸에 +1칸/프레임(오른쪽 빨강, 왼쪽 파랑)이 기록돼 지난 위치에서 가져오므로 줄무늬가 그대로다(오차 0%).',
    tests: ['shouldKeepMovingTextureSharpOnlyWhenReprojectedWithMotionVectors'] },
  { cat, term: '디노이징(SVGF/a-trous)', kind: 'sim', demo: 'cam-denoise',
    watch: '칸마다 표본 1개라 조명이 ±80% 지글거리는 장면(전체 오차 12%)을 5x5 탭의 간격을 1→2→4→8칸으로 벌리며 4번 흐린다(흰 점이 탭 위치). 일반 흐림은 색을 그대로 흐려 주인공과 벽돌 줄눈이 사라진다(전체 5%, 경계 9%). à-trous는 조명만 떼어 흐리고 주인공 id와 다른 탭(빨간 X)은 쓰지 않은 뒤 무늬를 다시 곱해, 4패스 뒤 전체 2%, 경계 2%로 테두리와 줄눈이 남는다. SVGF의 분산 추정과 시간 누적은 빼고 공간 필터만 보인 2D 시뮬레이션이다.',
    tests: ['shouldReduceNoiseMoreWithEachATrousPass', 'shouldKeepEdgeSharpWhenEdgeStoppingByIdButBlurItWithPlainKernel'] },
  { cat, term: '스펙큘러 앨리어싱', kind: 'sim', demo: 'cam-specular-aliasing',
    watch: '반짝이는 금속 바닥의 굴곡이 먼 쪽에서는 0.7칸마다 바뀌어 한 칸보다 촘촘하다. 카메라가 프레임마다 0.13칸씩 옆으로 움직일 때, OFF는 칸 가운데 법선 하나로 좁은 하이라이트(n=300)를 계산해 먼 쪽 칸이 켜졌다 꺼졌다 하고(밝기 변화 평균 26/255, 먼 쪽 512칸 중 프레임마다 50~80칸이 번쩍, 노란 칸 그래프가 톱니), ON은 칸 안 법선 분산만큼 하이라이트를 넓혀(Toksvig) 부드러운 광택 띠로 남는다(4.6/255, 번쩍인 칸 0~2). 법선 변화를 1D로 둔 2D 시뮬레이션이다.',
    tests: ['shouldFlickerLessWhenSpecularWidenedByNormalVariance', 'shouldStayCloserToSupersampledSpecularWhenWidened'] },
  { cat, term: '밉 매핑', kind: 'real', demo: 'cam-mipmap',
    watch: '원근 바닥의 체크무늬(8텍셀 텍스처)를 앞으로 걸어가며 본다. OFF는 늘 원본에서 칸 가운데 한 점을 읽어, 한 칸이 텍셀 수십 개를 덮는 먼 쪽(점선 상자)이 엉뚱한 줄무늬로 지글거린다(밝기 변화 12.8/255, 칸 안 평균과 차이 50%). ON은 칸이 덮는 텍셀 수의 log2로 레벨(오른쪽 L0~L3)을 골라 2x2 평균으로 줄인 그림을 읽어 먼 쪽이 매끈한 회색이 되고 깜빡임 0, 차이 5%다. 비스듬한 중간 거리도 회색으로 뭉개지는 것은 등방 밉의 한계다(이방성 필터링 참고).',
    tests: ['shouldAverageTwoByTwoTexelsForEachMipLevel', 'shouldPickMipLevelAsLog2OfTexelFootprint', 'shouldShimmerLessOnDistantFloorWhenMipmapped'] },
  { cat, term: '이방성 필터링', kind: 'concept', demo: 'cam-anisotropic',
    watch: '소실점으로 뻗은 줄무늬 바닥에서 노란 칸 하나가 텍셀 공간에서 덮는 띠(오른쪽 흰 사각형)를 보여 주는 개념 그림이다(바닥 그림 자체는 실제로 계산했다). 먼 쪽 칸은 가로 1.5 × 세로 11텍셀처럼 길쭉해서, OFF(등방 밉)는 긴 쪽으로 레벨 3.4를 골라 빨간 큰 원 하나로 읽어 줄무늬가 회색이 된다(먼 쪽 대비 0%). ON(이방성)은 짧은 쪽 기준 레벨 0.4에서 긴 쪽을 따라 초록 원 8번을 읽어 평균해 줄무늬가 남는다(대비 47%).',
    tests: ['shouldKeepDistantStripesSharperWhenAnisotropic'] },
  { cat, term: '시간적 안정성/깜빡임', kind: 'sim', demo: 'cam-temporal-stability',
    watch: '장면도 카메라도 멈춰 있는 2D 시뮬레이션이다. 막대 조명이 공중 상자 아래로 부드러운 그림자를 만드는데, 칸마다 조명 위 점 4개만 보고 그 점이 프레임마다 바뀐다. OFF는 반그림자 279칸 중 180칸 안팎이 매 프레임 번쩍이고(밝기 변화 22/255, 노란 칸 그래프가 톱니), ON은 같은 표본을 히스토리에 1/16씩 누적해 밝기 변화 1/255, 번쩍인 칸 0으로 그래프가 평평하다. 조명 위 점은 칸마다 위상이 다른 황금비 수열로 고르므로 누적이 빨리 맞아떨어진다(독립 난수면 ON도 조금 더 흔들린다).',
    tests: ['shouldSeeWholeLightOutsideShadowAndNoneUnderBoxCenter', 'shouldReduceFrameToFrameChangeWhenShadowSamplesAccumulated'] },
  { cat, term: '블루 노이즈/디더링', kind: 'real', demo: 'cam-blue-noise',
    watch: '같은 하늘 그라데이션을 같은 4색(2비트)으로 줄인다. OFF는 반올림만 해서 굵은 띠 4개가 생기고, 백색 잡음 디더는 점이 뭉치고 비어 얼룩지며, 블루 노이즈 디더(void-and-cluster를 단순화해 만든 16x16 순위표)는 점이 고르게 퍼진다. 오른쪽 막대는 줄마다 5x5로 흐려 본 값(멀리서 본 모습)과 원래 값의 차이로, 평균 OFF 4.7% · 백색 2.4% · 블루 1.3%다.',
    tests: ['shouldRankEveryCellExactlyOnceInBlueNoiseMatrix', 'shouldKeepAverageBrightnessWhenDitheringToFourLevels', 'shouldHaveLowerBlockMeanVarianceWithBlueNoiseThanWhiteNoise'] },
];
