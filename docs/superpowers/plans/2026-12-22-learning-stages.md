# 학습 스테이지 Implementation Plan (v2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 짧은 설명을 읽고 → 3D 분자를 직접 조립하고 → 그 결과에 대한 피드백을 받는 유기화학 스테이지 70여 개(월드 11개)를 게임처럼 깨 나가게 한다.

**Architecture:** 콘텐츠는 월드별 순수 데이터 파일이고, 목표 분자는 SMILES로 적는다. `stage-chem.js`가 SMILES 읽기·조립 연산·구조 비교·오답 진단을, `stage-engine.js`가 목표 판정·별·잠금을, `stage-ui.js`가 화면을 맡는다. `app.js`는 `initStages(host)`로 뷰어만 빌려준다.

**Tech Stack:** Vanilla ES modules, 3Dmol.js 3.0.0(기존 CDN), 기존 UFF·CIP 엔진, `node --test`, localStorage.

## Global Constraints

- 새 npm 의존성·빌드 단계 금지. Node 22에서 `node --test`가 모두 통과한다. 시작 기준선은 212 pass / 0 fail.
- **데스크톱 전용.** 720px 이하에서는 진입 버튼을 보이지 않는다(기존 헤더 규칙이 이미 숨긴다). 터치 대응·모바일 배치를 만들지 않고, 기존 모바일 자유 조립 코드도 건드리지 않는다.
- 모든 스테이지의 순서는 **설명(read) → 조립(do) → 결과 피드백**이다. 첫 단계는 반드시 `read`다. 사전 예측 문제는 없다. `quiz`는 선택이며 `do` 뒤에만 온다.
- 결과는 학습자가 `결과 확인`을 눌렀을 때 판정한다. 맞으면 왜 맞는지, 틀리면 **무엇이 다른지**를 알려 준다. "틀렸습니다"만 말하지 않는다. 틀려도 이어서 고칠 수 있고 기회 제한은 없다.
- UI 문구·주석은 한국어. 콘텐츠는 자체 집필한다.
- 설명 카드는 본문 3문장, 한국어 180자 이내(화학식 포함). 피드백은 3문장 이내.
- 설명·피드백에는 근거 배지: `rule` 정답 규칙 · `model` 정성 모델 · `fact` 문헌값. UFF 에너지 수치를 사실로 표시하지 않는다. 확신할 수 없는 수치는 쓰지 않는다.
- 화학 용어는 `메테인·에테인·프로페인·뷰테인·에틸렌` 표기를 쓰고, 필요하면 영문을 병기한다.
- 고교/대학 구분 없음. 기초/심화 모드와 독립.
- `prefers-reduced-motion` 존중, 키보드와 목록 버튼만으로도 풀 수 있어야 한다.
- 스테이지는 사용자가 조립하던 분자(`molcraft:last`)를 덮어쓰지 않는다.
- 기존 파일은 필요한 줄만 고친다. 요청받지 않은 리팩터링 금지.

## 데이터 형식 (모든 태스크 공통 계약)

```js
// src/stages/w01-shape.js — 함수 없이 데이터만
export default {
  id: 'w1', title: '분자의 모양',
  stages: [{
    id: '1-1', title: '네 개의 손', goal: '탄소가 결합 네 개를 정사면체로 펼치는 것을 본다', boss: false, level: 1,
    steps: [
      { kind: 'read', title: '탄소의 손은 네 개', body: '…', grade: 'rule' },
      { kind: 'do', type: 'build', text: '탄소에 수소 4개를 붙이세요.', start: { atom: 'C' }, tools: ['H'],
        goal: { check: 'build', smiles: 'C' }, readout: 'domains', hint: '…', feedback: '…', grade: 'rule',
        wrong: [{ smiles: 'CC', say: '…' }] },
      { kind: 'quiz', q: '…', options: [{ t: '…', ok: true, why: '…' }, { t: '…', why: '…' }] },
    ],
  }],
};
```

