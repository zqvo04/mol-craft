# 스테이지 화면 통일·난이도 상향 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 스테이지 화면을 기본 조립 화면과 같게 만들고, 난이도 4단계를 넣고, 월드 1~3을 재작성한다.

**Architecture:** 기본 화면의 헤더·도구 막대 DOM은 건드리지 않고, 같은 격자 칸에 같은 모양의 스테이지용 묶음(`#stage-header`, `#stage-toolbar`, `#stage-toolhint`)을 둔다. 조립 규칙은 `stage-chem.applyOp` 하나만 쓴다. 난이도는 스테이지 데이터의 `level` 하나로 정하고, 피드백 양은 순수 함수 `evaluate`가 결정한다.

**Tech Stack:** 바닐라 ES 모듈, 3Dmol.js(동봉), `node --test`, 전역 Playwright(Chromium).

**Spec:** `docs/superpowers/specs/2026-12-23-stage-difficulty-design.md`

## Global Constraints

- 런타임·개발 의존성을 추가하지 않는다. `package.json`은 바꾸지 않는다.
- 기본 화면(스테이지 밖)의 동작과 모양은 바뀌지 않는다.
- 진행 기록 키 `molcraft:progress`, 형식 `{ v: 1, stages }`, 스테이지 ID·순서, `starsFor`는 그대로다.
- 잠금을 만들지 않는다. 스테이지 조립은 데스크톱 전용이다.
- `level`이 없는 스테이지(월드 4~11)는 문제·피드백·지도 모두 지금처럼 동작한다.
- 화면 글자는 한국어. 13px 이상, 대비 4.5:1 이상(`verify-ui.cjs` 기준). 색은 `index.html`의 토큰을 쓴다.
- 콘텐츠 문자열에 `< > " &`를 쓰지 않는다. 설명 본문 180자·3문장 이내, 피드백 3문장 이내.
- 최소한의 코드, 관련 없는 정리 금지(CLAUDE.md). 주변 주석 문체(한국어, 이유 위주)를 따른다.
- 커밋 메시지는 한국어 `feat:`/`fix:`/`test:`/`docs:` 형식이고 끝에 다음 두 줄을 붙인다.
  `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
  `Claude-Session: https://claude.ai/code/session_017Ge455dWY5mc9gNhsoqGSw`
- 푸시하지 않는다(진행자가 한다). 브라우저 검사는 `NODE_PATH=$(npm root -g)`로 돌리고, `verify-stages`는 월드를 나눠 동시에 돌린다.

## Review Focus

1. 두 원자를 고른 뒤 조립 도구로 바꾸거나 되돌리기를 누름 → 남은 선택이 엉뚱한 원자에 적용되지 않는다. (Task 1)
2. 미리보기가 떠 있을 때 단계가 끝나거나 나가기를 누름 → 기본 화면에 미리보기 흔적이 남지 않는다. (Task 1)
3. 같은 오답을 여러 번 제출 → 더 자세한 피드백으로 넘어가지 않고 실수도 늘지 않는다. (Task 3)
4. 4단계에서 고리를 끊거나 아무것도 고르지 않고 제출 → “맞지 않습니다” 대신 무엇을 해야 하는지 알려 준다. (Task 2)
5. 예전에 깬 스테이지가 재작성됨 → 별과 진행이 그대로다. (Task 3)

---

### Task 1: 화면 통일 (Opus)

**Files:**
- Modify: `index.html`, `src/stages.css`, `src/stage-ui.js`, `src/stage-view.js`, `src/app.js`(스테이지 host·키보드 부분만)
- Modify: `scripts/verify-stages.cjs`, `scripts/verify-ui.cjs`
- Test: `test/stage-ui.test.js`

**Interfaces:**
- Produces DOM: `#stage-header`(안에 `#stage-title`, `#stage-level`, `#stage-progress`, 테마 버튼, `#stage-leave`), `#stage-toolbar`(안에 `[data-mode="view|place|select"]`, `[data-tool]`, `#stage-selection`, `#stage-undo`), `#stage-toolhint`(안에 `#stage-note`), `#stage-player`(탭 `[data-stage-tab="mission|reads"]`, `#stage-body`, `#stage-reads`, `#stage-result`, `#stage-hint`, `#stage-reset`, `#stage-next`).
- `#stage-level`은 이 작업에서 `hidden`으로 두고 Task 3이 채운다.
- `host.preview(atoms, el)`: `atoms`가 비면 지운다. 원소면 `applyOp`을 복사본에 적용해 새 원자 자리에 반투명 구와 결합을 그린다.

