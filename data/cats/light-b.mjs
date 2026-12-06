// 3단계 작업 단위: 빛 (light-b, 8개). 3D 렌더링 기법을 2D 방 단면으로 옮겨 실제로 계산한 데모.
const cat = '빛';

export default [
  { cat, term: 'DDGI(동적 확산 GI 프로브)', kind: 'concept', demo: 'light-ddgi',
    watch: '2D 방 단면(80×45칸)에 프로브 50개를 두고 전등을 왼쪽 방 → 오른쪽 방 → 왼쪽 방으로 옮긴다(화면은 간접광만 ×3, 프로브 원 색 = 잰 빛). OFF(처음 자리에서 구운 프로브)는 전등이 오른쪽으로 가도 간접광이 왼쪽 방 17.0 · 오른쪽 방 1.0에 그대로 남는다. ON(DDGI)은 프로브가 2프레임마다 광선 16개씩 새로 재서 이전 값과 섞어, 0.5초 뒤 2.3/15.8, 1초 뒤 1.0/17.1로 늦게 따라간다. 칸막이 너머 프로브는 보간에서 뺀다.',
    tests: ['shouldFollowMovingLampWhenProbesKeepUpdatingButNotWhenBaked', 'shouldIgnoreProbeBehindWallWhenInterpolatingProbes'] },
  { cat, term: '서펠', kind: 'concept', demo: 'light-surfel',
    watch: '카메라의 시야(점선 부채꼴, 광선 28개)가 방을 왼쪽에서 오른쪽으로 훑고 돌아온다. OFF는 보이는 표면 점마다 매 프레임 광선 8개로 간접광을 새로 계산하고 버려 프레임당 광선 224개, 끝까지 33,600개다. ON은 표면에 서펠(반경 3칸 조각) 42개를 심어 보이는 것(흰 테두리)만 프레임마다 광선 2개를 보태 프레임당 22~34개, 끝까지 4,134개이고, 돌아오는 길에는 새 서펠이 0개이며 서펠당 샘플이 평균 99개까지 쌓인다.',
    tests: ['shouldSpawnSurfelOnlyWhereNoSurfelCoversTheHit', 'shouldConvergeSurfelTowardReferenceAsSamplesAccumulate'] },
  { cat, term: '복셀 GI', kind: 'sim', demo: 'light-voxel-gi',
    watch: '2D 방(80×45칸)을 복셀로 묶어 벽 비율과 빛 평균을 저장하고, 칸마다 광선 32개로 복셀을 따라가 간접광을 모으는 시뮬레이션이다(주황 선이 왼쪽부터 채움, 간접광만 ×3). 작은 칸(4px, 복셀 3,600개)은 계산 격자와 같아 광선이 복셀 25.1개를 지나고 칸막이 뒤 간접광이 3.8로 정답과 같다. 큰 칸(16px, 240개)은 걸음이 8.9개로 줄지만, 2칸 두께 칸막이가 복셀의 절반만 채워 빛을 반만 막고 전등 쪽 면과 반대쪽 면의 빛이 한 복셀에 섞여, 칸막이 뒤가 30.7(8배)로 밝아지고 탐침 광선 16개 중 7개가 벽 너머 빛을 가져온다.',
    tests: ['shouldStoreAverageOpacityAndLightPerVoxel', 'shouldLeakLightThroughThinWallWithCoarseVoxels'] },
  { cat, term: '스크린 스페이스 GI(SSGI)', kind: 'concept', demo: 'light-ssgi',
    watch: '왼쪽 벽에 전등 빛을 받는 빨간 커튼이 있고, 카메라 화면(흰 사각형, 44칸 폭)이 오른쪽으로 갔다 돌아온다(화면은 간접광만 ×3). 월드는 장면 전체에서 광선을 쏴 P에 비친 커튼 빛이 늘 53.6이다. SSGI는 화면 안 정보만 써서 커튼이 화면에 있을 때는 53.6으로 같지만, 화면이 5칸 옮겨 커튼이 밖으로 나가는 순간 0.0이 되고 화면 안 바닥과 벽의 붉은 기가 사라진다.',
    tests: ['shouldLoseRedBounceWhenRedWallLeavesScreenWithSsgi'] },
  { cat, term: 'ReSTIR(DI/GI)', kind: 'concept', demo: 'light-restir',
    watch: '등 40개(대부분 어둡고 몇 개만 밝음)와 선반 2개 아래 바닥 픽셀 64개가 프레임마다 그림자 광선 1개만 쏜다. OFF(등 하나를 무작위로)는 바닥 띠가 얼룩덜룩하고 정답과 차이가 평균 약 200%다. ON(ReSTIR: 후보 16개 중 밝게 비출 등을 골라 저장소에 남기고, 이전 프레임과 이웃 3픽셀의 선택을 물려받으며, 가려진 선택은 버림)은 같은 광선 수로 차이가 약 26%이고 고른 등까지 선(노랑=보임, 빨강=가림)이 밝은 등에 몰린다. 단순화한 재사용이라 평균이 정답보다 약 4% 어둡다.',
    tests: ['shouldPickCandidateProportionalToWeightInReservoir', 'shouldMatchAllLightSumOnAverageAndCutNoiseWithRisAtOneShadowRay', 'shouldLowerFloorErrorWithSpatialAndTemporalReuseAtOneShadowRayPerPixel'] },
  { cat, term: '중요도 샘플링', kind: 'sim', demo: 'light-importance',
    watch: '천장의 작은 전등 아래 바닥 점 P의 밝기를 광선 16개로 추정하는 2D 시뮬레이션이다. OFF(반원 방향을 고르게)는 전등에 닿는 광선이 0~3개라 추정값이 0, 0.97, 1.93…으로 튀고 분산이 0.77이며 바닥 띠도 얼룩진다. ON(광선 90%를 전등 쪽 각도에 몰고 그 확률로 나눠 보정)은 12~16개가 닿아 분산이 0.0056(약 140분의 1)이고, 평균은 둘 다 정답 0.917 근처(0.891, 0.916)로 같다.',
    tests: ['shouldKeepSameAverageAsReferenceWithUniformAndImportanceSampling', 'shouldLowerVarianceWhenImportanceSamplingTowardLampAtSameRayCount'] },
  { cat, term: '다음 이벤트 추정', kind: 'sim', demo: 'light-nee',
    watch: '바닥 점 P에서 벽에 최대 2번 튕기는 경로 4개씩을 쏘는 2D 시뮬레이션이다(벽 반사율 0.7). OFF는 경로가 작은 전등에 우연히 닿아야 빛을 얻어 15%만 빛을 찾고(노란 마디) 분산이 2.13이다. ON은 머무는 점마다 전등 쪽 그림자 광선(노란 점선, 칸막이에 가리면 빨강)을 쏴 모든 경로가 빛을 찾고 분산이 0.020이며, 평균은 1.18과 1.21로 같다. 대신 경로당 광선이 2.8개에서 4.7개로 는다.',
    tests: ['shouldGiveZeroDirectLightBehindPartitionWithShadowRay', 'shouldMatchAverageButLowerVarianceWithNextEventEstimation'] },
  { cat, term: '러시안 룰렛', kind: 'sim', demo: 'light-roulette',
    watch: '칸막이 뒤 바닥 점 P(전등이 직접 안 보임)의 밝기를 경로로 추정하는 2D 시뮬레이션이다(세 패널 모두 다음 이벤트 추정, 경로 끝내는 방법만 다름). 11번 튕길 때까지 고정은 평균 10.3번 튕겨 광선 21.5개, 밝기 0.198이다. 2번에서 그냥 끊으면 광선 5.0개지만 밝기가 0.063(기준의 32%)으로 어두워진다. 러시안 룰렛(2번 뒤 매번 80% 확률로 계속, 살면 1/0.8배)은 평균 5.7번·광선 11.4개로 밝기 0.199(101%)를 지키는 대신 분산이 0.060에서 0.128로 는다.',
    tests: ['shouldKeepBrightnessButShortenPathsWithRussianRoulette', 'shouldDarkenWhenCuttingPathsWithoutRouletteCompensation'] },
];