- `start`: `{ atom: 'C' }`(수소 없는 원자 하나) | `{ smiles: 'CCO' }` | `{ preset: 'cyclohexane_chair' }`. 선택 항목 `rs`, `ez`로 시작 입체 배열을 지정한다. 생략하면 직전 `do`의 분자를 이어 쓴다.
- `tools`: 원소 기호, `'bond'`(결합 만들기·차수 올리기), `'erase'`, `'flip'`(고리 밖 C=C의 E/Z 뒤집기), `'+'`, `'-'`, 고리 조각 `'benzene' | 'cyclohexane'`.
- `type`: `build` 조립 · `transform` 변환 · `collect` 수집 · `riddle` 추리 · `pick` 찾기 · `torsion` 회전 · `mirror` 겹치기. 화면의 미션 배지다.
- `goal.check`:
  - `build { smiles, rs?, ez? }` — `rs`/`ez`는 정렬한 배열을 쉼표로 잇고 허용안을 `|`로 나눈다: `'R'`, `'R,R|S,S'`, `'E'`.
  - `collect { items: [{ smiles, rs?, ez?, name }] }` — 모두 찾을 때까지 하나씩 제출한다.
  - `pick { atoms: [번호…] }` — 시작 SMILES의 무거운 원자 번호. 하나를 고르면 정답. 그 원자에 붙은 H를 골라도 정답이다.
  - `dihedral { atoms, target, tol, mirror? }`, `overlap { min }`, `sweep { angles }`, `pickRing { kind }`, `ringSubstituent { element, kind, smiles? }`(`smiles`가 있으면 분자 전체의 구조도 비교한다).
- 보조 필드: `torsion { atoms, curve?, compare? }`, `mirror { center, axis }`, `labels: true`(CIP 순위), `relax: true`, `clues: ['ir','nmr','formula']`(목표 분자의 단서를 기존 분광 함수로 계산해 보여 줌), `readout: 'domains'|'formula'|'rs'|'ez'|'bond'|'ringPick'|'ringMethyl'|'spectrum'`.
- `extraClues: ['…']`: 계산할 수 없는 단서(화학적 이동, 카복실산의 O–H 띠)를 직접 적는다. `clues`와 함께만 쓴다.
- `level: 1~4`(스테이지): 난이도 단계. 월드의 모든 스테이지에 두거나 하나도 두지 않는다. 없으면 단계 규칙이 적용되지 않는다.
- `hint`: 문장 하나 또는 문장 배열. 배열은 누를 때마다 하나씩 보이고, 3단계 이상 조립 문제는 2개(방향 → 방법)다.
- `formulaGiven: true`: 2단계 이상 조립 문제인데 분자식이 조건이라 문제에 적는 경우에 표시한다.
- `relax: true`: 조작할 때마다 UFF로 구조를 완화한다.
- `period`: `dihedral`에서 이 각도(도)마다 되풀이되는 배치를 모두 정답으로 받는다(에테인은 120).
- `pick`의 `wrong`: `[{ atoms: [번호…], say }]`로 정답이 아닌 무거운 원자를 빠짐없이 다룬다.
- SMILES는 케쿨레 표기만 쓴다(`C1=CC=CC=C1`). 소문자 방향족과 `@`, `/`, `\` 표기는 지원하지 않는다.

정답 조작 기록은 배포 파일이 아니라 `test/solutions/w01.js`에 둔다. 키는 `스테이지ID/단계번호`, 값은 연산 배열이다. `collect`는 항목별 배열의 배열이다(항목마다 시작 분자에서 다시 시작).

```js
export default { '1-1/1': [['H', 0], ['H', 0], ['H', 0], ['H', 0]] };
// [도구, 원자] · ['bond', i, j] · 회전 ['torsion', 각도] · 거울 ['mirror', 각도, …] · 찾기 ['pick', 원자]
```

## 월드와 스테이지

표의 분자와 개념은 요구 사항이다. 문장은 구현자가 쓴다. `→`는 변환, `+`는 수집, `*`는 보스.

**W1 분자의 모양** (ch01) `w01-shape.js`
| ID | 제목 | 미션 | 개념 |
|---|---|---|---|
| 1-1 | 네 개의 손 | 맨 C에서 `C` | 정사면체, sp³ |
| 1-2 | 보이지 않는 손님 | 맨 O에서 `O`, 맨 N에서 `N` | 비공유 전자쌍 |
| 1-3 | 납작해지는 탄소 | `CC`→`C=C`, `CC`→`C#C` | sp², sp, 결합 길이 |
| 1-4 | 산소와 질소의 다중 결합 | `CO`→`C=O`, `CN`→`C#N` | 카보닐, 나이트릴의 모양 |
| 1-5 | 전하를 띤 원자 | `N`→`[NH4+]`, `O`→`[OH3+]` | 형식전하 |
| 1-6* | 같은 재료, 다른 분자 | C₂H₆O 수집 `CCO`+`COC` | 구조 이성질체 |