**결정:**
- `body[data-stage="on"]`의 `grid-template` 재정의를 없앤다. 스테이지용 세 줄과 패널이 기본의 `#app-header`, `#toolbar`, `#toolhint`, `aside`와 같은 격자 칸을 차지한다. 겉모양 규칙은 기존 선택자에 `:is()`로 함께 건다.
- 도구 막대: 탐색·조립·선택, 조립 재료(이 단계의 `tools`에 있는 원소), 구조 단위(`benzene`·`cyclohexane`이 있을 때만), 되돌리기. `tools`에 해당 항목이 없으면 그 상태 버튼을 비활성으로 둔다.
- 선택 상태: 원자 클릭 = 그 원자만 선택, Shift+클릭 = 두 번째 원자 추가(최대 2), 결합 클릭 = 두 끝 원자 선택. 목록 버튼은 Shift 없이도 두 개까지 켜고 끈다.
- 선택 바(`#stage-selection`)의 버튼은 `tools`에 있고 지금 선택에 맞을 때만 보인다: 원자 1개 → `−`(`-`), `+`(`+`), `삭제`(`erase`). 원자 2개 → 떨어져 있으면 `결합 만들기`(`bond`), 이어져 있으면 `차수 바꾸기`(`bond`), 이중결합이면 `뒤집기`(`flip`)도. 이 버튼들은 `data-op`에 도구 이름을 갖는다.
- 단계의 첫 상태: 원소나 고리 도구가 있으면 조립(첫 원소), 아니면 선택. `pick` 단계는 선택 상태로 고정하고 나머지를 비활성으로 둔다. 읽기·퀴즈·회전·겹치기는 도구 막대 전체를 `inert`로 둔다.
- 원소·고리 도구에서 원자를 가리키면 미리보기(원소) 또는 지금의 노란 강조(고리). 도구 변경, 조작, 되돌리기, 단계 전환, 나가기, 뷰어 밖으로 나갈 때 지운다.
- 안내 줄: 기본 화면의 문구를 따르되 스테이지 규칙에 맞춘다. 거절 이유도 여기에 `.refused`로 보여 준다.
- 설명 탭: `readsFor` 카드. 퀴즈와 읽기 단계에서는 비활성. 새 단계로 넘어가면 미션 탭으로 돌아온다. ‘설명 다시 보기’ `<details>`는 없앤다.
- 키보드: 카메라, Ctrl+Z에 더해 숫자키 1~9(기본 화면의 원소 순서에서 이 단계에 허용된 원소만)와 Delete(`erase`가 허용되고 원자 1개 선택). 나머지는 계속 막는다.
- 엔진의 안내 문장이 ‘되돌리기’, ‘처음부터’라는 이름을 쓴다. 되돌리기 버튼은 아이콘이어도 접근 가능한 이름이 `되돌리기`여야 한다. `src/stages/*.js`의 힌트·문장 가운데 “결합 도구”, “뒤집기 도구”, “지우기 도구”처럼 옛 도구를 가리키는 말은 새 이름(차수 바꾸기, 결합 만들기, 뒤집기, 삭제)으로 고친다.

