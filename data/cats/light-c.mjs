// 3단계 작업 단위: 빛 (light-c, 8개). 3D 조명 원리를 2D 평면으로 옮긴 데모.
const cat = '빛';

export default [
  { cat, term: '라이트 프로브/반사 프로브', kind: 'concept', demo: 'light-probe',
    watch: '주인공이 햇빛 초원 → 동굴 → 용암 방을 지나가는 개념 그림이다. OFF는 어디서나 같은 주변광 85 하나라 동굴 속에서도 밝고, 옆에 뜬 금속 구슬도 늘 같은 하늘을 비춘다. ON은 양옆 프로브 두 개를 거리로 섞어(예: "P1 30% + P2 70%", "P2 45% + P3 55%") 동굴에서는 푸르게 어두워지고 용암 방에서는 주홍빛이 되며, 구슬에 비친 위/아래 색도 함께 바뀐다. 프로브 값은 예시다.',
    tests: ['shouldBlendTwoNearestProbesWithWeightsSummingToOne'] },
  { cat, term: '이미지 기반 조명(IBL)', kind: 'concept', demo: 'light-ibl',
    watch: '배경의 부채꼴 16조각이 공 둘레 방향마다의 "주변 사진"이고, 노을 → 숲 → 밤 도시로 바뀐다(2D 개념 그림). OFF 고정 조명은 사진이 바뀌어도 무광 공 윗면 56 · 아랫면 20, 금속 공도 같은 회색 그대로다. ON은 사진을 방향별로 평균해 무광 공을 칠해 노을에서 윗면 45 · 아랫면 19, 밤 도시에서는 윗면 10 · 아랫면 37로 뒤집히고, 금속 공에는 그 방향의 색이 그대로 비친다.',
    tests: ['shouldTintDiffuseIblTowardEnvironmentTheNormalFaces'] },
  { cat, term: '면광원', kind: 'sim', demo: 'light-area',
    watch: '천장 광원 아래에서 나무판이 바닥 가까이(높이 30px)에서 광원 쪽(84px)으로 올라갔다 내려오는 2D 단면 시뮬레이션이다. 바닥 칸마다 광원이 몇 %나 보이는지 계산해 칠한다. OFF 점광원은 그림자 경계가 칼같이 끊겨 반그림자 폭이 늘 0px이고, ON 폭 60px 면광원은 21px에서 157px까지 넓어진다(광원 폭 × 판~바닥 ÷ 광원~판).',
    tests: ['shouldReturnFractionOfAreaLightVisibleFromFloorPoint', 'shouldMeasurePenumbraWidthMatchingSimilarTriangles', 'shouldMeasureOneEdgePenumbraEvenWhenOtherEdgeLeavesTheRange'] },
  { cat, term: '광도 기반 광원/IES 프로파일', kind: 'concept', demo: 'light-ies',
    watch: '천장 등 세 개가 벽을 비추고, 등 아래 노란 곡선이 각도별 광도(배광표)다. OFF는 셋 다 같은 30° 원뿔이라 벽에 같은 삼각형이 찍히고 경계가 칼같이 끊긴다. ON은 좁은 스포트·넓은 투광·배트윙(가운데가 어둡고 양옆이 밝은 날개) 배광표를 써서 무늬가 등마다 다르고, 1.8m 아래를 지나는 측정 점의 조도가 OFF는 원뿔 안 30~39 lx · 밖 0 lx인데 ON은 2~84 lx로 등마다 달라진다. 배광표 값은 예시다.',
    tests: ['shouldInterpolateCandelaBetweenProfileAngles', 'shouldComputeWallIlluminanceFromProfileAngleAndInverseSquare'] },
  { cat, term: '라이트 클러스터링/타일 기반 조명', kind: 'sim', demo: 'light-clustered',
    watch: '빛 18개(반경 있음)가 있는 80×40 화면 시뮬레이션이다. 두 패널의 조명 그림은 똑같고 계산 횟수만 다르다. OFF는 픽셀마다 18개를 전부 계산해 합계 57,600번(픽셀당 18.0번)이고, ON은 화면을 32개 타일로 나눠 타일마다 닿는 빛 개수(숫자)를 세고 그 빛만 계산해 합계 9,700~9,900번(픽셀당 3.0~3.1번)이다. 흰 탐침 픽셀은 OFF 18개, ON 6~7개 빛에만 선이 이어진다.',
    tests: ['shouldListOnlyLightsWhoseRadiusTouchesTile', 'shouldMatchBruteForceBrightnessWithFewerEvaluationsWhenUsingTiles'] },
  { cat, term: '발광 표면', kind: 'real', demo: 'light-emissive',
    watch: '→ 키로 주인공이 밤 골목을 걷고, 0.67초에 분홍 네온 간판이 켜진다. OFF는 간판과 용암이 밝게 칠해질 뿐 벽과 주인공은 그대로 어두워 "받는 빛"이 늘 16이다. ON은 발광 칸마다 빛을 주변 칸에 실제로 더해(벽에 막히면 안 닿음) 간판 밑에서 받는 빛 32, 매달린 기둥 그늘에서 22, 용암 옆에서 34가 되고 주인공도 그 색으로 물든다.',
    tests: ['shouldLightNearbyCellsWithEmitterColorAndFadeWithDistance', 'shouldNotLightCellBehindWallFromEmitter'] },
  { cat, term: '코스틱스', kind: 'sim', demo: 'light-caustics',
    watch: '수영장 2D 단면 시뮬레이션이다. 해에서 곧게 내려온 광선 1600개가 물결 수면에서 굴절(공기 1 → 물 1.33)해 바닥 80칸에 몇 개씩 떨어지는지 센다(노란 선은 그중 16개). OFF는 굴절이 없어 바닥이 고르게 밝고 최대 밝기 = 평균의 1.0배다. ON은 볼록한 물결이 렌즈처럼 빛을 모아 바닥에 밝은 줄이 생기고 최대 밝기가 평균의 3.6~6.2배로 출렁인다.',
    tests: ['shouldBendRayTowardNormalWhenEnteringWater', 'shouldConcentrateRefractedRaysWhenWaterSurfaceIsCurved'] },
  { cat, term: '물리 기반 태양과 하늘 강도', kind: 'concept', demo: 'light-sun-sky',
    watch: '노출계 상자(주황 점선)가 바깥 땅에서 집 안으로 들어갔다 나오는 개념 그림이다. OFF 임의 값(해 3, 실내 등 2)은 바깥:실내가 1.5:1이라 어디를 재도 안팎이 비슷하게 보인다. ON은 대략의 자연 값(바깥 약 100,000 lx, 실내 약 300 lx, 333:1)이라 바깥에 맞춘 EV 15.3에서는 실내가 새까맣고, 실내에 맞춘 EV 6.9에서는 바깥이 하얗게 날아간다. lx 값은 자릿수 예시다.',
    tests: ['shouldMapMeteredIlluminanceToMiddleGrey', 'shouldKeepSunToLampRatioWhenExposureChanges'] },
];