**W2 알케인과 배좌** (ch02) `w02-alkanes.js`
| 2-1 | 사슬과 가지 | C₄H₁₀ 수집 `CCCC`+`CC(C)C` | 골격 이성질체 |
|---|---|---|---|
| 2-2 | 다섯 탄소의 세 얼굴 | C₅H₁₂ 수집 `CCCCC`+`CCC(C)C`+`CC(C)(C)C` | 가지와 끓는점 |
| 2-3 | 엇갈림과 가려짐 | 에테인 회전 0°, ±60° (curve ethane) | 비틀림 스트레인 |
| 2-4 | 메틸끼리 부딪힐 때 | 뷰테인 회전 0°, ±65°, 180° (curve butane) | gauche/anti |
| 2-5 | 고리를 닫다 | `CCC`→`C1CC1`, `CCCCC`→`C1CCCC1` | 각 스트레인 |
| 2-6 | 의자의 두 자리 | chair에서 axial·equatorial 고르기 | 의자형 |
| 2-7* | 편한 자리 고르기 | chair에 CH₃를 equatorial로 | 1,3-diaxial |

**W3 알켄과 알카인** (ch03) `w03-alkenes.js`
| 3-1 | 돌지 않는 결합 | 에틸렌 90°로 비틀고 0°로 복귀 (curve ethylene, compare ethane) | π 결합 회전 장벽 |
|---|---|---|---|
| 3-2 | 같은 편, 다른 편 | `C=C`→`ClC=CCl` Z, E | E/Z |
| 3-3 | 수소를 더하다 | `C=CC`→`CCC` | 불포화도, 수소 첨가 |
| 3-4 | 수소는 어디로 | `CC=C`→2-브로모프로페인 `CC(Br)C`; 오답 `CCCBr` 안내 | 마르코브니코프 |
| 3-5 | 반만 더하기 | `CC#CC`→`CC=CC` Z | 린들라 수소화 syn |
| 3-6 | 안정한 알켄 | `C=CCC`→`CC=CC` E | 치환도와 안정성 |
| 3-7* | C₄H₈ 알켄 모두 찾기 | 수집 `C=CCC`+`CC=CC`(E)+`CC=CC`(Z)+`C=C(C)C` | 종합 |

**W4 방향족** (ch04, ch13) `w04-aromatic.js`
| 4-1 | 벤젠 만들기 | chair→`C1=CC=CC=C1` | 비편재화, 같은 결합 길이 |
|---|---|---|---|
| 4-2 | 더하지 않고 바꾼다 | 벤젠→`BrC1=CC=CC=C1` | 친전자성 치환 |
| 4-3 | 오쏘·메타·파라 | 다이클로로벤젠 3종 수집 | 위치 이성질체 |
| 4-4 | 자리를 정해 주는 손님 | 페놀→p-브로모페놀 `OC1=CC=C(Br)C=C1`(o- 오답 아님을 피드백으로 구분), 나이트로벤젠 `O=[N+]([O-])C1=CC=CC=C1`→m-브로모 | 지향성 |
| 4-5 | 질소의 두 얼굴 | 이미다졸 `C1=CN=CN1`에서 염기성 N(2번) 찾기; 피롤 `C1=CNC=C1`→피롤 N은 왜 다른지 | 헤테로방향족 |
| 4-6* | 세 번의 치환 | 페놀→`OC1=C(Br)C=C(Br)C=C1Br` | 종합 |

**W5 왼손과 오른손** (ch05) `w05-stereo.js`
| 5-1 | 거울 속의 분자 | CH₂FCl 거울상 겹치기, CHFClBr 한 바퀴 | 카이랄 |
|---|---|---|---|
| 5-2 | 이름표 R과 S | `C`→`FC(Cl)Br` R, S | CIP |
| 5-3 | 동점이면 더 멀리 | `CCCC`→`CCC(C)O` R, S | CIP 동점 |
| 5-4 | 입체중심 찾기 | `CC(O)CC`·`CC(N)C(=O)O`에서 입체중심 고르기 | 입체중심 |
| 5-5 | 생명의 왼손 | `CCC(=O)O`→`CC(N)C(=O)O` S | L-아미노산 |
| 5-6 | 거울이 안에 있다 | 2,3-다이브로모뷰테인 `CC(Br)C(C)Br` 수집 `R,R`+`S,S`+`R,S`(meso) | meso |
| 5-7* | 두 이름표 | `CC(O)C=CC` R 이고 E | 종합 |