- [ ] **Step 1: 실패하는 검사 추가.** `verify-ui.cjs`에 1440px와 1024px에서: 기본 화면의 `#app-header`, `#toolbar`, `#toolhint`, `#viewer`, `aside`의 `getBoundingClientRect()`(x, y, width, height)와 스테이지 조립 단계의 `#stage-header`, `#stage-toolbar`, `#stage-toolhint`, `#viewer`, `#stage-player`가 각각 1px 이내로 같다. 읽기 → 조립 → 퀴즈로 넘어가도 뷰어 크기가 같다. 나가기 뒤 기본 화면 다섯 영역이 들어가기 전과 같다. 스테이지 화면도 라이트·다크 대비와 글자 크기 검사를 통과한다.
- [ ] **Step 2: 실행해 실패를 확인.** `NODE_PATH=$(npm root -g) node scripts/verify-ui.cjs` → `#stage-header` 없음으로 실패
- [ ] **Step 3: 구현.**
- [ ] **Step 4: `verify-stages.cjs`를 새 조작에 맞춘다.** `perform`이 원소·고리는 `[data-tool]`을 누르고 원자를, `bond`·`flip`·`erase`·`+`·`-`는 선택 상태에서 원자를 고른 뒤 `[data-op]`를 누른다. 스테이지마다 첫 조작은 지금처럼 진짜 마우스(두 원자면 Shift+클릭)로 한다. Review Focus 1·2를 검사로 더한다: 원자 둘을 고른 뒤 조립으로 바꾸고 한 번 누르면 조작이 한 번만 적용된다. 미리보기가 뜬 채 나가면 `viewer`에 스테이지 도형이 남지 않는다.
- [ ] **Step 5: `test/stage-ui.test.js`를 새 id와 규칙에 맞춘다.** 자유 조립 저장본을 덮어쓰지 않는다는 기존 검사는 유지한다.
- [ ] **Step 6: 전부 통과 확인.** `node --test`, `verify-ui.cjs`, `verify-startup.cjs`, `verify-stages.cjs`(월드 묶음 w1-3, w4-6, w7-9, w10-11을 동시에)
- [ ] **Step 7: 커밋** `feat: 스테이지 화면을 기본 조립 화면과 통일`

### Task 2: 단계별 피드백 엔진 (Sonnet)

**Files:**
- Modify: `src/stage-chem.js`(`diagnose`), `src/stage-engine.js`
- Test: `test/stage-chem.test.js`, `test/stage-engine.test.js`

**Interfaces:**
- Produces:
  - `difference(mol, goal) → null | { kind, text }` (`stage-chem.js`). `kind`는 `'element' | 'charge' | 'hydrogen' | 'bond' | 'link' | 'stereo'`. `diagnose(mol, goal)`는 `difference(mol, goal)?.text ?? ''`로 지금과 같은 문자열을 돌려준다.
  - `evaluate(step, ctx)`의 `ctx`에 선택 항목 `level`(1~4 또는 없음), `tries`(이 단계에서 지금까지 낸 서로 다른 오답 수, 기본 0)가 더해진다. 반환 형식은 그대로다.
  - `hintsOf(step) → string[]`: `step.hint`가 문자열이면 한 개짜리 배열.
  - `readoutFor(step, level) → string | undefined`: 1·2·없음 → `step.readout`, 3 → `step.tools ? 'formula' : undefined`, 4 → `undefined`.
  - `ringSubstituent` 목표에 선택 항목 `smiles`: 있으면 치환기 원자 수 제한 대신 분자 전체가 `sameMolecule`인지도 본다. 다르면 `diagnose` 문장을 쓴다.

**정확한 문장(KIND_TEXT):**
`element` 원소의 종류나 개수가 다릅니다. / `charge` 전하가 다릅니다. / `hydrogen` 수소의 수가 다릅니다. / `bond` 결합의 종류가 다릅니다. / `link` 원자가 이어진 순서가 다릅니다. / `stereo` 연결은 맞지만 입체 배열이 다릅니다.

**틀렸을 때의 문장:**

| 검사 | level 없음·1 | 2 | 3 | 4 |
|---|---|---|---|---|
| `build` | 지금과 같음 | tries 0: 종류 / 1 이상: 지금과 같음 | tries 0: 종류 / 1 이상: `wrong`의 say, 없으면 종류 | `아직 목표와 다릅니다. 문제의 조건을 처음부터 하나씩 맞춰 보세요.` |
| `collect` | 지금과 같음 | tries 0: 분자식이 다르면 `분자식이 조건과 다릅니다.`, 같으면 `찾는 분자가 아닙니다.` / 1 이상: 지금과 같음 | tries 0: 2의 tries 0과 같음 / 1 이상: `wrong`의 say, 없으면 같음 | `찾는 분자가 아닙니다. 문제의 조건을 다시 보세요.` |
| 나머지 | 지금과 같음 | tries 0: `아직 조건에 맞지 않습니다.` / 1 이상: 지금과 같음 | 2와 같음 | `아직 조건에 맞지 않습니다.` |

