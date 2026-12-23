// 문장은 모두 자체 집필이며 교재 원문·도판·문제를 옮기지 않는다.
export default {
  id: 'w5', title: '왼손과 오른손', source: '5장',
  stages: [
    {
      id: '5-1', title: '거울 속의 분자', goal: '거울상을 직접 겹쳐 카이랄인지 판정한다',
      steps: [
        { kind: 'read', title: '겹치면 같은 분자', body: '거울에 비친 분자를 꺼내 이리저리 돌렸을 때 원래 분자와 완전히 겹치면 둘은 같은 분자입니다. 왼손과 오른손처럼 어떻게 돌려도 겹치지 않으면 그 분자를 카이랄이라고 합니다.', grade: 'rule' },
        { kind: 'do', type: 'mirror', text: 'CH₂FCl과 그 거울상이 함께 보입니다. 거울상을 C–Cl 축으로 돌려 다섯 원자를 모두 겹치세요.', start: { smiles: 'C(F)Cl' }, mirror: { center: 0, axis: 2 }, goal: { check: 'overlap', min: 5 }, hint: '두 분자의 F가 한곳에서 만나는 각도를 찾으세요. 슬라이더의 끝까지 가 보세요.', feedback: '다섯 원자가 모두 겹쳤으니 거울상과 원래 분자는 같은 분자입니다. 똑같은 H가 둘이라 왼쪽과 오른쪽이 바뀌어도 티가 나지 않습니다. 이런 분자는 카이랄이 아닙니다.', grade: 'rule' },
        { kind: 'do', type: 'mirror', text: '이번에는 네 원자가 모두 다른 CHFClBr입니다. 거울상을 한 바퀴 돌리며 0°, 120°, 240° 부근에서 몇 개가 겹치는지 보세요.', start: { smiles: 'C(F)(Cl)Br' }, mirror: { center: 0, axis: 3 }, goal: { check: 'sweep', angles: [0, 120, 240] }, hint: '슬라이더를 처음부터 끝까지 천천히 옮기세요. 겹친 원자의 수가 함께 바뀝니다.', feedback: '세 곳 모두 다섯 개 가운데 세 개까지만 겹칩니다. 하나를 맞추면 나머지 둘의 자리가 서로 뒤바뀝니다. 다른 축으로 돌려도 마찬가지라 이 분자는 카이랄이고, 두 분자는 서로 거울상 이성질체입니다.', grade: 'rule' },
        { kind: 'quiz', q: '다음 가운데 카이랄인 분자는?', options: [
          { t: '2-프로판올 (CH₃)₂CHOH', why: '가운데 탄소에 똑같은 CH₃가 둘 있어 거울상이 겹칩니다.' },
          { t: '뷰테인 CH₃CH₂CH₂CH₃', why: '탄소마다 똑같은 H가 둘 이상 있어, 서로 다른 넷이 붙은 탄소가 없습니다.' },
          { t: '2-뷰탄올 CH₃CH(OH)CH₂CH₃', ok: true, why: '2번 탄소에 H, OH, CH₃, C₂H₅가 붙어 넷이 모두 다릅니다.' },
        ] },
      ],
    },
    {
      id: '5-2', title: '이름표 R과 S', goal: '우선순위와 도는 방향으로 배열에 이름을 붙인다',
      steps: [
        { kind: 'read', title: '세 걸음 규칙', body: '중심에 붙은 원자에 원자번호가 큰 것부터 1–4번을 매깁니다. 4번을 눈에서 먼 쪽에 두고 1→2→3을 따라가세요. 시계 방향이면 R, 반시계 방향이면 S입니다.', grade: 'rule' },
        { kind: 'do', type: 'build', text: '메테인의 수소 셋을 F, Cl, Br로 바꿔 R 배열의 CHFClBr을 만드세요. 다 붙이면 우선순위 번호가 나타납니다.', start: { smiles: 'C' }, tools: ['F', 'Cl', 'Br', 'erase'], goal: { check: 'build', smiles: 'FC(Cl)Br', rs: 'R' }, readout: 'rs', labels: true, relax: true, hint: 'S가 나왔다면 Br과 Cl을 지운 뒤, Br이 있던 자리에 Cl을, Cl이 있던 자리에 Br을 붙이세요.', feedback: '번호는 Br(1), Cl(2), F(3), H(4)입니다. 4번인 H를 뒤로 보내고 보면 Br→Cl→F가 시계 방향으로 돕니다. 그래서 R입니다.', grade: 'rule', wrong: [{ smiles: 'FC(Cl)Br', rs: 'S', say: '1→2→3이 반시계 방향으로 도는 S입니다. Br과 Cl을 지운 뒤, Br이 있던 자리에 Cl을, Cl이 있던 자리에 Br을 붙이세요.' }] },
        { kind: 'do', type: 'build', text: '이번에는 거울상인 S 배열을 만드세요. 이름은 알려 주지 않으니 번호를 보고 스스로 판단하세요.', start: { smiles: 'C' }, tools: ['F', 'Cl', 'Br', 'erase'], goal: { check: 'build', smiles: 'FC(Cl)Br', rs: 'S' }, labels: true, relax: true, hint: '‘4순위를 뒤로 보내고 보기’를 누른 뒤 1→2→3을 손가락으로 따라가 보세요. 시계 방향이라면 Br과 Cl을 지운 뒤, Br이 있던 자리에 Cl을, Cl이 있던 자리에 Br을 붙이세요.', feedback: 'H를 뒤로 보내면 Br(1)→Cl(2)→F(3)가 반시계 방향으로 돕니다. 번호는 앞과 같고 도는 방향만 반대입니다. 중심에서 두 자리를 맞바꾸면 언제나 R과 S가 뒤집힙니다.', grade: 'rule', wrong: [{ smiles: 'FC(Cl)Br', rs: 'R', say: 'H를 뒤로 보내고 보면 1→2→3이 시계 방향인 R입니다. Br과 Cl을 지운 뒤, Br이 있던 자리에 Cl을, Cl이 있던 자리에 Br을 붙이세요.' }] },
        { kind: 'quiz', q: 'R 배열인 분자는 편광을 언제나 오른쪽(+)으로 돌릴까요?', options: [
          { t: '아니다. 측정해 보아야 안다', ok: true, why: 'R과 S는 순위 규칙으로 붙인 이름이고, 편광의 회전 방향은 측정값입니다. 둘 사이에 정해진 관계가 없습니다.' },
          { t: '그렇다. R이 오른쪽이라는 뜻이므로', why: 'R은 1→2→3이 시계 방향이라는 뜻일 뿐, 편광과는 관계가 없습니다.' },
          { t: '반대로 언제나 왼쪽(−)으로 돌린다', why: 'R인 분자 가운데에는 (+)인 것도 (−)인 것도 있습니다.' },
        ] },
      ],
    },
    {
      id: '5-3', title: '동점이면 더 멀리', goal: '첫 원자가 같을 때 다음 원자로 순위를 가린다',
      steps: [
        { kind: 'read', title: '한 칸 더 나가 비교', body: '중심에 붙은 원자가 서로 같으면 그 원자에 붙은 원자들을 견줍니다. 큰 것부터 하나씩 비교해 처음 차이 나는 곳에서 순위가 정해집니다. 원자번호를 모두 더해 비교하지는 않습니다.', grade: 'rule' },
        { kind: 'do', type: 'transform', text: '뷰테인의 수소 하나를 OH로 바꿔 (R)-2-뷰탄올(C₄H₁₀O)을 만드세요. 번호를 보고 R인지 판단하세요.', start: { smiles: 'CCCC' }, tools: ['O', 'erase'], goal: { check: 'build', smiles: 'CCC(C)O', rs: 'R' }, labels: true, relax: true, hint: '번호가 나타나지 않으면 끝 탄소에 붙인 것입니다. 1→2→3이 반시계 방향이면 4번 수소의 자리를 봐 두고 OH를 지운 뒤, 그 수소를 O로 바꾸세요.', feedback: 'OH(1)와 H(4)는 바로 정해집니다. C₂H₅의 탄소에는 (C, H, H), CH₃의 탄소에는 (H, H, H)가 붙어 C₂H₅가 2번입니다. H를 뒤로 두면 OH→C₂H₅→CH₃가 시계 방향이라 R입니다.', grade: 'rule', wrong: [{ smiles: 'CCC(C)O', rs: 'S', say: 'OH(1)→C₂H₅(2)→CH₃(3)가 반시계 방향으로 도는 S입니다. 4번 수소의 자리를 봐 두고 OH를 지운 뒤, 그 수소를 O로 바꾸세요.' }, { smiles: 'CCCCO', say: '끝 탄소에 붙은 1-뷰탄올입니다. 끝 탄소에는 H가 둘이라 입체중심이 될 수 없습니다. O를 지우고 안쪽 탄소에 붙이세요.' }] },
        { kind: 'do', type: 'transform', text: '이번에는 거울상인 (S)-2-뷰탄올을 만드세요.', start: { smiles: 'CCCC' }, tools: ['O', 'erase'], goal: { check: 'build', smiles: 'CCC(C)O', rs: 'S' }, labels: true, relax: true, hint: '안쪽 탄소의 수소를 하나 바꿔 보세요. 1→2→3이 시계 방향이면 4번 수소의 자리를 봐 두고 OH를 지운 뒤, 그 수소를 O로 바꾸세요.', feedback: '번호는 OH(1), C₂H₅(2), CH₃(3), H(4)로 앞과 같습니다. H를 뒤로 두면 이번에는 1→2→3이 반시계 방향이라 S입니다. 한 탄소의 두 수소 가운데 무엇을 바꾸느냐가 R과 S를 갈랐습니다.', grade: 'rule', wrong: [{ smiles: 'CCC(C)O', rs: 'R', say: 'OH(1)→C₂H₅(2)→CH₃(3)가 시계 방향으로 도는 R입니다. 4번 수소의 자리를 봐 두고 OH를 지운 뒤, 그 수소를 O로 바꾸세요.' }, { smiles: 'CCCCO', say: '끝 탄소에 붙은 1-뷰탄올입니다. 끝 탄소에는 H가 둘이라 입체중심이 될 수 없습니다. O를 지우고 안쪽 탄소에 붙이세요.' }] },
        { kind: 'quiz', q: '–CH₂Br과 –CCl₃ 가운데 순위가 높은 쪽은?', options: [
          { t: '–CCl₃', why: '원자번호를 더하지 않습니다. 가장 큰 것끼리 먼저 견주어 보세요.' },
          { t: '–CH₂Br', ok: true, why: '(Br, H, H)와 (Cl, Cl, Cl)을 큰 것부터 견주면 첫 자리에서 Br이 Cl을 이깁니다.' },
          { t: '둘 다 탄소로 시작하므로 같다', why: '첫 원자가 같을 뿐입니다. 그 탄소에 붙은 원자들을 비교하세요.' },
        ] },
      ],
    },
    {
      id: '5-4', title: '입체중심 찾기', goal: '서로 다른 네 원자단이 붙은 탄소를 찾아낸다',
      steps: [
        { kind: 'read', title: '가지 전체를 비교하기', body: '서로 다른 네 원자단이 붙은 sp³ 탄소를 입체중심이라고 합니다. 바로 옆 원자만 보지 말고 가지 전체를 견주어야 합니다. H가 둘 이상 붙은 탄소와 이중결합을 가진 탄소는 먼저 빼도 됩니다.', grade: 'rule' },
        { kind: 'do', type: 'pick', text: '2-뷰탄올(C₄H₁₀O)에서 입체중심인 탄소를 고르세요.', start: { smiles: 'CC(O)CC' }, goal: { check: 'pick', atoms: [1] }, hint: '탄소마다 붙은 H의 수를 세어 보세요. H가 하나뿐인 탄소를 찾으면 됩니다.', feedback: '이 탄소에는 H, OH, CH₃, C₂H₅가 붙어 있습니다. CH₃와 C₂H₅는 둘 다 탄소로 시작하지만 가지 전체가 다릅니다. 그래서 넷이 모두 다른 입체중심입니다.', grade: 'rule', wrong: [{ atoms: [0, 4], say: '고른 곳은 CH₃의 탄소입니다. 똑같은 H가 셋이라 네 원자단이 서로 다르지 않습니다.' }, { atoms: [2], say: '고른 곳은 OH의 산소입니다. 이어진 원자가 둘뿐이라 서로 다른 네 원자단을 가질 수 없습니다.' }, { atoms: [3], say: '고른 곳은 CH₂의 탄소입니다. 똑같은 H가 둘이라 네 원자단이 모두 다르지는 않습니다.' }] },
        { kind: 'do', type: 'pick', text: '이번에는 아미노산인 알라닌(C₃H₇NO₂)에서 입체중심을 고르세요.', start: { smiles: 'CC(N)C(=O)O' }, goal: { check: 'pick', atoms: [1] }, hint: '평면인 C=O 탄소와 H가 셋인 탄소를 빼 보세요.', feedback: '이 탄소에는 NH₂, COOH, CH₃, H가 붙어 있습니다. COOH의 탄소는 납작한 sp² 탄소이고 CH₃에는 똑같은 H가 셋이라 입체중심이 아닙니다.', grade: 'rule', wrong: [{ atoms: [0], say: '고른 곳은 CH₃의 탄소입니다. 똑같은 H가 셋이라 네 원자단이 서로 다르지 않습니다.' }, { atoms: [2], say: '고른 곳은 NH₂의 질소입니다. 이어진 원자가 셋뿐이고 그 가운데 둘은 똑같은 H입니다.' }, { atoms: [3], say: '고른 곳은 COOH의 탄소입니다. 이중결합이 있어 이어진 원자가 셋뿐인 납작한 탄소입니다.' }, { atoms: [4, 5], say: '고른 곳은 COOH의 산소입니다. 산소에는 서로 다른 네 원자단이 붙을 수 없습니다.' }] },
        { kind: 'quiz', q: '3-펜탄올 CH₃CH₂CH(OH)CH₂CH₃의 3번 탄소는 입체중심일까요?', options: [
          { t: '그렇다. OH가 붙어 있으므로', why: 'OH가 있다는 것만으로는 부족합니다. 양쪽 가지를 끝까지 비교해 보세요.' },
          { t: '그렇다. H가 하나뿐이므로', why: 'H가 하나인 것은 필요한 조건일 뿐입니다. 나머지 셋도 서로 달라야 합니다.' },
          { t: '아니다. 똑같은 C₂H₅가 둘 붙어 있으므로', ok: true, why: '양쪽 가지가 끝까지 같아서 서로 다른 원자단은 세 가지뿐입니다.' },
        ] },
      ],
    },
    {
      id: '5-5', title: '생명의 왼손', goal: '단백질을 이루는 L-알라닌의 배열을 만든다',
      steps: [
        { kind: 'read', title: '한쪽 손만 쓰는 생명', body: '우리 몸의 단백질은 거울상 가운데 L형 아미노산으로 만들어집니다. L-알라닌은 S 배열입니다. C=O의 산소는 순위를 매길 때 두 번 세므로, COOH의 탄소에는 (O, O, O)가 붙은 셈입니다.', grade: 'rule' },
        { kind: 'do', type: 'transform', text: '프로판산(CH₃CH₂COOH)의 수소 하나를 NH₂로 바꿔 L-알라닌, 곧 (S)-알라닌을 만드세요.', start: { smiles: 'CCC(=O)O' }, tools: ['N', 'O', 'erase'], goal: { check: 'build', smiles: 'CC(N)C(=O)O', rs: 'S' }, labels: true, relax: true, hint: 'COOH 바로 옆 탄소의 두 수소 가운데 하나입니다. 1→2→3이 시계 방향이면 4번 수소의 자리를 봐 두고 N을 지운 뒤, 그 수소를 N으로 바꾸세요.', feedback: '번호는 NH₂(1), COOH(2), CH₃(3), H(4)입니다. H를 뒤로 두면 NH₂→COOH→CH₃가 반시계 방향이라 S입니다. 이것이 단백질에 쓰이는 L-알라닌입니다.', grade: 'rule', wrong: [{ smiles: 'CC(N)C(=O)O', rs: 'R', say: '거울상인 (R)-알라닌, 곧 D-알라닌입니다. 4번 수소의 자리를 봐 두고 N을 지운 뒤, 그 수소를 N으로 바꾸세요.' }, { smiles: 'NCCC(=O)O', say: 'NH₂가 끝 탄소에 붙은 β-알라닌입니다. 이 분자에는 입체중심이 없습니다. N을 지우고 COOH 바로 옆 탄소에 붙이세요.' }, { smiles: 'CC(O)C(=O)O', say: 'OH가 붙은 젖산입니다. 아미노산이 되려면 OH를 지우고 같은 탄소에 N을 붙여야 합니다.' }] },
        { kind: 'quiz', q: '가장 작은 아미노산인 글리신(H₂N–CH₂–COOH)에는 L과 D의 구분이 없습니다. 까닭은?', options: [
          { t: '가운데 탄소에 똑같은 H가 둘 붙어서', ok: true, why: '서로 다른 원자단이 세 가지뿐이라 거울상이 자기 자신과 겹칩니다.' },
          { t: '분자가 너무 작아서', why: '크기는 상관없습니다. 원자 수가 더 적은 CHFClBr도 카이랄입니다.' },
          { t: 'NH₂가 없어서', why: '글리신에도 NH₂가 있습니다. 가운데 탄소에 붙은 넷을 비교해 보세요.' },
        ] },
      ],
    },
    {
      id: '5-6', title: '거울이 안에 있다', goal: '입체중심이 둘이어도 카이랄이 아닌 meso 화합물을 찾는다',
      steps: [
        { kind: 'read', title: '넷이 아니라 셋', body: '입체중심이 둘이면 배열은 많아야 네 가지입니다. 하지만 두 중심에 똑같은 원자단이 붙어 있으면 R,S와 S,R은 뒤집어 놓은 같은 분자입니다. 이런 분자를 meso 화합물이라고 하며, 입체중심이 있어도 카이랄이 아닙니다.', grade: 'rule' },
        { kind: 'do', type: 'collect', text: '뷰테인의 가운데 두 탄소에 Br을 하나씩 붙여 2,3-다이브로모뷰테인(C₄H₈Br₂)의 입체 이성질체 세 가지를 모두 만드세요. 어느 수소를 바꾸느냐가 배열을 정합니다.', start: { smiles: 'CCCC' }, tools: ['Br', 'erase'], goal: { check: 'collect', items: [{ smiles: 'CC(Br)C(C)Br', rs: 'R,R', name: '(2R,3R)' }, { smiles: 'CC(Br)C(C)Br', rs: 'S,S', name: '(2S,3S)' }, { smiles: 'CC(Br)C(C)Br', rs: 'R,S', name: 'meso (2R,3S)' }] }, readout: 'rs', hint: '가운데 두 탄소에는 H가 둘씩 있고, 어느 H를 Br로 바꾸느냐에 따라 그 탄소의 글자가 R이나 S로 정해집니다. 아직 찾지 못한 글자 짝을 정하고, 하나 붙일 때마다 ‘현재 배열’을 보세요. 원하는 글자가 아니면 되돌린 뒤 같은 탄소의 다른 H를 바꾸세요.', feedback: 'R,R과 S,S는 서로 겹치지 않는 거울상 이성질체입니다. meso는 한쪽 절반이 다른 절반의 거울상이라 전체를 비추면 자기 자신이 됩니다. 그래서 R,S와 S,R은 하나로 세어 모두 세 가지입니다.', grade: 'rule', wrong: [{ smiles: 'CCC(Br)CBr', say: 'Br 하나가 끝 탄소에 붙었습니다. 그 Br을 지우고, Br이 없는 가운데 탄소에 붙이세요.' }, { smiles: 'CCC(Br)(Br)C', say: '한 탄소에 Br이 둘 붙어 입체중심이 사라졌습니다. 하나를 지우고, 다른 가운데 탄소에 붙이세요.' }] },
        { kind: 'quiz', q: 'R,R과 S,S를 똑같이 섞은 것(라세미 혼합물)과 meso 화합물은 둘 다 편광을 돌리지 않습니다. 차이는?', options: [
          { t: '차이가 없다. 같은 것을 부르는 두 이름이다', why: '하나는 두 가지 분자가 섞인 것입니다. 병 안의 분자를 하나씩 떠올려 보세요.' },
          { t: '라세미 혼합물은 두 물질로 나눌 수 있고, meso는 한 가지 물질이다', ok: true, why: '라세미 혼합물은 두 거울상의 회전이 서로 지워진 것이고, meso는 분자 자체가 카이랄이 아닙니다.' },
          { t: 'meso에는 입체중심이 없다', why: 'meso에도 R인 탄소와 S인 탄소가 하나씩 있습니다.' },
        ] },
      ],
    },
    {
      id: '5-7', title: '두 이름표', goal: 'R/S와 E/Z를 한 분자에서 함께 맞춘다', boss: true,
      steps: [
        { kind: 'read', title: '같은 규칙, 두 자리', body: '한 분자에 입체중심과 이중결합이 함께 있으면 이름표도 둘입니다. 둘 다 같은 순위 규칙을 씁니다. 이중결합으로 이어진 탄소는 두 번 세므로, CH=CH의 첫 탄소에는 (C, C, H)가 붙은 셈입니다.', grade: 'rule' },
        { kind: 'do', type: 'transform', text: '(Z)-2-펜텐(CH₃CH=CHCH₂CH₃)을 (R,E)-3-펜텐-2-올, 곧 CH₃CH(OH)CH=CHCH₃로 바꾸세요. 입체중심은 R, 이중결합은 E여야 합니다.', start: { smiles: 'CC=CCC', ez: 'Z' }, tools: ['O', 'flip', 'bond', 'erase'], goal: { check: 'build', smiles: 'CC(O)C=CC', rs: 'R', ez: 'E' }, labels: true, relax: true, hint: '뒤집기 도구로 이중결합부터 E로 바꾸세요. 그다음 이중결합 옆 CH₂의 수소 하나에 O를 붙이세요. 1→2→3이 반시계 방향이면 4번 수소의 자리를 봐 두고 OH를 지운 뒤, 그 수소를 O로 바꾸세요.', feedback: '입체중심의 번호는 OH(1), CH=CH(2), CH₃(3), H(4)이고 1→2→3이 시계 방향이라 R입니다. 이중결합에서는 두 탄소 가지가 각각 H를 이기고, 서로 반대편에 있으므로 E입니다.', grade: 'rule', wrong: [{ smiles: 'CC(O)C=CC', rs: 'R', ez: 'Z', say: '입체중심은 R로 맞습니다. 하지만 이중결합의 두 탄소 가지가 같은 편에 있는 Z입니다. 이중결합을 뒤집어 보세요.' }, { smiles: 'CC(O)C=CC', rs: 'S', ez: 'E', say: '이중결합은 E로 맞습니다. 하지만 1→2→3이 반시계 방향인 S입니다. 4번 수소의 자리를 봐 두고 OH를 지운 뒤, 그 수소를 O로 바꾸세요.' }, { smiles: 'CC(O)C=CC', rs: 'S', ez: 'Z', say: '연결은 맞지만 두 이름표가 모두 반대인 S, Z입니다. 이중결합을 뒤집으세요. 그다음 4번 수소의 자리를 봐 두고 OH를 지운 뒤, 그 수소를 O로 바꾸세요.' }] },
        { kind: 'quiz', q: '3-펜텐-2-올(CH₃CH(OH)CH=CHCH₃)의 입체 이성질체는 모두 몇 가지일까요?', options: [
          { t: '2가지', why: '이름표 하나만 셌습니다. R/S와 E/Z를 따로 고를 수 있습니다.' },
          { t: '3가지', why: 'meso처럼 겹치는 짝이 있을 때의 수입니다. 이 분자의 입체중심은 하나뿐입니다.' },
          { t: '4가지', ok: true, why: 'R/S 두 가지와 E/Z 두 가지를 짝지으면 2 × 2 = 4입니다.' },
        ] },
      ],
    },
  ],
};