**W6 치환과 제거** (ch06) `w06-substitution.js`
| 6-1 | 공격받는 탄소 | `CCBr`에서 δ+ 탄소 찾기 | 이탈기, 친전자체 |
|---|---|---|---|
| 6-2 | 자리 바꾸기 | `CBr`→`CO`, `CCBr`→`CCC#N` | S_N2 |
| 6-3 | 우산이 뒤집힌다 | (R)-`CCC(C)Br`→(S)-`CCC(C)O` | 배열 반전 |
| 6-4 | 앞뒤 어디서나 | `CCCC(C)(Br)CC`→`CCCC(C)(O)CC` R과 S 수집 | S_N1 라세미화 |
| 6-5 | 등을 맞대야 떠난다 | `CCBr` H–C–C–Br 180° → `C=C` | E2 anti-periplanar |
| 6-6 | 더 안정한 알켄으로 | `CCC(C)Br`→`CC=CC` E; 오답 `C=CCC` 안내 | 자이체프 |
| 6-7* | 붐비면 제거 | `CC(C)(C)Br`→`C=C(C)C`; 오답 `CC(C)(C)O` 안내(강한 염기 조건을 문제에 명시) | 기질에 따른 경쟁 |

**W7 알코올·에터·싸이올** (ch07, ch08) `w07-alcohols.js`
| 7-1 | 1차·2차·3차 | C₄H₁₀O 알코올 4종 수집 | 분류 |
|---|---|---|---|
| 7-2 | 산화의 계단 | `CCO`→`CC=O`→`CC(=O)O` | 1차 알코올 산화 |
| 7-3 | 멈추는 산화 | `CC(C)O`→`CC(=O)C` | 2차 알코올 산화 |
| 7-4 | 양성자를 내놓다 | 페놀→`[O-]C1=CC=CC=C1` | 산성도와 공명 |
| 7-5 | 에터 잇기 | `CCO`→`CCOC` | 윌리엄슨 |
| 7-6 | 팽팽한 삼각형 | `C=C`→`C1CO1`, →`OCCO` | 에폭사이드 |
| 7-7 | 황의 다리 | `CS`→`CSSC` | 이황화 결합 |
| 7-8* | 반대편으로 열기 | `C1CCC2OC2C1`→`OC1CCCCC1O` `R,R|S,S` | anti 열림 |

**W8 알데하이드와 케톤** (ch09) `w08-carbonyl.js`
| 8-1 | 끝이냐 가운데냐 | C₃H₆O 카보닐 수집 `CCC=O`+`CC(=O)C` | 알데하이드/케톤 |
|---|---|---|---|
| 8-2 | 친핵체의 표적 | 아세톤에서 카보닐 C 찾기 → `CC(C)(O)C` | 첨가, 평면→사면체 |
| 8-3 | 환원 | `CC(=O)C`→`CC(O)C` | 수소화물 첨가 |
| 8-4 | 두 번 더하면 | `CC=O`→`CC(O)OC`→`CC(OC)OC` | 헤미아세탈·아세탈 |
| 8-5 | 자리를 옮기는 수소 | `CC(=O)C`→`C=C(O)C` | 케토-엔올 |
| 8-6* | 탄소를 잇다 | `CC=O`→`CC(O)CC=O` | 알돌 |

**W9 카복실산과 아민** (ch10, ch11) `w09-acids-amines.js`
| 9-1 | 산의 수소 | 아세트산에서 산성 H의 O 찾기 → `CC(=O)[O-]` | 카복실레이트 공명 |
|---|---|---|---|
| 9-2 | 에스터 만들기 | `CC(=O)O`→`CC(=O)OCC` | 에스터화 |
| 9-3 | 납작한 결합 | `CC(=O)O`→`CC(=O)NC` | 아마이드 평면성 |
| 9-4 | 아민의 등급 | C₃H₉N 수집 `CCCN`+`CC(C)N`+`CCNC`+`CN(C)C` | 1·2·3차 아민 |
| 9-5 | 양성자를 받다 | `CN`→`C[NH3+]` | 염기성 |
| 9-6 | 아스피린 | `OC(=O)C1=CC=CC=C1O`→`CC(=O)OC1=CC=CC=C1C(=O)O` | 아실화 |
| 9-7* | 파라세타몰 | `NC1=CC=C(O)C=C1`→`CC(=O)NC1=CC=C(O)C=C1`; 오답 O-아실화 안내 | 선택적 아실화 |