- 사용법을 알려 주는 문장은 어느 단계에서나 그대로 보여 준다: 원자를 하나도 고르지 않았을 때의 안내, `RING_OPENED`. (`ringSubstituent`에 아직 아무것도 안 붙었을 때의 안내도 포함)
- `collect`의 새로 찾음은 3·4단계에서 `새로 찾았습니다: {이름}. 아직 더 있습니다.`, 이미 찾음은 `이미 찾은 분자입니다({이름}).`

- [ ] **Step 1: 실패하는 테스트.** 위 표의 칸마다 단언 하나씩, `difference`의 여섯 kind, `hintsOf`, `readoutFor`, `ringSubstituent.smiles`(CH₃만 붙이면 실패, equatorial tert-뷰틸은 통과, axial은 자리 안내), 사용법 문장이 4단계에서도 나오는지.
- [ ] **Step 2: `node --test test/stage-chem.test.js test/stage-engine.test.js` → 새 테스트만 실패**
- [ ] **Step 3: 구현**
- [ ] **Step 4: `node --test` 전체 통과(기존 테스트를 고치지 않는다)**
- [ ] **Step 5: 커밋** `feat: 난이도 단계별 스테이지 피드백`

### Task 3: 난이도 단계를 화면에 연결 (Sonnet)

**Files:**
- Modify: `src/stage-ui.js`, `src/stage-view.js`, `src/stage-map.js`, `src/stages.css`
- Test: `test/stage-ui.test.js`, `test/stage-engine.test.js`

**Interfaces:**
- Consumes: Task 1의 `#stage-level`, Task 2의 `evaluate` ctx·`hintsOf`·`readoutFor`.
- Produces: `levelDots(level) → string`(`stage-map.js`, 예: 3 → `●●●○`).

- [ ] **Step 1: 실패하는 테스트.** `levelDots(1..4)`. 진행 기록 `{v:1,stages:{'3-6':3}}`은 `parseProgress`를 거쳐도 그대로다.
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현.** `run.tries`는 단계마다 0에서 시작하고, 실수가 늘 때(같은 분자를 다시 내면 늘지 않음) 함께 는다. 수집에서 새 분자를 찾으면 0으로 돌아간다. 힌트 버튼은 누를 때마다 다음 힌트를 보태고(누를 때마다 실수 1), 남은 힌트가 없으면 비활성. 힌트가 둘이면 이름이 `힌트 1/2`, `힌트 2/2`. 수집의 `찾은 분자 n / m`은 3·4단계에서 `찾은 분자 n`. 헤더와 지도 노드에 점과 `aria-label` `난이도 n/4`. `level`이 없으면 모두 숨긴다. 지도에서는 이름 아래, 별·추천 줄 위에 둔다.
- [ ] **Step 4: `node --test`, `verify-ui.cjs`, `verify-stages.cjs w1 w2 w3` 통과**
- [ ] **Step 5: 커밋** `feat: 스테이지 난이도 표시와 단계별 힌트`

### Task 4: 콘텐츠 규칙 검사 (Sonnet)

**Files:**
- Modify: `test/stages.test.js`, `.github/workflows/test.yml`
- Create: `scripts/check-stage-depth.mjs`

**Interfaces:**
- Consumes: Task 2의 `evaluate`, `hintsOf`.
- Produces: 스테이지 `level`, 단계의 선택 항목 `formulaGiven: true`(분자식이 조건인 문제) 규칙. `node scripts/check-stage-depth.mjs [월드ID…]`는 위반이 있으면 종료 코드 1.

