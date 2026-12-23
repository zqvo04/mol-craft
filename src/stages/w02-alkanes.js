// 문장은 모두 자체 집필이며 교재 원문·도판·문제를 옮기지 않는다.
export default {
  id: 'w2', title: '알케인과 배좌',
  stages: [
    {
      id: '2-1', title: '사슬과 가지', goal: '탄소 네 개로 만들 수 있는 두 골격을 찾는다',
      steps: [
        { kind: 'read', title: '탄소 뼈대의 두 갈래', body: '단일결합으로만 이루어진 탄화수소를 알케인이라고 합니다. 탄소가 네 개가 되면 한 줄로 이을 수도, 가운데에서 가지를 낼 수도 있습니다. 고리가 없는 알케인의 분자식은 언제나 CₙH₂ₙ₊₂입니다.', grade: 'rule' },
        { kind: 'do', type: 'collect', text: '에테인에 탄소를 붙여 C₄H₁₀ 두 가지를 모두 만드세요.', start: { smiles: 'CC' }, tools: ['C', 'erase'], goal: { check: 'collect', items: [{ smiles: 'CCCC', name: '뷰테인' }, { smiles: 'CC(C)C', name: '아이소뷰테인' }] }, readout: 'formula', hint: '탄소 두 개를 양 끝에 나눠 붙여 보고, 같은 탄소에 모아 붙여 보세요.', feedback: '분자식은 같지만 탄소 골격이 다른 두 물질입니다. 뷰테인은 약 −0.5 °C, 아이소뷰테인은 약 −12 °C에서 끓습니다.', grade: 'fact', source: ['butaneBp', 'isobutaneBp'] },
        { kind: 'quiz', q: '탄소가 8개이고 고리가 없는 알케인의 수소는 몇 개일까요?', options: [
          { t: '18개', ok: true, why: '2 × 8 + 2 = 18입니다. 가지가 있어도 수는 같습니다.' },
          { t: '16개', why: '사슬 양 끝에 하나씩 더 붙는 수소 두 개를 빠뜨렸습니다.' },
          { t: '가지의 수에 따라 다르다', why: '방금 만든 두 분자의 수소 수를 비교해 보세요. 가지가 있어도 같았습니다.' },
        ] },
      ],
    },
    {
      id: '2-2', title: '다섯 탄소의 세 얼굴', goal: '가지가 끓는점을 바꾸는 까닭을 이해한다',
      steps: [
        { kind: 'read', title: '맞닿는 넓이', body: '알케인 분자는 분산력이라는 약한 힘으로 서로 붙습니다. 이 힘은 분자끼리 맞닿는 넓이가 넓을수록 커집니다. 그래서 같은 수의 탄소라도 뼈대의 모양에 따라 끓는점이 달라집니다.', grade: 'model' },
        { kind: 'do', type: 'collect', text: '프로페인에 탄소를 붙여 C₅H₁₂ 세 가지를 모두 만드세요.', start: { smiles: 'CCC' }, tools: ['C', 'erase'], goal: { check: 'collect', items: [{ smiles: 'CCCCC', name: '펜테인' }, { smiles: 'CCC(C)C', name: '아이소펜테인' }, { smiles: 'CC(C)(C)C', name: '네오펜테인' }] }, readout: 'formula', hint: '가운데 탄소에 새 탄소를 0개, 1개, 2개 붙이는 경우로 나눠 보세요.', feedback: '끓는점은 펜테인 약 36 °C, 아이소펜테인 약 28 °C, 네오펜테인 약 9.5 °C입니다. 가지가 늘수록 끓는점이 낮아집니다. 분자가 공처럼 둥글어져 맞닿는 넓이가 줄고 분산력이 약해진다고 보면 이 순서를 설명할 수 있습니다.', grade: 'fact', source: ['alkanes'] },
        { kind: 'quiz', q: '탄소가 한 줄로 이어진 헥세인과 가지가 둘인 2,2-다이메틸뷰테인은 모두 C₆H₁₄입니다. 끓는점이 더 높은 쪽은?', options: [
          { t: '헥세인', ok: true, why: '긴 사슬끼리는 나란히 넓게 맞닿을 수 있어 분산력이 더 큽니다.' },
          { t: '2,2-다이메틸뷰테인', why: '가지가 많으면 둥글어져 맞닿는 넓이가 줄어듭니다.' },
          { t: '분자량이 같으니 똑같다', why: '방금 만든 세 분자도 분자량은 같았습니다. 모양이 무엇을 바꾸는지 떠올려 보세요.' },
        ] },
      ],
    },
    {
      id: '2-3', title: '엇갈림과 가려짐', goal: '단일결합을 돌려 에너지 언덕과 골짜기를 찾는다',
      steps: [
        { kind: 'read', title: '돌아가는 단일결합', body: 'C–C 단일결합은 축을 따라 돌아갑니다. 앞뒤 수소가 겹쳐 보이면 가려진형, 서로 사이에 놓이면 엇갈린형입니다. 이면각은 앞쪽 C–H와 뒤쪽 C–H가 벌어진 각도이며, 0°면 완전히 겹칩니다.', grade: 'rule' },
        { kind: 'do', type: 'torsion', text: '에테인을 돌려 앞뒤 수소가 완전히 겹치는 가려진형에 멈추세요.', start: { preset: 'ethane' }, torsion: { atoms: [2, 0, 1, 5], curve: 'ethane' }, goal: { check: 'dihedral', atoms: [2, 0, 1, 5], target: 0, tol: 7, period: 120 }, hint: '이면각을 0°나 ±120° 근처로 옮기세요. C–C 축을 따라 바라보면 겹침이 잘 보입니다.', feedback: '여기가 에너지 언덕의 꼭대기입니다. 가려진형은 엇갈린형보다 약 2.9 kcal/mol 높으며, 이 차이를 비틀림 스트레인이라고 합니다.', grade: 'fact', source: ['ethane'] },
        { kind: 'do', type: 'torsion', text: '이제 골짜기로 내려가세요. 앞뒤 수소가 서로 사이에 놓이는 엇갈린형에 멈추세요.', torsion: { atoms: [2, 0, 1, 5], curve: 'ethane' }, goal: { check: 'dihedral', atoms: [2, 0, 1, 5], target: 60, tol: 7, period: 120 }, hint: '이면각을 ±60°나 180° 근처로 옮기세요.', feedback: '엇갈린형이 가장 안정합니다. 겹친 결합 전자쌍의 반발이 줄고, 엇갈린 배치에서 전자가 옆 결합 쪽으로 퍼지며 안정해지는 효과도 함께 꼽힙니다.', grade: 'model' },
        { kind: 'quiz', q: '실온에서 엇갈린형 에테인만 병에 따로 담아 둘 수 있을까요?', options: [
          { t: '없다. 언덕이 낮아 순식간에 서로 바뀐다', ok: true, why: '이렇게 단일결합 회전으로 오가는 모양을 배좌라고 합니다.' },
          { t: '있다. 더 안정하니 그대로 머문다', why: '엇갈린형이 더 많을 뿐 계속 돌아갑니다. 언덕의 높이를 떠올려 보세요.' },
        ] },
      ],
    },
    {
      id: '2-4', title: '메틸끼리 부딪힐 때', goal: '뷰테인의 가려진형·gauche·anti를 구분한다',
      steps: [
        { kind: 'read', title: '더 큰 이웃이 생기면', body: '뷰테인의 가운데 결합을 돌리면 양 끝 CH₃의 거리가 달라집니다. 두 CH₃가 60° 근처로 비스듬하면 gauche, 정반대인 180°면 anti라고 합니다. CH₃는 수소보다 커서 가까워지면 서로 부딪힙니다.', grade: 'rule' },
        { kind: 'do', type: 'torsion', text: '두 CH₃가 정면으로 겹치는 가장 높은 언덕을 찾으세요.', start: { preset: 'butane' }, torsion: { atoms: [0, 1, 2, 3], curve: 'butane' }, goal: { check: 'dihedral', atoms: [0, 1, 2, 3], target: 0, tol: 7 }, hint: '이면각을 0° 근처로 옮기세요.', feedback: '결합이 가려진 데다 두 CH₃까지 부딪혀 가장 불안정합니다. 화면의 곡선은 근사 모형이라 언덕 높이가 실제보다 크게 나옵니다. 높고 낮은 순서를 보세요.', grade: 'model' },
        { kind: 'do', type: 'torsion', text: '언덕 옆 얕은 골짜기인 gauche에 멈추세요.', torsion: { atoms: [0, 1, 2, 3], curve: 'butane' }, goal: { check: 'dihedral', atoms: [0, 1, 2, 3], target: 65, tol: 12, mirror: true }, hint: '이면각 65° 또는 −65° 부근입니다.', feedback: '결합은 엇갈려 편해졌지만 두 CH₃가 아직 가깝습니다. 그래서 60°보다 조금 더 벌어진 65° 부근에 머뭅니다.', grade: 'model' },
        { kind: 'do', type: 'torsion', text: '마지막으로 가장 깊은 골짜기인 anti로 가세요.', torsion: { atoms: [0, 1, 2, 3], curve: 'butane' }, goal: { check: 'dihedral', atoms: [0, 1, 2, 3], target: 180, tol: 7 }, hint: '두 CH₃가 정반대에 놓이는 180°입니다.', feedback: '두 CH₃가 가장 멀어 제일 안정합니다. 실제로 gauche는 anti보다 약 0.9 kcal/mol 높고, 화면의 근사 곡선은 이 차이도 크게 그립니다. 둘 다 엇갈린형이므로 차이는 CH₃끼리의 부딪힘에서 옵니다.', grade: 'fact', source: ['butane'] },
        { kind: 'quiz', q: '양 끝의 CH₃를 훨씬 큰 원자단으로 바꾸면 anti의 비율은 어떻게 될까요?', options: [
          { t: '늘어난다', ok: true, why: 'gauche에서 더 세게 부딪히므로 멀리 떨어진 anti가 더 유리해집니다.' },
          { t: '줄어든다', why: '큰 원자단일수록 가까이 있기 힘듭니다. 어느 쪽이 더 먼 배치인지 보세요.' },
          { t: '변하지 않는다', why: 'gauche와 anti의 차이가 무엇에서 왔는지 떠올려 보세요.' },
        ] },
      ],
    },
    {
      id: '2-5', title: '고리를 닫다', goal: '고리의 크기에 따라 결합각이 얼마나 눌리는지 본다',
      steps: [
        { kind: 'read', title: '양 끝을 이으면', body: '사슬의 양 끝 탄소에서 수소를 하나씩 떼고 서로 이으면 고리가 됩니다. sp³ 탄소는 109.5° 근처를 좋아하지만 작은 고리에서는 그 각도를 지킬 수 없습니다. 이렇게 각이 눌려 생기는 불안정을 각 스트레인이라고 합니다.', grade: 'rule' },
        { kind: 'do', type: 'transform', text: '프로페인의 양 끝 탄소를 이어 사이클로프로페인을 만드세요.', start: { smiles: 'CCC' }, tools: ['bond'], goal: { check: 'build', smiles: 'C1CC1' }, readout: 'formula', hint: '양 끝의 두 탄소를 함께 고르고 ‘결합 만들기’를 누르세요. 필요한 수소는 저절로 떨어집니다.', feedback: '세 탄소가 삼각형을 이루어 C–C–C 각이 60°까지 눌렸습니다. 이웃한 C–H도 모두 가려져 있습니다. 고리 전체의 스트레인은 약 27.5 kcal/mol입니다.', grade: 'fact', source: ['smallRings'], wrong: [{ smiles: 'CC=C', say: '이웃한 탄소를 이어 이중결합이 되었습니다. 서로 떨어진 양 끝 탄소를 이어 보세요.' }] },
        { kind: 'do', type: 'transform', text: '이번에는 펜테인의 양 끝을 이어 사이클로펜테인을 만드세요.', start: { smiles: 'CCCCC' }, tools: ['bond'], goal: { check: 'build', smiles: 'C1CCCC1' }, readout: 'formula', hint: '첫 번째 탄소와 다섯 번째 탄소를 이으세요.', feedback: '오각형의 각은 109.5°와 가까워 훨씬 편합니다. 고리 전체의 스트레인은 약 6.2 kcal/mol로 줄어듭니다. 남은 불편은 주로 가려진 C–H에서 오며, 고리가 살짝 접혀 이를 덜어 냅니다.', grade: 'fact', source: ['smallRings'], wrong: [{ smiles: 'CC1CCC1', say: '탄소 네 개만 고리에 들어가고 하나가 밖에 남았습니다. 양 끝 탄소끼리 이어 보세요.' }, { smiles: 'CCC1CC1', say: '삼각형 고리가 되고 탄소 두 개가 밖에 남았습니다. 양 끝 탄소끼리 이어 보세요.' }] },
        { kind: 'quiz', q: '프로페인이 사이클로프로페인이 되면 수소가 두 개 줄어듭니다. 까닭은?', options: [
          { t: '새 C–C 결합에 양 끝 탄소가 자리를 하나씩 내주므로', ok: true, why: '고리 하나가 생길 때마다 수소가 두 개 줄어, 고리도 불포화도 1로 셉니다.' },
          { t: '이중결합이 생겨서', why: '방금 만든 고리에는 단일결합만 있습니다. 새로 이은 자리를 보세요.' },
          { t: '탄소가 하나 떨어져 나가서', why: '탄소는 그대로 세 개입니다.' },
        ] },
      ],
    },
    {
      id: '2-6', title: '의자의 두 자리', goal: '의자형 고리에서 axial과 equatorial 자리를 구분한다',
      steps: [
        { kind: 'read', title: '접혀야 편한 육각형', body: '사이클로헥세인은 납작한 육각형 대신 의자처럼 접힙니다. 그러면 결합각이 109.5°에 가깝고 이웃한 C–H도 모두 엇갈립니다. 고리 위아래로 곧게 선 자리는 axial, 바깥쪽으로 비스듬히 뻗은 자리는 equatorial입니다.', grade: 'rule' },
        { kind: 'do', type: 'pick', text: '고리 위아래로 곧게 선 axial 수소를 하나 고르세요.', start: { preset: 'cyclohexane_chair' }, goal: { check: 'pickRing', kind: 'axial' }, readout: 'ringPick', hint: '고리를 옆에서 바라보세요. 똑바로 위나 아래를 향한 수소가 axial입니다.', feedback: 'axial 수소는 고리 평면에 거의 수직으로 섭니다. 탄소를 따라가면 위, 아래, 위로 번갈아 놓여 모두 여섯 개입니다.', grade: 'rule' },
        { kind: 'do', type: 'pick', text: '이번에는 바깥으로 비스듬히 뻗은 equatorial 수소를 하나 고르세요.', goal: { check: 'pickRing', kind: 'equatorial' }, readout: 'ringPick', hint: '고리의 테두리를 따라 바깥쪽으로 뻗은 수소를 찾으세요.', feedback: 'equatorial 수소도 여섯 개로, 탄소마다 axial 하나와 equatorial 하나가 있습니다. 바깥쪽을 향하므로 주변이 더 넓습니다.', grade: 'rule' },
        { kind: 'quiz', q: '의자형 고리는 뒤집혀 다른 의자형이 될 수 있습니다. 이때 axial 수소는 어떻게 될까요?', options: [
          { t: '모두 equatorial이 된다', ok: true, why: '고리가 뒤집히면 axial과 equatorial이 모두 서로 바뀝니다. 실온에서 아주 빠르게 일어납니다.' },
          { t: '그대로 axial에 남는다', why: '탄소의 접힌 방향이 반대로 바뀝니다. 곧게 섰던 결합도 함께 기울어집니다.' },
          { t: '떨어져 나간다', why: '단일결합이 조금씩 돌아갈 뿐, 끊어지는 결합은 없습니다.' },
        ] },
      ],
    },
    {
      id: '2-7', title: '편한 자리 고르기', goal: '치환기가 더 편한 자리에 CH₃를 놓는다', boss: true,
      steps: [
        { kind: 'read', title: '같은 쪽의 이웃', body: '의자형 고리에서 같은 쪽을 향한 axial 자리 셋은 서로 가깝습니다. 수소보다 큰 원자단이 axial에 서면 나머지 두 axial 수소와 부딪힙니다. 이 부딪힘을 1,3-diaxial 상호작용이라고 합니다.', grade: 'rule' },
        { kind: 'do', type: 'build', text: '고리의 수소 하나를 CH₃로 바꾸되, CH₃가 더 편한 자리에 놓으세요.', start: { preset: 'cyclohexane_chair' }, tools: ['C', 'erase'], goal: { check: 'ringSubstituent', element: 'C', kind: 'equatorial' }, readout: 'ringMethyl', relax: true, hint: '재료 C로 고리 바깥쪽으로 뻗은 equatorial 수소를 직접 누르세요.', feedback: 'equatorial CH₃는 바깥을 향해 axial 수소들과 부딪히지 않습니다. 메틸사이클로헥세인은 CH₃가 equatorial일 때 axial일 때보다 약 1.8 kcal/mol 안정합니다.', grade: 'fact', source: ['methylcyclohexane'] },
        { kind: 'quiz', q: '고리 위쪽을 향한 axial CH₃가 있습니다. 고리가 뒤집히면?', options: [
          { t: '위쪽을 향한 equatorial이 된다', ok: true, why: 'axial과 equatorial만 바뀌고 위아래는 그대로입니다.' },
          { t: '아래쪽을 향한 axial이 된다', why: '고리 뒤집기에서 axial은 반드시 equatorial이 됩니다. 위아래는 바뀌지 않습니다.' },
          { t: '아래쪽을 향한 equatorial이 된다', why: '자리의 종류는 맞았지만, 결합이 끊어지지 않으므로 고리의 위쪽 면에 그대로 있습니다.' },
        ] },
        { kind: 'quiz', q: 'tert-뷰틸기가 붙은 사이클로헥세인은 거의 한 가지 의자형으로만 존재합니다. 까닭은?', options: [
          { t: '큰 원자단이 axial에 서면 부딪힘이 너무 커서', ok: true, why: 'axial에서 받는 부딪힘이 CH₃의 약 세 배라 치우침이 훨씬 큽니다.' },
          { t: '고리가 납작해져서', why: '고리는 여전히 의자형입니다. 원자단의 크기를 생각해 보세요.' },
          { t: '고리의 C–C가 이중결합이 되어서', why: '결합 차수는 변하지 않습니다. 원자단의 크기를 생각해 보세요.' },
        ] },
      ],
    },
  ],
};