**W10 분광 탐정** (ch12) `w10-spectroscopy.js` — 모두 `riddle`. 분자식과 IR/NMR 단서만 준다.
| 10-1 | 신호가 하나뿐 | `CC(=O)C` (C₃H₆O) | 등가 수소 |
|---|---|---|---|
| 10-2 | 여섯과 하나 | `CC(O)C` (C₃H₈O) | n+1, 적분비 |
| 10-3 | 조용한 영역의 봉우리 | `CC#N` (C₂H₃N) | 2210–2260 cm⁻¹ |
| 10-4 | 넓은 O–H | `CC(=O)O` (C₂H₄O₂); 오답 `COC=O` 안내 | 카복실산 IR |
| 10-5 | 사중선과 삼중선 | `CC(=O)OCC` (C₄H₈O₂) | 에틸기 무늬 |
| 10-6* | 마지막 사건 | `CCC1=CC=CC=C1` (C₈H₁₀); 오답 자일렌 안내 | 종합 |

**W11 고분자와 생명의 분자** (ch14–18) `w11-life.js`
| 11-1 | 이어 붙이기 | `CC`→`CCCCCC`(에틸렌 세 단위) | 첨가 중합 |
|---|---|---|---|
| 11-2 | 꺾인 지방산 | `CCCCCCCC`→`CCCC=CCCC` Z | cis 꺾임과 녹는점 |
| 11-3 | 세 팔 글리세롤 | `OCC(O)CO`→`CC(=O)OCC(OC(=O)C)COC(=O)C` | 트라이글리세라이드 골격 |
| 11-4 | 사슬이 고리로 | `OCCCCC=O`→`OC1CCCCO1` | 당의 고리화(헤미아세탈) |
| 11-5 | 양쪽 전하 | `NCC(=O)O`→`[NH3+]CC(=O)[O-]` | 쯔비터이온 |
| 11-6 | 펩타이드 결합 | `NCC(=O)O`→`NCC(=O)NCC(=O)O` | 아마이드로 잇기 |
| 11-7 | 글자 하나 차이 | 유라실 `O=C1C=CNC(=O)N1`→티민 `O=C1C(C)=CNC(=O)N1`; 사이토신 `NC1=NC(=O)NC=C1`→유라실 | 핵염기, 탈아미노화 |
| 11-8* | 카이랄 다이펩타이드 | `NCC(=O)O`→`NCC(=O)NC(C)C(=O)O` S | 종합 |

합계 75개. 잠금: 월드 안에서는 순서대로 열리고, 다음 월드는 앞 월드에서 4개를 깨면 열린다. 별: 틀린 제출·틀린 퀴즈·힌트 합계 0회 → 3, 1–2회 → 2, 3회 이상 → 1.

---

### Task 1: 조립 화학 엔진 `stage-chem.js`

**Files:** Create `src/stage-chem.js`, `test/stage-chem.test.js`