**규칙(`level`이 있는 월드에만):**
- 월드의 모든 스테이지에 `level`이 있거나 하나도 없다. 값은 1~4의 정수, 내려가지 않고 한 번에 최대 1 오른다.
- 배정이 명세 5절의 표와 같다(월드 1 `1 1 1 2 2 3`, 2 `1 1 2 2 2 3 3`, 3 `2 2 2 3 3 3 4`).
- 2단계 이상 조립 단계의 `text`에 `/C(?:[₂-₉]|H)/`가 없다(`formulaGiven` 제외).
- 3단계 이상 조립 단계는 `hintsOf(step).length === 2`. 나머지는 1개 이상.
- 정답이 다른 모든 보기보다 긴 퀴즈가 월드별로 34% 이하.
- 깊이: 3단계 이상 조립 단계(모으기는 항목마다)를 `step.tools`로 조작 2번 이하에 풀 수 없다. `applyOp`과 `evaluate`로 너비 우선 탐색하고, `step.relax`도 화면처럼 적용한다. 목표에 `rs`·`ez`가 없으면 같은 원자에 붙은 수소는 하나만 시도해 줄인다. 월드 1~3 전체가 60초 안에 끝난다.

- [ ] **Step 1: 규칙 검사를 순수 함수로 쓰고, 규칙을 어긴 가짜 월드로 각각 실패함을 단언하는 테스트를 더한다.** 깊이 탐색은 3-6의 지금 미션(1-뷰텐 → (E)-2-뷰텐)이 2번에 풀린다고 보고하고, 메테인 → 프로펜은 2번 이하로 풀 수 없다고 보고하는지 확인한다.
- [ ] **Step 2: 구현하고 `node --test` 통과.** 아직 `level`이 없으므로 실제 콘텐츠는 통과한다.
- [ ] **Step 3: CI의 node-test 작업에 깊이 검사 단계를 더한다.**
- [ ] **Step 4: 커밋** `test: 난이도 단계별 콘텐츠 규칙 검사`

### Task 5: 월드 1~3 재작성 (Opus)

**Files:**
- Modify: `src/stages/w01-shape.js`, `w02-alkanes.js`, `w03-alkenes.js`, 필요하면 `src/stage-sources.js`
- Modify: `test/solutions/w01.js`, `w02.js`, `w03.js`

**Interfaces:**
- Consumes: `level`, `hint: [방향, 방법]`, `formulaGiven`, `ringSubstituent.smiles`.

**결정:** 명세 5·6·8절이 요구사항이다. 추가로:
- 2단계는 방해 도구 1~2개, 3·4단계는 그 월드에서 지금까지 나온 도구를 모두 넣는다.
- 문제에 필요한 이름·규칙은 같은 스테이지의 설명에 있어야 한다. 설명이 정답 조작을 그대로 말하지 않는다.
- 3단계 이상 문제의 답이 하나로 정해지는지 확인한다. 다른 타당한 답이 있으면 조건을 고친다.
- 기존에 맞던 화학 내용과 출처를 지킨다. 새 사실은 `stage-sources.js`에 있는 자료나 확인한 OpenStax·PubChem 쪽을 근거로 하고, 확인하지 못한 사실은 쓰지 않고 보고한다.
- 퀴즈는 정답 길이 비율(월드별 34% 이하)을 맞추고, 문제가 바뀌어 답이 미리 드러나는 퀴즈는 바꾼다.

- [ ] **Step 1: `level`을 배정하고 `node --test`가 새 규칙 위반으로 실패함을 확인**
- [ ] **Step 2: 월드 1, 2, 3 순서로 재작성하고 정답 기록을 갱신**
- [ ] **Step 3: `node --test`, `node scripts/check-stage-depth.mjs w1 w2 w3`, `verify-stages.cjs w1`·`w2`·`w3` 통과**
- [ ] **Step 4: 월드마다 커밋** `feat: 월드 N 난이도 상향`

### Task 6: 배포 파일과 문서 (Sonnet)

**Files:**
- Modify: `service-worker.js`, `test/stage-ui.test.js`(캐시 v7 → v8), `README.md`(스테이지 설명·검사 명령), `docs/superpowers/plans/2026-12-22-learning-stages.md`(콘텐츠 형식에 `level`, `hint` 배열, `formulaGiven`, `ringSubstituent.smiles`를 더한다)

- [ ] **Step 1: 테스트의 캐시 이름을 v8로 바꾸고 실패 확인**
- [ ] **Step 2: 갱신하고 `node --test`, `bash scripts/build-site.sh` 뒤 `SITE=_site verify-ui.cjs` 통과**
- [ ] **Step 3: 커밋** `docs: 난이도 단계 안내와 캐시 v8`
