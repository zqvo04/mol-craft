// 문장은 모두 자체 집필이며 교재 원문·도판·문제를 옮기지 않는다.
// 정답 분자의 이름은 풀기 전(goal·read·text·hint·wrong)에 적지 않는다.
export default {
  id: 'w10', title: '분광 탐정',
  stages: [
    {
      id: '10-1', title: '신호가 하나뿐', goal: '단서 세 가지를 읽는 법을 익히고, 대칭인 분자를 찾는다',
      steps: [
        { kind: 'read', title: '단서 1: ¹H NMR의 신호', body: '¹H NMR은 수소마다 놓인 환경을 알려 줍니다. 환경이 같은 H는 한 신호로 겹치고, 넓이가 H의 수에 비례해 ‘3H’는 똑같은 H 셋을 뜻합니다. 신호는 여러 줄로 갈라지기도 하는데, 갈라지지 않은 한 줄짜리를 단일선이라고 합니다.', grade: 'rule' },
        { kind: 'read', title: '단서 2와 3: IR과 분자식', body: 'IR의 띠는 결합의 종류를 말해 줍니다. C=O는 1670–1780 cm⁻¹에서 강하고 뾰족하고, 알코올의 O–H는 3200–3600에서 넓습니다. H가 CₙH₂ₙ₊₂보다 둘 적으면 고리나 π 결합이 하나 있습니다.', grade: 'fact', source: ['irGroups', 'irAlcohol'] },
        { kind: 'do', type: 'riddle', text: '첫 사건입니다. 메테인에서 시작해 아래 단서에 모두 맞는 분자를 조립하세요.', start: { smiles: 'C' }, tools: ['C', 'O', 'bond', 'erase'], goal: { check: 'build', smiles: 'CC(=O)C' }, clues: ['formula', 'ir', 'nmr'], readout: 'spectrum', relax: true, hint: 'IR 띠가 어떤 결합인지부터 정하세요. 그 결합의 양쪽에 똑같은 원자단을 두면 H 여섯의 환경이 모두 같아집니다.', feedback: '아세톤(CH₃COCH₃)입니다. C=O를 가운데 두고 CH₃ 둘이 마주 보는 대칭이라 H 여섯이 모두 같은 환경입니다. 옆 탄소에 H가 없어 신호가 갈라지지도 않습니다.', grade: 'rule', wrong: [{ smiles: 'CCC=O', say: 'C=O는 맞지만 이 분자에서는 신호가 셋입니다. CH₃, CH₂, CHO의 H가 저마다 환경이 다릅니다. 분자의 양쪽이 똑같아지도록 O의 자리를 옮겨 보세요.' }, { smiles: 'C1CCO1', say: '분자식은 맞지만 C=O가 없어 1670–1780 cm⁻¹의 띠가 나타나지 않습니다. 신호도 둘입니다. 고리 대신 C=O를 만들어 보세요.' }, { smiles: 'C=CCO', say: '분자식은 맞지만 OH가 있어 3200–3600 cm⁻¹에 넓은 띠가 나타납니다. 이중결합을 탄소와 산소 사이에 두어 보세요.' }] },
        { kind: 'quiz', q: '벤젠(C₆H₆)의 ¹H NMR 신호는 몇 개일까요?', options: [
          { t: '6개', why: 'H의 수를 세었습니다. 신호의 수는 서로 다른 환경의 수입니다.' },
          { t: '1개', ok: true, why: '정육각형을 60°씩 돌리면 H가 서로 겹칩니다. 여섯이 모두 같은 환경입니다.' },
          { t: '2개', why: '단일결합과 이중결합이 번갈아 있는 그림 때문에 생기는 오해입니다. 실제로는 여섯 결합이 모두 같습니다.' },
        ] },
      ],
    },
    {
      id: '10-2', title: '여섯과 하나', goal: '갈라진 줄의 수로 이웃 H를 센다',
      steps: [
        { kind: 'read', title: '이웃을 세는 n+1 규칙', body: '옆 탄소에 서로 같은 H가 n개 있으면 신호는 n+1개의 줄로 갈라집니다. 에탄올에서 CH₃는 이웃 H가 둘이라 삼중선, CH₂는 이웃 H가 셋이라 사중선입니다. 이웃 H가 없으면 단일선입니다.', grade: 'rule' },
        { kind: 'read', title: '갈라지지 않는 OH', body: 'OH의 H는 다른 분자의 H와 빠르게 자리를 바꿉니다. 그래서 보통 이웃을 갈라지게 하지도, 스스로 갈라지지도 않고 넓은 단일선으로 보입니다. 단서에는 ‘교환’이라고 적혀 있습니다.', grade: 'model' },
        { kind: 'do', type: 'riddle', text: '두 번째 사건입니다. 단서에 모두 맞는 분자를 조립하세요. 줄의 수에서 1을 빼면 이웃 H의 수입니다.', start: { smiles: 'C' }, tools: ['C', 'O', 'bond', 'erase'], goal: { check: 'build', smiles: 'CC(O)C' }, clues: ['formula', 'ir', 'nmr'], readout: 'spectrum', relax: true, hint: '이중선인 6H는 이웃 H가 하나뿐인, 서로 똑같은 CH₃ 둘입니다. 칠중선인 1H는 이웃 H가 여섯입니다. 두 CH₃를 한 탄소에 모으고, 남은 자리에 IR이 말하는 원자단을 두세요.', feedback: '2-프로판올((CH₃)₂CHOH)입니다. 가운데 CH의 H는 두 CH₃의 H 여섯을 이웃으로 두어 칠중선입니다. CH₃ 여섯 H의 이웃은 그 H 하나뿐이라 이중선으로 갈라집니다.', grade: 'rule', wrong: [{ smiles: 'CCCO', say: 'OH는 있지만 탄소마다 환경이 달라 CH₃가 3H 삼중선으로 나타납니다. 단서의 6H는 똑같은 CH₃가 둘이라는 뜻입니다. OH를 다른 탄소로 옮겨 보세요.' }, { smiles: 'CCOC', say: '산소가 탄소 사이에 끼어 O–H 띠가 없고, 3H 단일선도 나타납니다. 산소에 H가 남는 자리를 찾아보세요.' }] },
        { kind: 'quiz', q: '클로로에테인(CH₃CH₂Cl)에서 CH₂의 신호는?', options: [
          { t: '2H 삼중선', why: '자기 자신의 H 둘을 세었습니다. n은 옆 탄소에 붙은 H의 수입니다.' },
          { t: '3H 사중선', why: '줄의 수는 맞지만 넓이가 다릅니다. CH₂에는 H가 몇 개 있나요?' },
          { t: '2H 사중선', ok: true, why: 'H가 둘이라 넓이는 2H, 이웃 CH₃의 H가 셋이라 3+1=4줄입니다.' },
        ] },
      ],
    },
    {
      id: '10-3', title: '조용한 영역의 봉우리', goal: '다른 띠가 거의 없는 구역에서 삼중결합을 알아본다',
      steps: [
        { kind: 'read', title: '셀수록 높은 진동수', body: '결합이 셀수록 빠르게 떨려 IR의 숫자가 커집니다. 2100–2260 cm⁻¹에는 삼중결합 말고는 띠가 거의 없습니다. 그래서 이곳의 봉우리 하나가 큰 단서이며, C≡N은 2210–2260에서 날카롭게 나타납니다.', grade: 'fact', source: ['irTable'] },
        { kind: 'do', type: 'riddle', text: '세 번째 사건입니다. 단서가 적지만 답은 하나입니다. 모두 맞는 분자를 조립하세요.', start: { smiles: 'C' }, tools: ['C', 'N', 'bond', 'erase'], goal: { check: 'build', smiles: 'CC#N' }, clues: ['formula', 'ir', 'nmr'], readout: 'formula', relax: true, hint: '3H 단일선은 옆 원자에 H가 없는 CH₃입니다. 남은 탄소 하나와 질소 하나로 IR의 띠를 만들어 보세요. ‘차수 바꾸기’를 거듭 쓰면 결합 차수가 올라갑니다.', feedback: '아세토나이트릴(CH₃C≡N)입니다. C≡N의 탄소와 질소에는 H가 없어 CH₃가 단일선으로 남았습니다. C–C≡N은 일직선으로 뻗어 있습니다.', grade: 'rule', wrong: [{ smiles: 'CCN', say: 'H가 너무 많고 삼중결합이 없습니다. 질소와 옆 탄소를 삼중결합이 될 때까지 이으세요.' }, { smiles: 'CC=N', say: '아직 이중결합이라 이 구역에 띠가 나타나지 않습니다. 같은 결합을 한 번 더 이으세요.' }, { smiles: 'C#CN', say: 'N–H 띠가 3300–3500 cm⁻¹에 나타나야 하는데 단서에 없습니다. CH₃가 남도록 삼중결합의 자리를 바꿔 보세요.' }] },
        { kind: 'quiz', q: '이 분자의 불포화도는 2입니다. 무엇을 뜻할까요?', options: [
          { t: 'π 결합이 둘 있다', ok: true, why: '삼중결합은 σ 결합 하나와 π 결합 둘입니다. 고리가 없으니 불포화도 2가 모두 여기서 나왔습니다.' },
          { t: '이중결합과 고리가 하나씩 있다', why: '그런 분자도 불포화도는 2입니다. 하지만 방금 만든 분자에는 고리가 없습니다.' },
          { t: '질소가 둘 있다', why: '분자식 C₂H₃N에서 질소는 하나입니다. 불포화도는 고리와 π 결합의 수를 더한 값입니다.' },
        ] },
      ],
    },
    {
      id: '10-4', title: '넓은 O–H', goal: 'C=O와 함께 나타나는 아주 넓은 띠의 뜻을 읽는다',
      steps: [
        { kind: 'read', title: '비슷한 C=O를 가르는 법', body: 'C=O가 있는 분자는 다른 띠도 함께 봅니다. 카복실산은 C=O가 1710 cm⁻¹ 부근이고, O–H 띠가 2500–3300에 걸쳐 아주 넓게 퍼집니다. 에스터는 1735 부근의 C=O만 있고 O–H 띠가 없습니다.', grade: 'fact', source: ['irTable', 'acidSpectra'] },
        { kind: 'do', type: 'riddle', text: '네 번째 사건입니다. 분자식이 같은 후보가 여럿이니 IR 단서를 꼼꼼히 읽고 조립하세요.', start: { smiles: 'C' }, tools: ['C', 'O', 'bond', 'erase'], goal: { check: 'build', smiles: 'CC(=O)O' }, clues: ['formula', 'ir', 'nmr'], extraClues: ['IR 2500–3300 cm⁻¹ · 아주 넓음(C–H 띠와 겹침)'], readout: 'formula', relax: true, hint: '두 IR 띠를 함께 가진 원자단을 떠올리세요. 산소 둘이 같은 탄소에 붙어야 하고, 남은 3H는 이웃 H가 없는 CH₃입니다.', feedback: '식초의 신맛을 내는 아세트산(CH₃COOH)입니다. 1700–1725의 C=O와 아주 넓은 O–H가 함께 보이면 COOH입니다. 두 분자가 서로 수소결합으로 짝지어 있어 O–H 띠가 그렇게 넓게 퍼집니다.', grade: 'model', wrong: [{ smiles: 'COC=O', say: '분자식이 같은 에스터인 폼산 메틸입니다. O–H가 없어 2500–3300의 넓은 띠를 설명하지 못하고, C=O도 1730–1750에 나타납니다. CH₃는 O가 아니라 C=O의 탄소에 붙고, 산소 하나에는 H가 남아야 합니다.' }, { smiles: 'OCC=O', say: 'OH와 C=O가 서로 다른 탄소에 있습니다. 이러면 CH₂의 2H 신호가 나타나 신호가 셋이 됩니다. 단서의 3H 단일선이 남도록 OH를 옮겨 보세요.' }] },
        { kind: 'quiz', q: '방금 푼 분자와 폼산 메틸(HCOOCH₃)은 ¹H NMR에서도 신호가 둘씩입니다. 1H 신호로 구별하려면?', options: [
          { t: '넓이를 비교한다', why: '둘 다 3H와 1H라 넓이의 비가 같습니다.' },
          { t: '중수(D₂O)를 넣어 신호가 사라지는지 본다', ok: true, why: 'O–H의 H는 D와 자리를 바꾸어 신호가 사라집니다. 탄소에 붙은 H는 바뀌지 않습니다.' },
          { t: '줄의 수를 비교한다', why: '둘 다 옆 탄소에 H가 없어 갈라지지 않습니다.' },
        ] },
      ],
    },
    {
      id: '10-5', title: '사중선과 삼중선', goal: '에틸기의 무늬와 신호의 위치로 산소의 자리를 정한다',
      steps: [
        { kind: 'read', title: '짝을 이루는 무늬', body: '2H 사중선과 3H 삼중선이 함께 보이면 CH₂와 CH₃가 이웃한 에틸기(CH₃CH₂)입니다. CH₂는 CH₃의 H 셋 때문에, CH₃는 CH₂의 H 둘 때문에 갈라집니다. 이 무늬만으로는 에틸기가 어디에 붙었는지 모릅니다.', grade: 'rule' },
        { kind: 'read', title: '신호의 위치 δ', body: '신호의 위치 δ는 ppm으로 적습니다. 산소에 전자를 빼앗긴 H일수록 숫자가 큽니다. 에스터에서 O에 붙은 탄소의 H는 3.3–4.5 ppm쯤, C=O 옆 탄소의 H는 2.0–2.4 ppm쯤에 나타납니다.', grade: 'fact', source: ['nmr'] },
        { kind: 'do', type: 'riddle', text: '다섯 번째 사건입니다. 갈라진 무늬가 똑같은 후보가 둘 있습니다. 신호의 위치까지 읽고 조립하세요.', start: { smiles: 'C' }, tools: ['C', 'O', 'bond', 'erase'], goal: { check: 'build', smiles: 'CC(=O)OCC' }, clues: ['formula', 'ir', 'nmr'], extraClues: ['¹H NMR 위치: 2H 사중선 약 4.1 ppm, 3H 단일선 약 2.0 ppm'], readout: 'formula', relax: true, hint: '먼저 IR로 C=O의 종류를 정하세요. 사중선 CH₂가 4.1 ppm이면 O와 C=O 가운데 어느 쪽에 붙었을까요? 남은 CH₃는 그 반대쪽입니다.', feedback: '아세트산 에틸(CH₃COOCH₂CH₃)입니다. CH₂가 산소에 바로 붙어 4.1 ppm까지 밀려났고, C=O 옆의 CH₃는 2.0 ppm에 있습니다. 무늬가 이웃을, 위치가 붙은 자리를 알려 주었습니다.', grade: 'rule', wrong: [{ smiles: 'CCC(=O)OC', say: '갈라진 무늬까지 똑같은 프로판산 메틸입니다. 하지만 이 분자는 O에 붙은 CH₃의 단일선이 3.7 ppm쯤, C=O 옆 CH₂의 사중선이 2.3 ppm쯤입니다. 에틸기와 CH₃의 자리를 서로 바꾸세요.' }, { smiles: 'CCCC(=O)O', say: '카복실산이라면 2500–3300에 아주 넓은 O–H 띠가 있어야 합니다. C=O의 위치도 1730–1750이니 에스터를 떠올리세요.' }, { smiles: 'CCCOC=O', say: '에스터는 맞지만 CH₂가 둘 이어져 신호가 넷입니다. 단서에는 이웃 H가 없는 CH₃가 하나 있습니다. 탄소 하나를 C=O 쪽으로 옮겨 보세요.' }] },
        { kind: 'quiz', q: '다이에틸 에터(CH₃CH₂–O–CH₂CH₃)의 ¹H NMR은?', options: [
          { t: '4H 사중선과 6H 삼중선', ok: true, why: '두 에틸기가 대칭이라 같은 신호로 겹칩니다. 무늬는 그대로이고 넓이만 두 배입니다.' },
          { t: '신호 네 개', why: '양쪽 에틸기는 O를 가운데 둔 대칭이라 환경이 같습니다. 서로 겹치는 H를 묶어 보세요.' },
          { t: '10H 단일선', why: 'CH₂와 CH₃는 환경이 다르고, 서로 이웃이라 갈라지기도 합니다.' },
        ] },
      ],
    },
    {
      id: '10-6', title: '마지막 사건', goal: '분자식, IR, NMR을 모두 엮어 벤젠 고리에 붙은 것을 밝힌다', boss: true,
      steps: [
        { kind: 'read', title: '고리의 H를 세자', body: '벤젠 고리는 고리 하나와 π 결합 셋이라 불포화도가 4입니다. 고리에 붙은 H는 6.5–8 ppm에 모여 나타납니다. 이 H의 수를 6에서 빼면 고리에 붙은 원자단이 몇 개인지 알 수 있습니다.', grade: 'fact', source: ['nmr'] },
        { kind: 'read', title: 'dd라는 표시', body: 'dd는 서로 다른 이웃 H 둘이 한 번씩 갈라 네 줄이 된 신호입니다. J는 갈라진 줄 사이의 간격이고, 이웃마다 J가 다르면 dd가 됩니다. 실제 스펙트럼에서는 서로 겹쳐 한 덩어리로 보일 때도 많습니다.', grade: 'model' },
        { kind: 'do', type: 'riddle', text: '마지막 사건입니다. 구조 단위에서 벤젠도 고를 수 있습니다. 단서에 모두 맞는 분자를 조립하세요.', start: { smiles: 'C' }, tools: ['benzene', 'C', 'O', 'bond', 'erase'], goal: { check: 'build', smiles: 'CCC1=CC=CC=C1' }, clues: ['formula', 'ir', 'nmr'], extraClues: ['¹H NMR 위치: 2H 이중선, 2H dd, 1H 삼중선은 모두 6.5–8 ppm'], readout: 'formula', relax: true, hint: '6.5–8 ppm의 H를 더하면 다섯입니다. 그러면 고리에는 원자단이 몇 개 붙었을까요? 남은 3H 삼중선과 2H 사중선은 앞 사건에서 본 무늬입니다.', feedback: '에틸벤젠(C₆H₅CH₂CH₃)입니다. 고리의 H가 다섯이니 붙은 원자단은 하나이고, 삼중선과 사중선의 짝이 그것이 에틸기임을 알려 줍니다. 분자식, IR, NMR을 엮어 구조를 밝혔습니다.', grade: 'rule', wrong: [{ smiles: 'CC1=CC=CC=C1C', say: 'CH₃ 둘이 이웃한 o-자일렌입니다. 분자식은 같지만 고리의 H가 넷이고 CH₃가 6H 단일선으로 나타납니다. 고리에 직접 붙은 CH₃를 하나로 줄이고, 남은 탄소의 자리를 다시 찾아보세요.' }, { smiles: 'CC1=CC=CC(C)=C1', say: 'CH₃ 둘이 한 칸 떨어진 m-자일렌입니다. 분자식은 같지만 고리의 H가 넷이고 CH₃가 6H 단일선으로 나타납니다. 고리에 직접 붙은 CH₃를 하나로 줄이고, 남은 탄소의 자리를 다시 찾아보세요.' }, { smiles: 'CC1=CC=C(C)C=C1', say: 'CH₃ 둘이 마주 보는 p-자일렌입니다. 분자식은 같지만 고리의 H가 넷이고 CH₃가 6H 단일선으로 나타납니다. 고리에 직접 붙은 CH₃를 하나로 줄이고, 남은 탄소의 자리를 다시 찾아보세요.' }] },
        { kind: 'quiz', q: '분자식이 같은 C₈H₁₀ 가운데 ¹H NMR 신호가 단둘뿐인 분자는?', options: [
          { t: 'o-자일렌', why: 'CH₃의 신호 하나에 고리의 H 신호가 둘이라 모두 셋입니다.' },
          { t: 'm-자일렌', why: '고리의 H가 세 가지 환경에 놓여 신호가 모두 넷입니다.' },
          { t: 'p-자일렌', ok: true, why: '두 CH₃가 마주 보는 대칭이라 CH₃의 6H와 고리의 4H, 두 신호뿐입니다.' },
        ] },
      ],
    },
  ],
};