**Interfaces — Produces:**
- `parseSmiles(s) → { atoms: [{ el, charge }], bonds: [{ i, j, order }] }` — 무거운 원자만. 유기 원소 부분집합과 `[NH4+]` 같은 대괄호 원자, `= #`, 가지, 한 자리 고리 번호. 지원하지 않는 문자는 `Error`.
- `fromSmiles(s) → mol` — 수소까지 채운 완화된 3D 분자. **무거운 원자의 번호는 SMILES 순서와 같고** 수소는 그 뒤다. 케쿨레 방향족은 `aromatize`를 거친다.
- `applyOp(mol, tool, i, j) → { ok: true } | { ok: false, reason: string }` — 제자리 변경. 실패하면 mol을 바꾸지 않는다. `reason`은 학습자에게 보일 한국어 문장.
  - 원소: H를 누르면 그 자리를 치환(자리 방향 유지), 무거운 원자를 누르면 빈 자리에 붙이고, 빈 자리가 없으면 그 원자의 H 하나를 치환. `H`는 빈 자리에만 붙는다.
  - `bond`: 결합된 두 원자면 차수를 1→2→3→1로 바꾸며 양 끝 H를 떼거나 채운다(3차가 불가능하면 1로). 결합이 없으면 양쪽 H를 하나씩 떼고 단일결합으로 잇는다. 방향족 결합은 거절.
  - `flip`: 결합된 두 원자가 고리 밖 C=C일 때 한쪽 끝을 180° 돌려 E와 Z를 바꾼다. 그 외 결합은 이유와 함께 거절.
  - `erase`: 무거운 원자와 떨어져 나간 가지를 지우고 빈 자리를 H로 채운다. 마지막 무거운 원자는 거절.
  - `+` / `-`: 형식전하를 ±1(범위 −1…+1) 바꾸고 `chargeValenceCap`에 맞춰 H를 조정.
  - 고리 조각: H 하나를 `RING_TEMPLATES` 조각으로 치환.
  - `bond`·고리 조각 뒤에는 `minimize`로 모양을 정돈한다. 이미 있던 입체중심의 R/S가 바뀌면 안 된다.
- `sameMolecule(mol, smiles) → boolean` — 원소·전하·H 수·연결·결합 차수의 그래프 동형 비교. 방향족은 1.5차든 케쿨레든 같게 본다.
- `stereoMatches(mol, { rs, ez }) → boolean`
- `setStereo(mol, { rs, ez }) → mol` — 시작 분자의 배열을 첫 번째 허용안으로 맞춘다.
- `diagnose(mol, goal) → string` — 첫 번째로 다른 점을 한국어로: 원자 수(“산소가 1개 부족합니다”) → 전하 → H 수/결합 차수 → 연결 순서 → R/S·E/Z(“연결은 맞지만 지금 배열은 S입니다”).

- [ ] Step 1: 실패하는 테스트를 쓴다. 최소 범위:
  - 위 월드 표의 **모든 SMILES**가 `fromSmiles` 후 `sameMolecule`이 참이고, 모든 결합 길이가 0.9–2.2 Å이며, 결합하지 않은 무거운 원자 사이가 1.9 Å보다 멀다(삼·사원 고리와 융합 고리의 1,3 관계는 제외).
  - `CCO`와 `COC`, 케쿨레 두 표기의 벤젠, o/m/p 이성질체, `CC(=O)O`와 `CC(=O)[O-]`를 옳게 구별한다.
  - 도구별 성공·거절, 거절 시 mol 불변, `[['bond',0,1],['bond',0,1]]`로 에테인→아세틸렌, 프로페인→사이클로프로페인, `N`에 `+`→NH₄⁺.
  - (R)-2-브로모뷰테인에 무관한 자리 `bond`/고리 조각을 써도 R 유지.
  - `diagnose` 각 단계.
- [ ] Step 2: `node --test test/stage-chem.test.js` → FAIL(모듈 없음)
- [ ] Step 3: 구현(기존 `snap.js`의 `substituteHydrogen·syncHydrogens·cycleBondOrder`, `model.js`의 `pruneAtom·aromatize`, `presets.js`의 `insertRingTemplate`, `uff.js`의 `minimize`, `learning.js`의 `stereochemicalAssignments` 재사용)
- [ ] Step 4: `node --test` 전체 통과
- [ ] Step 5: 커밋 `feat: 스테이지 조립 화학 엔진 추가`

### Task 2: 판정 엔진과 월드 1–2

**Files:** Create `src/stage-engine.js`, `src/stages/index.js`, `src/stages/w01-shape.js`, `src/stages/w02-alkanes.js`, `test/stage-engine.test.js`, `test/stages.test.js`, `test/solutions/w01.js`, `test/solutions/w02.js`

**Interfaces — Consumes:** Task 1 전체. **Produces:**
- `loadStart(start) → mol`, `evaluate(step, ctx) → { ok, found?, message }` — `ctx = { mol, selection, visited, companion, found: string[] }`. 실패하면 `wrong` 목록 → `diagnose` → 검사별 안내 순으로 `message`를 정한다. `collect`는 새로 찾은 항목의 `name`을 `found`로 돌려주고, 이미 찾은 것이면 그렇다고 말한다.
- `cluesFor(step) → string[]`(분자식, IR, ¹H NMR 단서), `resultFacts(mol) → string[]`(분자식, 불포화도, 작용기, 중심 원자의 결합각 등 측정값 최대 4개)
- 시제품과 같은 이름의 `mirrorOverlay, overlapCount, orientAway, cipLabels, starsFor, PROGRESS_KEY, emptyProgress, parseProgress, recordStage, nextStage`, 그리고 `isUnlocked(worlds, progress, id)`(위 잠금 규칙)
- `src/stages/index.js`: `WORLDS`, `STAGES`(월드 정보 `world` 포함), `CURVES`
- `test/stages.test.js`는 `WORLDS`와 `test/solutions/*.js`를 모두 읽어 다음을 검사한다. 월드가 늘어도 고칠 필요가 없어야 한다: ID 중복 없음; 첫 단계가 `read`; 글자 수 제한; `do`마다 `feedback`·`hint`·`grade`; `quiz` 정답 하나와 모든 보기의 `why`; 시작 상태는 정답이 아님; **정답 조작 기록을 `applyOp`로 재생하면 통과**; 기록이 `tools` 안의 도구만 사용; `wrong`의 SMILES는 정답이 아님; 곡선이 엔진과 일치(시제품 테스트).

- [ ] Step 1: 실패하는 테스트 → Step 2: 실패 확인 → Step 3: 엔진과 월드 1–2 구현 → Step 4: `node --test` 통과 → Step 5: 커밋 `feat: 스테이지 판정 엔진과 월드 1-2 추가`

### Task 3: 화면과 앱 연결

**Files:** Create `src/stage-ui.js`, `src/stages.css`, `scripts/verify-stages.cjs`, `test/stage-ui.test.js`. Modify `src/app.js`, `index.html`, `service-worker.js`

**Interfaces — Consumes:** Task 1·2. **Produces:** `initStages(host)`; `node scripts/verify-stages.cjs [월드ID…] [--shots 폴더]`

- 지도(`<dialog>`): 월드별 칸, 잠김/열림/별, 보스 모양 구분, 총 별, 정복 배지. 75칸이므로 월드는 접히고 현재 월드만 펼쳐진다(`<details>`).
- 플레이어: `read`는 설명 카드와 `조립하러 가기`. `do`는 미션 배지·지시·도구 칩·실행 취소·처음부터·힌트·`결과 확인`. 설명은 조립 중에도 `설명 다시 보기`로 펼친다.
- `결과 확인` 뒤 결과 카드: 성공이면 `feedback`·근거 배지·`resultFacts`·`계속`; 실패면 무엇이 다른지와 `고쳐 보기`(현재 분자 유지). `collect`는 찾은 이름 목록과 `n/m`, 새로 찾으면 시작 분자로 돌아간다. `riddle`은 단서 목록을 보인다.
- 3D 클릭: 스테이지에서는 `viewerEl` 클릭 핸들러 맨 앞에서 가로채 `applyOp`로 보낸다. 5px 넘게 끈 것은 회전이므로 조립하지 않는다. `bond` 도구는 결합 하나 또는 원자 두 개를 차례로 누른다. 첫 원자는 강조하고, 마우스를 올린 원자도 강조한다. 거절 사유는 플레이어에 문장으로 보인다. 자유 조립용 원소 단축키·삭제·복제·우클릭은 스테이지에서 막고 카메라 키와 Ctrl+Z만 둔다.
- 목록 대안: `목록에서 고르기`에 원자 버튼(`data-atom`). `bond`는 원자 버튼 두 번.
- 완료 화면: 별, `해낸 것`, 다시 풀기, 다음 스테이지. 보스를 깨 월드를 모두 마치면 "월드 정복".
- 세션 보호: 진입 시 즉시 저장하고 복원용으로 보관, 스테이지 중 `saveLocal`은 쓰지 않음, 나가면 분자·원소·2D 상태 외 화면을 되돌림(시제품 `app.diff`).
- 서비스 워커: 새 파일과 **월드 11개 파일 전부**를 캐시하고 버전을 v4로. 아직 없는 월드 파일은 해당 태스크에서 목록에 더한다.
- `verify-stages.cjs`(Playwright 전역 설치 사용, CI에서 돌리지 않음): 1280×800에서 `test/solutions`를 실제 화면 조작으로 재생한다. 각 스테이지 첫 원자 조작은 **실제 마우스 클릭**으로, 나머지는 목록 버튼으로 한다. 첫 `do`에서는 빈 제출이 실패 카드를 띄우는지도 확인한다. 콘솔 오류 0, 진입 전 분자 복원, 390px에서 진입 버튼 숨김을 확인한다. 월드별로 나눠 실행할 수 있고 월드 하나가 1분 안에 끝나야 한다.

- [ ] Step 1: `test/stage-ui.test.js`(마크업 id, 저장 보호, 단축키 차단, `src/stages/`의 모든 파일이 서비스 워커 목록에 있는지) 실패 확인 → Step 2: 구현 → Step 3: `node --test`와 `node scripts/verify-stages.cjs w1 w2` 통과 → Step 4: 스크린샷을 직접 보고 레이아웃·다크 테마 결함 수정 → Step 5: 커밋 `feat: 스테이지 지도와 플레이어 연결`

### Task 4: 월드 3·4·5 콘텐츠

**Files:** Create `src/stages/w03-alkenes.js`, `w04-aromatic.js`, `w05-stereo.js`, `test/solutions/w03.js`, `w04.js`, `w05.js`. Modify `src/stages/index.js`, `service-worker.js`

- [ ] Step 1: 관련 KB 노트(ch03, ch04, ch05, ch13)를 읽고 사실을 확인한다 → Step 2: 정답 기록을 먼저 쓰고 테스트 실패 확인 → Step 3: 콘텐츠 작성. 흔한 오답은 `wrong`에 이유와 함께 넣는다 → Step 4: `node --test`, `node scripts/verify-stages.cjs w3 w4 w5` 통과 → Step 5: 커밋 `feat: 스테이지 월드 3-5 추가`

### Task 5: 월드 6·7·8 콘텐츠

**Files:** Create `src/stages/w06-substitution.js`, `w07-alcohols.js`, `w08-carbonyl.js`, `test/solutions/w06.js`, `w07.js`, `w08.js`. Modify `src/stages/index.js`, `service-worker.js`

반응 스테이지는 "반응물 구조를 생성물 구조로 고치는" 활동이다. 시약과 조건을 지시문에 쓰고, 메커니즘을 계산한 것처럼 말하지 않는다(`model` 또는 `rule`).

- [ ] Step 1: KB 노트(ch06–ch09) 확인 → Step 2: 정답 기록과 실패 확인 → Step 3: 콘텐츠 → Step 4: `node --test`, `node scripts/verify-stages.cjs w6 w7 w8` 통과 → Step 5: 커밋 `feat: 스테이지 월드 6-8 추가`

### Task 6: 월드 9·10·11 콘텐츠

**Files:** Create `src/stages/w09-acids-amines.js`, `w10-spectroscopy.js`, `w11-life.js`, `test/solutions/w09.js`, `w10.js`, `w11.js`. Modify `src/stages/index.js`, `service-worker.js`

- [ ] Step 1: KB 노트(ch10–ch12, ch14–ch18) 확인 → Step 2: 정답 기록과 실패 확인 → Step 3: 콘텐츠. `riddle`의 단서만으로 답이 하나로 정해지는지 확인 → Step 4: `node --test`, `node scripts/verify-stages.cjs w9 w10 w11` 통과 → Step 5: 커밋 `feat: 스테이지 월드 9-11 추가`

### Task 7: 전체 검증과 문서

**Files:** Modify `README.md`(`## 조작법` 앞에 `## 학습 스테이지` 절: 여는 법, 흐름, 콘텐츠 추가법, 검증 명령, 데스크톱 전용, 진행도는 기기 저장)

- [ ] Step 1: 11개 월드 전체 `verify-stages` 통과 → Step 2: 월드별 스크린샷 확인 → Step 3: README → Step 4: `node --test` → Step 5: 커밋 `docs: 학습 스테이지 사용법 추가`

## 알려진 한계

- 별과 진행도는 이 기기의 브라우저에만 남는다. 답은 소스에서 볼 수 있으므로 평가용이 아니다.
- 콘텐츠는 자동 테스트와 KB 대조를 거치지만, 출시 전에 유기화학 전공자의 검수가 필요하다.
- 기존 심화 모드 비틀림 스캔의 에너지 순서 오류와 모바일 자유 조립의 후보 목록 문제는 이 계획의 범위 밖이다.
