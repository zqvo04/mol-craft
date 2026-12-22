# 학습 스테이지 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 유기화학 개념을 3D 분자 조작으로 직접 확인하며 한 단계씩 깨 나가는 학습 스테이지 12개(월드 3개)를 mol-craft에 추가한다.

**Architecture:** 콘텐츠(`stages.js`, 데이터) · 순수 판정 로직(`stage-engine.js`) · 화면(`stage-ui.js`)을 나누고, `app.js`는 `initStages(host)`로 뷰어·분자 조작만 빌려준다. 목표 판정은 `render()`가 끝날 때 한 곳에서만 하므로 클릭·슬라이더·버튼·목록 선택이 모두 같은 경로로 채점된다.

**Tech Stack:** Vanilla ES modules, 3Dmol.js 3.0.0(기존 CDN), 기존 UFF/CIP 엔진, `node --test`, localStorage. 새 의존성 없음.

## Global Constraints

- 빌드 단계와 npm 의존성을 추가하지 않는다. Node 22에서 `node --test`가 통과해야 한다. 시작 기준선은 212 pass / 0 fail이다.
- UI 문구와 주석은 한국어다. 문장·문제는 자체 집필한다. `.textbook-kb`의 교재 문장·도판·문제를 옮기지 않는다.
- KB 노트의 "⚠ 원문 교정" 내용을 따른다(예: 에테인 장벽을 입체 반발만으로 설명하지 않는다).
- UFF가 계산한 에너지 수치를 사실로 표시하지 않는다. 곡선은 모양만 보여 주고, 수치는 문헌값만 쓴다.
- 모든 개념 정리에 근거 배지를 붙인다: `rule` 정답 규칙 · `model` 정성 모델 · `fact` 문헌값.
- 단일 트랙이다. 고교/대학 구분을 만들지 않으며 기존 기초/심화 모드와 독립이다.
- 터치 목표는 44px 이상, `prefers-reduced-motion` 존중, 3D 클릭 없이도 목록 버튼으로 풀 수 있어야 한다.
- 스테이지는 사용자가 조립하던 분자(`molcraft:last`)를 덮어쓰지 않는다.
- 개발 브랜치는 `claude/zen-albattani-397ehv`다. PR은 요청이 있을 때만 만든다.

---

## 1. 현재 상황

| 항목 | 상태 |
|---|---|
| 조립·VSEPR·UFF·R/S·E/Z·axial/equatorial·NMR/IR | 구현됨. 스테이지가 그대로 재사용한다 |
| 학습 노트 탭 | 현재 분자를 **설명**할 뿐, 목표·순서·채점·진행도가 없다 |
| `docs/platform-strategy.md` | 레슨 묶음 구상만 있고 코드는 없다 |
| 휴대폰 조립 | **고장.** 원자가 겹쳐 보이면 후보 목록이 뜨자마자 닫힌다(브라우저에서 재현). 말단 H 치환도 막힌다. Task 1에서 먼저 고친다 |
| 심화 모드의 비틀림 스캔 | 강체 회전이라 뷰테인의 60°(8.7)를 120°(6.8)보다 높게 그린다. 실제 순서와 반대다. 스테이지는 완화 스캔을 쓰며, 기존 화면 수정은 범위 밖이다 |
| `.textbook-kb/**/molcraft-gap.md` | 오래됨. 형식전하·R/S·E/Z·방향족 헤테로고리·분광은 이미 구현되어 있다 |

학습 효과는 아직 확인된 적이 없으므로, 4절의 사용자 관찰을 확장 전 관문으로 둔다.

## 2. 학습 경험 설계

### 한 스테이지의 흐름 (약 3–5분을 목표로 하며, 실제 소요 시간은 관찰로 확인한다)

1. **예측** — 먼저 찍는다. 틀려도 감점이 없다.
2. **직접 해 보기** — 붙이고, 돌리고, 겹친다. 목표에 닿는 순간 자동으로 판정된다.
3. **개념 정리** — 방금 본 것에 이름을 붙이고, 내 예측과 비교한다.
4. **확인 문제** — 새로운 상황에 적용한다. 틀린 보기마다 이유를 알려 주고 다시 고르게 한다.

보스는 예측 없이 바로 과제로 시작해 월드의 개념을 종합한다.

### 성취감 장치

| 넣는 것 | 이유 |
|---|---|
| 별 1–3개(실수·힌트 0회 → 3개, 1–2회 → 2개, 그 이상 → 1개) | 통과는 누구나, 완벽은 도전으로 |
| 순차 잠금 해제, 월드 끝 보스, "정복" 배지 | 다음 목표가 늘 하나만 보인다 |
| 목표 달성 즉시 소리·문구, 분자가 제 모양을 찾아가는 애니메이션 | 보상이 화학 현상 자체다 |
| 다시 풀기(최고 기록 유지) | 되돌아와도 손해가 없다 |

| 넣지 않는 것 | 이유 |
|---|---|
| 하트(기회 제한)·연속 출석·순위표 | 실험하고 틀려 보는 것이 핵심인데 이를 벌하거나 압박한다 |
| 계정·서버 저장 | 개인정보와 미성년자 검토가 먼저다. 지금은 기기 저장으로 충분하다 |

### 스테이지 목록

| ID | 제목 | 손으로 하는 일 | 눈으로 확인하는 개념 | KB |
|---|---|---|---|---|
| 1-1 | 네 개의 손 | C에 H 4개 붙이기 | 정사면체, sp³ | ch01 |
| 1-2 | 보이지 않는 손님 | H₂O·NH₃ 조립 | 비공유 전자쌍, 결합각 감소, 분자 극성 | ch01 |
| 1-3 | 납작해지는 탄소 | 결합 차수 올리기 | sp³→sp²→sp, 결합 길이 | ch01, ch03 |
| 1-4 보스 | 같은 재료, 다른 분자 | C₂H₆O 두 가지 만들기 | 구조 이성질체, 수소결합 | ch01, ch07 |
| 2-1 | 엇갈림과 가려짐 | 에테인 회전, 언덕·골짜기 찾기 | 비틀림 스트레인, 배좌 | ch02 |
| 2-2 | 메틸끼리 부딪힐 때 | 뷰테인 회전 | anti·gauche, 입체 반발 | ch02 |
| 2-3 | 돌지 않는 결합 | C=C 억지로 비틀기 | π 결합의 회전 장벽 | ch03 |
| 2-4 보스 | 의자에 앉은 탄소 | axial·equatorial 고르기, CH₃ 붙이기 | 1,3-diaxial 상호작용 | ch02 |
| 3-1 | 거울 속의 분자 | 거울상 돌려 겹치기 | 카이랄성 | ch05 |
| 3-2 | 이름표 붙이기: R과 S | CHFClBr 두 거울상 만들기 | CIP 규칙 | ch05 |
| 3-3 | 같은 편, 다른 편: E와 Z | 1,2-다이클로로에텐 두 가지 만들기 | E/Z | ch03, ch05 |
| 3-4 보스 | 2-뷰탄올의 두 얼굴 | 입체중심을 찾아 R·S 만들기 | CIP 동점 처리, 거울상의 성질 | ch05 |

2-1~2-3의 곡선에는 세로축 수치를 넣지 않는다. UFF 완화 스캔은 순서는 맞지만 뷰테인 꼭대기가 10.5 kcal/mol로 문헌(4.5–6.1)보다 높기 때문이다. 실시간 완화 계산은 뷰테인에서 약 1.7초 화면을 막아, 곡선을 데이터로 저장하고 테스트가 엔진과 대조한다.

### 이후 월드 로드맵 (이 계획의 구현 범위 아님)

각 월드는 앞 월드의 관찰 결과를 반영해 별도 계획으로 만든다.

| 월드 | 근거 장 | 대표 체험 | 먼저 필요한 것 |
|---|---|---|---|
| 4 방향족 | 4·13 | 벤젠의 평면성과 고른 결합 길이, 치환 위치 고르기 | 공명 구조 비교 표시 |
| 5 치환과 제거 | 6·7·8 | 뒷면 공격 후 배열 반전, anti-periplanar 맞추기, 에폭사이드 고리 열기 | 반응 전·후 구조를 잇는 장면(현재 없음) |
| 6 카보닐 | 9·10·11 | 약 107° 접근각, 아마이드가 평면인 이유 | 접근 방향 표시 |
| 7 분광 탐정 | 12 | 스펙트럼 단서로 미지 분자 조립 | 기존 NMR/IR 추정의 한계 표시 |
| 8 생체 분자 | 14–18 | α/β 당, 펩타이드 φ/ψ, 염기쌍 | 큰 분자의 모바일 성능 확인 |

## 3. 파일 구조

| 파일 | 역할 |
|---|---|
| `src/stages.js` (신규) | 월드·스테이지·문항·비틀림 곡선 데이터 |
| `src/stage-engine.js` (신규) | 목표 판정, 거울상, 별, 잠금, 진행 저장 형식. DOM 없음 |
| `src/stage-ui.js` (신규) | 지도, 플레이어, 채점 흐름. 3Dmol을 직접 모른다 |
| `src/stages.css` (신규) | 지도·플레이어·스테이지 모드 배치 |
| `src/app.js` (수정) | 터치 수정, 세션 보호, `initStages(host)` 연결 |
| `index.html` (수정) | 진입 버튼, 플레이어, 지도 `<dialog>` |
| `service-worker.js` (수정) | 새 파일 캐시, 버전 v4 |
| `scripts/verify-stages.cjs` (신규) | 브라우저에서 12개 전체 풀이 |
| `test/{touch-assembly,stage-engine,stages,stage-ui}.test.js` (신규) | 회귀 테스트 |

diff 블록은 저장소 루트에서 `git apply`로 그대로 적용할 수 있다. 문맥이 어긋나면 해당 위치에 손으로 옮긴다.

---

### Task 1: 휴대폰 조립 복구

스테이지와 무관하게 지금 깨져 있는 기능이며, 이후 모든 조립 단계의 전제다.

**Files:**
- Create: `test/touch-assembly.test.js`
- Modify: `src/app.js` (`openSlotRing`, `pointerleave` 핸들러), `index.html` (`.slot-button` 스타일)

**Interfaces:**
- Consumes: 기존 `previewAttach`, `substituteAtom`, `closeAnchorCandidates`
- Produces: 터치로 원자 누르기 → 후보 선택 → 자리 선택 또는 즉시 치환이 이어지는 동작

- [ ] **Step 1: 실패하는 테스트 작성** — `test/touch-assembly.test.js`

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');

test('터치로 손을 떼도 원자 후보 목록이 닫히지 않는다', () => {
  assert.match(app, /if \(ev\.pointerType !== 'touch'\) closeAnchorCandidates\(\);/);
});

test('터치로 말단 H를 고르면 마우스와 같이 바로 치환한다', () => {
  assert.match(app, /if \(state\.ghost\.reason === 'substitute'\) \{ substituteAtom\(anchor\); return; \}/);
});

test('화면에서 겹치면 결합 자리 버튼이 비공유 전자쌍 버튼보다 위에 온다', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /\.slot-button:not\(\.lonepair\) \{ z-index: 1; \}/);
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test test/touch-assembly.test.js`
Expected: 3 fail

- [ ] **Step 3: 구현**

```diff
--- a/src/app.js
+++ b/src/app.js
@@ -1331,6 +1331,8 @@
   state.slot = 0;
   state.azimuth = 0;
   state.ghost = previewAttach(anchor, state.element);
+  // 터치에서는 말단 H를 눌러도 자리 링만 떠서 치환할 수 없었다. 마우스 클릭과 같게 바로 치환한다.
+  if (state.ghost.reason === 'substitute') { substituteAtom(anchor); return; }
   drawGhost();
   const ring = $('slot-ring');
   const viewerRect = viewerEl.getBoundingClientRect();
@@ -1408,7 +1410,11 @@
   blinkOn = true;
   drawGhost();
 });
-viewerEl.addEventListener('pointerleave', () => { clearGhost(); closeAnchorCandidates(); });
+viewerEl.addEventListener('pointerleave', (ev) => {
+  clearGhost();
+  // 터치는 손을 떼는 순간 pointerleave가 온다. 이때 닫으면 방금 띄운 후보 목록을 누를 수 없다.
+  if (ev.pointerType !== 'touch') closeAnchorCandidates();
+});
 viewerEl.addEventListener('pointerdown', (ev) => {
   lastViewerPointerType = ev.pointerType || 'mouse';
   if (state.tool !== 'place' || ev.pointerType !== 'touch') return;
--- a/index.html
+++ b/index.html
@@ -565,6 +565,7 @@
     color: var(--primary-fg); background: color-mix(in srgb, var(--primary) 85%, transparent);
     box-shadow: var(--shadow-md); pointer-events: auto; font: 700 12px/1 var(--font-mono);
   }
+  .slot-button:not(.lonepair) { z-index: 1; }
   .slot-button.lonepair { border-color: #a855f7; background: color-mix(in srgb, #a855f7 80%, transparent); }
   .slot-button[aria-current="true"] { box-shadow: 0 0 0 4px color-mix(in srgb, var(--primary) 22%, transparent), var(--shadow-md); }
   .anchor-candidate {
```

- [ ] **Step 4: 통과 확인**

Run: `node --test`
Expected: 215 pass / 0 fail. 실제 터치 동작은 Task 5의 모바일 전체 풀이가 검증한다.

- [ ] **Step 5: 커밋**

```bash
git add src/app.js index.html test/touch-assembly.test.js
git commit -m "fix: 터치에서 원자 후보 선택과 수소 치환 복구"
```

---

### Task 2: 판정 엔진

**Files:**
- Create: `src/stage-engine.js`
- Test: `test/stage-engine.test.js`

**Interfaces:**
- Consumes: `model.js`의 `bondBetween, measure, neighbors`, `snap.js`의 `formula`, `learning.js`의 `assignRS, axialEquatorialLabels, stereochemicalAssignments`
- Produces:
  - `checkGoal(goal, { mol, selection: number[], visited: number[], companion }) → boolean`, `CHECKS`
  - `mirrorOverlay(mol, center, axisAtom, angleDeg) → mol`, `overlapCount(mol, other) → number`
  - `orientAway(mol, center, atom) → number[][]`(새 좌표 배열), `cipLabels(mol) → { atom, text, center }[]`
  - `starsFor(mistakes) → 1|2|3`, `PROGRESS_KEY`, `emptyProgress()`, `parseProgress(raw)`, `recordStage(progress, id, stars)`, `isUnlocked(stages, progress, id)`, `nextStage(stages, progress)`

- [ ] **Step 1: 실패하는 테스트 작성** — `test/stage-engine.test.js`

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { cipLabels, emptyProgress, isUnlocked, nextStage, orientAway, parseProgress, recordStage, starsFor } from '../src/stage-engine.js';
import { loadPreset } from '../src/presets.js';
import { substituteHydrogen } from '../src/snap.js';
import { assignRS } from '../src/learning.js';
import { sub, unit } from '../src/geom.js';

const LIST = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

test('별은 실수 0회 3개, 1–2회 2개, 그 이상 1개다', () => {
  assert.deepEqual([0, 1, 2, 3, 9].map(starsFor), [3, 2, 2, 1, 1]);
});

test('앞 스테이지를 깨야 다음이 열리고 최고 기록만 남는다', () => {
  let p = emptyProgress();
  assert.deepEqual(LIST.map((s) => isUnlocked(LIST, p, s.id)), [true, false, false]);
  p = recordStage(p, 'a', 3);
  p = recordStage(p, 'a', 1);
  assert.equal(p.stages.a, 3);
  assert.deepEqual(LIST.map((s) => isUnlocked(LIST, p, s.id)), [true, true, false]);
  assert.equal(nextStage(LIST, p).id, 'b');
  assert.equal(nextStage(LIST, { v: 1, stages: { a: 1, b: 1, c: 1 } }), null);
});

test('손상된 진행 데이터는 빈 진행으로 복구한다', () => {
  for (const raw of [null, '', '{', '{"v":9}', '[]']) assert.deepEqual(parseProgress(raw), emptyProgress());
  assert.deepEqual(parseProgress('{"v":1,"stages":{"a":2}}').stages, { a: 2 });
});

test('최하위 원자단을 뒤로 돌려도 R/S가 유지되고 -z를 향한다', () => {
  const mol = loadPreset('methane');
  [[1, 'F'], [2, 'Cl'], [3, 'Br']].forEach(([h, el]) => substituteHydrogen(mol, h, el));
  const before = assignRS(mol, 0).configuration;
  const low = cipLabels(mol).find((l) => l.text === '4');
  assert.equal(mol.atoms[low.atom].el, 'H');
  orientAway(mol, low.center, low.atom).forEach((pos, i) => { mol.atoms[i].pos = pos; });
  assert.equal(assignRS(mol, 0).configuration, before);
  assert.ok(unit(sub(mol.atoms[low.atom].pos, mol.atoms[0].pos))[2] < -0.999);
  assert.deepEqual(cipLabels(loadPreset('methane')), []);
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test test/stage-engine.test.js`
Expected: FAIL, `ERR_MODULE_NOT_FOUND` (`src/stage-engine.js`)

- [ ] **Step 3: 구현** — `src/stage-engine.js`

```js
import { bondBetween, measure, neighbors } from './model.js';
import { add, cross, distance, dot, rotateAround, scale, sub, unit } from './geom.js';
import { formula } from './snap.js';
import { assignRS, axialEquatorialLabels, stereochemicalAssignments } from './learning.js';

// 학습 스테이지의 순수 로직: 목표 판정·거울상·채점·잠금·진행 저장. DOM과 3Dmol을 모른다.

const angleGap = (a, b) => Math.abs((((a - b) % 360) + 540) % 360 - 180);

// 원소 기호 목록 path가 결합을 따라 이어진 경로로 존재하는지(예: C–O–C).
function hasPath(mol, path) {
  const walk = (atom, depth, seen) => {
    if (mol.atoms[atom].el !== path[depth]) return false;
    if (depth === path.length - 1) return true;
    return neighbors(mol, atom).some((n) => !seen.has(n) && walk(n, depth + 1, new Set([...seen, n])));
  };
  return mol.atoms.some((_, i) => walk(i, 0, new Set([i])));
}

export const CHECKS = {
  structure: (g, { mol }) => formula(mol) === g.formula && (!g.path || hasPath(mol, g.path)),
  bondOrder: (g, { mol }) => bondBetween(mol, ...g.bond)?.order === g.order,
  // gauche처럼 ±가 모두 정답인 배치는 mirror:true로 부호를 무시한다.
  dihedral: (g, { mol }) => {
    const now = measure(mol, g.atoms);
    return angleGap(now, g.target) <= g.tol || (g.mirror === true && angleGap(now, -g.target) <= g.tol);
  },
  pickRing: (g, { mol, selection }) => selection.length === 1
    && axialEquatorialLabels(mol).some((l) => l.substituent === selection[0] && l.kind === g.kind),
  ringSubstituent: (g, { mol }) => axialEquatorialLabels(mol)
    .some((l) => mol.atoms[l.substituent].el === g.element && l.kind === g.kind),
  rs: (g, { mol }) => formula(mol) === g.formula && stereochemicalAssignments(mol).rs.some((a) => a.configuration === g.value),
  ez: (g, { mol }) => formula(mol) === g.formula && stereochemicalAssignments(mol).ez.some((a) => a.configuration === g.value),
  overlap: (g, { mol, companion }) => Boolean(companion) && overlapCount(mol, companion) >= g.min,
  sweep: (g, { visited }) => g.angles.every((t) => visited.some((v) => angleGap(v, t) <= 15)),
};

export const checkGoal = (goal, ctx) => CHECKS[goal.check](goal, ctx);

// center–axisAtom 결합을 포함하는 평면으로 반사한 거울상을 그 결합 둘레로 angle만큼 돌린다.
// 축과 중심이 항상 겹쳐 있으므로 학습자는 각도 하나만 돌려 겹침을 시험할 수 있다.
export function mirrorOverlay(mol, center, axisAtom, angle) {
  const c = mol.atoms[center].pos;
  const axis = unit(sub(mol.atoms[axisAtom].pos, c));
  const ref = neighbors(mol, center).find((i) => i !== axisAtom);
  const normal = unit(cross(axis, sub(mol.atoms[ref].pos, c)));
  return {
    atoms: mol.atoms.map((a) => {
      const p = sub(a.pos, c);
      const reflected = sub(p, scale(normal, 2 * dot(p, normal)));
      return { ...a, pos: add(c, rotateAround(reflected, [0, 0, 0], axis, angle)) };
    }),
    bonds: mol.bonds.map((b) => ({ ...b })),
  };
}

// 같은 원소가 0.35 Å 안에 있으면 겹친 것으로 센다.
export const overlapCount = (mol, other) => mol.atoms.filter((a) =>
  other.atoms.some((b) => b.el === a.el && distance(a.pos, b.pos) < 0.35)).length;

// 원자 atom이 화면 뒤(-z)를 향하도록 분자 전체를 강체 회전한다. 회전이므로 R/S는 보존된다.
export function orientAway(mol, center, atom) {
  const c = mol.atoms[center].pos;
  const dir = unit(sub(mol.atoms[atom].pos, c));
  const back = [0, 0, -1];
  const raw = cross(dir, back);
  const axis = Math.hypot(...raw) > 1e-6 ? raw : [1, 0, 0];
  const angle = (Math.acos(Math.max(-1, Math.min(1, dot(dir, back)))) * 180) / Math.PI;
  return mol.atoms.map((a) => rotateAround(a.pos, c, axis, angle));
}

// R/S가 정해지는 첫 중심의 우선순위 배지. 없으면 빈 배열.
export function cipLabels(mol) {
  const center = mol.atoms.findIndex((_, i) => assignRS(mol, i));
  if (center === -1) return [];
  return assignRS(mol, center).priorities.map(({ atom, priority }) => ({ atom, text: String(priority), center }));
}

export const starsFor = (mistakes) => (mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1);

export const PROGRESS_KEY = 'molcraft:progress';
export const emptyProgress = () => ({ v: 1, stages: {} });

export function parseProgress(raw) {
  try {
    const data = JSON.parse(raw);
    return data?.v === 1 && data.stages && typeof data.stages === 'object' ? data : emptyProgress();
  } catch { return emptyProgress(); }
}

// 다시 풀어도 최고 기록만 남긴다.
export const recordStage = (progress, id, stars) => ({
  ...progress,
  stages: { ...progress.stages, [id]: Math.max(stars, progress.stages[id] ?? 0) },
});

export const isUnlocked = (stages, progress, id) => {
  const index = stages.findIndex((s) => s.id === id);
  return index === 0 || Boolean(progress.stages[stages[index - 1].id]);
};

export const nextStage = (stages, progress) => stages.find((s) => !progress.stages[s.id]) ?? null;
```

- [ ] **Step 4: 통과 확인**

Run: `node --test`
Expected: 219 pass / 0 fail

- [ ] **Step 5: 커밋**

```bash
git add src/stage-engine.js test/stage-engine.test.js
git commit -m "feat: 학습 스테이지 판정 엔진 추가"
```

---

### Task 3: 월드 1–3 콘텐츠

**Files:**
- Create: `src/stages.js`
- Test: `test/stages.test.js`

**Interfaces:**
- Consumes: Task 2의 `CHECKS, checkGoal, mirrorOverlay, overlapCount`(테스트), `presets.js`의 `loadPreset`, `snap.js`의 `substituteHydrogen`
- Produces:
  - `WORLDS: { id, title, source, stages }[]`, `STAGES`(월드를 펼친 배열, 각 항목에 `world` 포함), `CURVES: { ethane, butane, ethylene }`(0→180°, 15° 간격 13개)
  - 단계 형식: `predict{q, options: string[], answer}` · `do{text, goal, start?, hint?, relax?, labels?, readout?}`에 `place: string[]` | `pick: true` | `bond: [i,j]` | `torsion{atoms, curve, compare?}` | `mirror{center, axis}` 중 하나 · `learn{title, body, grade}` · `quiz{q, options: {t, ok?, why}[]}`
  - `readout` 키: `domains, bond, formula, rs, ez, ringPick, ringMethyl`

테스트는 문항 형식뿐 아니라 **모든 목표가 실제 조작으로 도달 가능한지**, 그리고 **시작하자마자 완료되지 않는지**를 검사한다.

- [ ] **Step 1: 실패하는 테스트 작성** — `test/stages.test.js`

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { CURVES, STAGES } from '../src/stages.js';
import { CHECKS, checkGoal, mirrorOverlay, overlapCount } from '../src/stage-engine.js';
import { loadPreset } from '../src/presets.js';
import { addAtom, addBond, neighbors, setDihedral } from '../src/model.js';
import { cycleBondOrder, idealDirection, substituteHydrogen } from '../src/snap.js';
import { add } from '../src/geom.js';
import { minimize, scanDihedral } from '../src/uff.js';
import { axialEquatorialLabels } from '../src/learning.js';

const steps = (id) => STAGES.find((s) => s.id === id).steps.filter((s) => s.kind === 'do');
const passes = (step, mol, extra = {}) => checkGoal(step.goal, { mol, selection: [], visited: [], companion: null, ...extra });
const attach = (mol, i, el) => addBond(mol, addAtom(mol, el, add(mol.atoms[i].pos, idealDirection(mol, i))), i);
const swap = (mol, pairs) => { pairs.forEach(([h, el]) => substituteHydrogen(mol, h, el)); return mol; };

test('콘텐츠 계약: 단계 형식·정답 수·판정 이름이 올바르다', () => {
  assert.equal(STAGES.length, 12);
  assert.equal(new Set(STAGES.map((s) => s.id)).size, 12);
  for (const stage of STAGES) {
    assert.ok(stage.steps.some((s) => s.kind === 'do') && stage.steps.some((s) => s.kind === 'quiz'), stage.id);
    let hasStart = false;
    for (const step of stage.steps) {
      if (step.kind === 'predict') assert.ok(step.options[step.answer], stage.id);
      if (step.kind === 'learn') assert.ok(['rule', 'model', 'fact'].includes(step.grade), stage.id);
      if (step.kind === 'quiz') {
        assert.equal(step.options.filter((o) => o.ok).length, 1, `${stage.id}: ${step.q}`);
        assert.ok(step.options.every((o) => o.why), `${stage.id}: 모든 보기에 설명이 있어야 한다`);
      }
      if (step.kind === 'do') {
        hasStart ||= Boolean(step.start);
        assert.ok(hasStart, `${stage.id}: 첫 조작 단계는 시작 분자를 가진다`);
        assert.ok(CHECKS[step.goal.check], step.goal.check);
        if (step.start) assert.equal(passes(step, step.start()), false, `${stage.id}: 시작하자마자 완료되면 안 된다`);
      }
    }
  }
});

test('월드 1: 실제 조작으로 목표에 도달한다', () => {
  const [ch4] = steps('1-1'); const c = ch4.start();
  for (let k = 0; k < 4; k++) attach(c, 0, 'H');
  assert.ok(passes(ch4, c));
  const [water, ammonia] = steps('1-2');
  const o = water.start(); attach(o, 0, 'H'); attach(o, 0, 'H'); assert.ok(passes(water, o));
  const n = ammonia.start(); for (let k = 0; k < 3; k++) attach(n, 0, 'H'); assert.ok(passes(ammonia, n));
  const [dbl, triple] = steps('1-3');
  const d = dbl.start(); cycleBondOrder(d, d.bonds[0]); assert.ok(passes(dbl, d));
  const t = triple.start(); cycleBondOrder(t, t.bonds[0]); cycleBondOrder(t, t.bonds[0]); assert.ok(passes(triple, t));
  const [ethanol, ether] = steps('1-4');
  assert.ok(passes(ethanol, swap(loadPreset('ethane'), [[2, 'O']])));
  const e = swap(loadPreset('methane'), [[1, 'O']]);
  const oh = e.atoms.findIndex((a, i) => a.el === 'H' && neighbors(e, i).some((j) => e.atoms[j].el === 'O'));
  substituteHydrogen(e, oh, 'C');
  assert.ok(passes(ether, e));
  assert.equal(passes(ethanol, e), false);
});

test('월드 1-3: 완화하면 sp²는 평면, sp는 직선이 된다', () => {
  const [dbl, triple] = steps('1-3');
  const angle = (mol, h) => { const [a, b, c] = [h, 0, 1].map((i) => mol.atoms[i].pos); const u = a.map((x, k) => x - b[k]); const v = c.map((x, k) => x - b[k]); return (Math.acos(u.reduce((s, x, k) => s + x * v[k], 0) / Math.hypot(...u) / Math.hypot(...v)) * 180) / Math.PI; };
  const d = dbl.start(); d.bonds[0].order = 2; minimize(d); assert.ok(Math.abs(angle(d, 2) - 120) < 3);
  const t = triple.start(); t.bonds[0].order = 3; minimize(t); assert.ok(angle(t, 2) > 176);
});

test('월드 2: 비틀림 목표와 의자형 자리를 판정한다', () => {
  for (const id of ['2-1', '2-2', '2-3']) {
    const list = steps(id); const mol = list[0].start();
    for (const step of list) { setDihedral(mol, step.goal.atoms, step.goal.target); assert.ok(passes(step, mol), `${id} ${step.goal.target}`); }
  }
  const [axial, equatorial, methyl] = steps('2-4');
  const chair = axial.start();
  const pick = (kind) => axialEquatorialLabels(chair).find((l) => l.kind === kind).substituent;
  assert.ok(passes(axial, chair, { selection: [pick('axial')] }));
  assert.equal(passes(axial, chair, { selection: [pick('equatorial')] }), false);
  assert.ok(passes(equatorial, chair, { selection: [pick('equatorial')] }));
  assert.ok(passes(methyl, swap(methyl.start(), [[pick('equatorial'), 'C']])));
  assert.equal(passes(methyl, swap(methyl.start(), [[pick('axial'), 'C']])), false);
});

test('월드 3-1: 아카이랄은 완전히 겹치고 카이랄은 어떤 각도에서도 겹치지 않는다', () => {
  const [achiral, chiral] = steps('3-1');
  const best = (step) => { const mol = step.start(); let max = 0; for (let a = 0; a < 360; a += 5) max = Math.max(max, overlapCount(mol, mirrorOverlay(mol, step.mirror.center, step.mirror.axis, a))); return max; };
  assert.equal(best(achiral), 5);
  assert.equal(best(chiral), 3);
  assert.ok(passes(chiral, chiral.start(), { visited: [0, 115, 245] }));
  assert.equal(passes(chiral, chiral.start(), { visited: [0, 115] }), false);
});

test('월드 3: R/S와 E/Z 목표는 자리 선택으로 갈린다', () => {
  const [r, s] = steps('3-2');
  assert.ok(passes(r, swap(r.start(), [[2, 'F'], [1, 'Cl'], [3, 'Br']])));
  assert.ok(passes(s, swap(s.start(), [[1, 'F'], [2, 'Cl'], [3, 'Br']])));
  const [z, e] = steps('3-3');
  assert.ok(passes(z, swap(z.start(), [[2, 'Cl'], [4, 'Cl']])));
  assert.ok(passes(e, swap(e.start(), [[2, 'Cl'], [5, 'Cl']])));
  const [br, bs] = steps('3-4');
  assert.ok(passes(br, swap(br.start(), [[8, 'O']])));
  assert.ok(passes(bs, swap(bs.start(), [[7, 'O']])));
});

test('저장해 둔 비틀림 곡선이 UFF 완화 스캔과 일치한다', () => {
  for (const [key, atoms] of [['ethane', [2, 0, 1, 5]], ['butane', [0, 1, 2, 3]], ['ethylene', [2, 0, 1, 4]]]) {
    const mol = loadPreset(key); minimize(mol);
    const scan = scanDihedral(mol, atoms, { stepDeg: 15, relax: true }).filter((p) => p.angle >= 0);
    scan.forEach((p, k) => assert.ok(Math.abs(p.relative - CURVES[key][k]) < 0.3, `${key} ${p.angle}: ${p.relative}`));
  }
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test test/stages.test.js`
Expected: FAIL, `ERR_MODULE_NOT_FOUND` (`src/stages.js`)

- [ ] **Step 3: 구현** — `src/stages.js`

```js
import { addAtom, createMolecule, removeAtom } from './model.js';
import { loadPreset } from './presets.js';
import { substituteHydrogen } from './snap.js';

// 학습 스테이지 콘텐츠. 문장은 모두 자체 집필이며 교재 원문·도판·문제를 옮기지 않는다.
// 단계 종류: predict(예측) · do(3D 조작) · learn(개념 정리) · quiz(확인 문제)
// learn.grade: rule(정답 규칙) · model(정성 모델) · fact(문헌값)

const lone = (el) => () => { const m = createMolecule(); addAtom(m, el, [0, 0, 0]); return m; };
const preset = (key) => () => loadPreset(key);
const without = (key, atoms) => () => {
  const m = loadPreset(key);
  [...atoms].sort((a, b) => b - a).forEach((i) => removeAtom(m, i));
  m.bonds.forEach((b) => { b.order = 1; });
  return m;
};
const substituted = (key, pairs) => () => {
  const m = loadPreset(key);
  pairs.forEach(([h, el]) => substituteHydrogen(m, h, el));
  return m;
};

// uff.scanDihedral(relax: true, 15° 간격)의 상대 에너지(kcal/mol), 0°→180°. 좌우 대칭이라 절반만 둔다.
// 실시간 계산은 부탄에서 1초 이상 화면을 막는다. test/stages.test.js가 엔진과 다시 대조한다.
export const CURVES = {
  ethane: [2.9, 2.5, 1.5, 0.4, 0.0, 0.4, 1.5, 2.5, 2.9, 2.5, 1.5, 0.4, 0.0],
  butane: [10.5, 9.8, 7.3, 4.1, 2.0, 1.6, 2.3, 3.6, 4.3, 3.8, 2.2, 0.7, 0.0],
  ethylene: [0.0, 2.6, 9.6, 19.3, 29.0, 36.2, 38.7, 36.2, 29.0, 19.3, 9.6, 2.6, 0.0],
};

export const WORLDS = [
  {
    id: 'w1', title: '분자의 모양', source: '1·3장',
    stages: [
      {
        id: '1-1', title: '네 개의 손', goal: '결합 네 개가 왜 정사면체로 퍼지는지 본다',
        steps: [
          { kind: 'predict', q: '탄소에 수소 4개를 붙이면 어떤 모양이 될까요?', options: ['납작한 십자(90°)', '입체적인 정사면체(약 109.5°)', '한 줄로 선 막대(180°)'], answer: 1 },
          { kind: 'do', text: '탄소를 눌러 수소 4개를 붙이세요. 붙일 때마다 돌려 보세요.', start: lone('C'), place: ['H'], readout: 'domains', goal: { check: 'structure', formula: 'CH4' }, hint: '탄소 위에 커서를 올리면 빈 자리가 보입니다. 초록 자리를 네 번 채우면 됩니다.' },
          { kind: 'learn', title: '서로 가장 멀리', body: '결합 전자쌍 네 개는 서로 밀어냅니다. 평면에서는 90°까지만 벌어지지만, 입체로 퍼지면 109.5°까지 멀어집니다. 이 정사면체 배치의 탄소를 sp³ 탄소라고 부릅니다.', grade: 'rule' },
          { kind: 'quiz', q: 'CH₂Cl₂는 한 종류만 존재합니다. 이 사실이 정사면체의 증거가 되는 이유는?', options: [
            { t: '평면 십자라면 Cl끼리 이웃한 것과 마주 본 것, 두 종류가 생겨야 하므로', ok: true, why: '정사면체에서는 어느 두 자리를 골라도 서로 이웃이라 한 종류뿐입니다.' },
            { t: 'Cl이 H보다 무거워서', why: '질량은 가능한 배치의 수를 바꾸지 않습니다. 자리의 배치를 비교해 보세요.' },
            { t: 'C–Cl 결합은 회전할 수 없어서', why: '단일결합은 회전합니다. 네 자리의 상대 위치를 생각해 보세요.' },
          ] },
        ],
      },
      {
        id: '1-2', title: '보이지 않는 손님', goal: '비공유 전자쌍도 자리를 차지함을 본다',
        steps: [
          { kind: 'predict', q: '물(H–O–H)은 어떤 모양일까요?', options: ['곧은 막대(180°)', '꺾인 모양'], answer: 1 },
          { kind: 'do', text: '산소에 수소 2개를 붙이세요. 보라색 자리에는 왜 못 붙을까요?', start: lone('O'), place: ['H'], readout: 'domains', goal: { check: 'structure', formula: 'H2O' }, relax: true, hint: '보라색은 비공유 전자쌍 자리입니다. 초록 자리를 고르세요.' },
          { kind: 'do', text: '이번에는 질소에 수소를 채워 암모니아를 만드세요.', start: lone('N'), place: ['H'], readout: 'domains', goal: { check: 'structure', formula: 'H3N' }, relax: true, hint: '질소는 결합 3개와 비공유 전자쌍 1개를 가집니다.' },
          { kind: 'learn', title: '비공유쌍은 자리를 더 차지한다', body: '메테인·암모니아·물은 모두 전자쌍 네 묶음이 정사면체로 퍼집니다. 비공유 전자쌍은 결합 전자쌍보다 더 넓게 퍼져 결합을 밀어냅니다. 실측 결합각은 메테인 109.5°, 암모니아 약 107°, 물 104.5°입니다.', grade: 'fact' },
          { kind: 'quiz', q: 'H₂S에서 황의 전자쌍 묶음은 결합 2개와 비공유쌍 2개입니다. 분자 모양은?', options: [
            { t: '굽은형', ok: true, why: '물과 같은 배치입니다. 모양 이름은 원자의 위치만으로 붙입니다.' },
            { t: '직선형', why: '비공유 전자쌍 두 묶음을 빠뜨렸습니다.' },
            { t: '정사면체형', why: '전자쌍의 배치는 정사면체형이지만, 분자 모양은 원자만 보고 부릅니다.' },
          ] },
          { kind: 'quiz', q: 'C=O 결합은 극성인데 CO₂ 분자는 무극성입니다. 이유는?', options: [
            { t: '직선형이라 두 결합의 극성이 정반대로 상쇄되어서', ok: true, why: '결합의 극성과 분자의 극성은 다릅니다. 모양이 둘을 이어 줍니다.' },
            { t: 'C와 O의 전기음성도가 같아서', why: '산소의 전기음성도가 더 큽니다. 두 결합의 방향을 생각해 보세요.' },
          ] },
        ],
      },
      {
        id: '1-3', title: '납작해지는 탄소', goal: 'π 결합이 각도와 길이를 바꾸는 것을 본다',
        steps: [
          { kind: 'predict', q: '탄소 사이 결합을 하나 더 늘리면 주변 수소는 어떻게 될까요?', options: ['그대로다', '한 평면으로 펴진다', '서로 더 가까워진다'], answer: 1 },
          { kind: 'do', text: 'π 결합을 하나 추가해 C=C를 만드세요. 모양이 어떻게 바뀌나요?', start: without('ethane', [2, 5]), bond: [0, 1], readout: 'bond', goal: { check: 'bondOrder', bond: [0, 1], order: 2 }, relax: true, hint: '아래 ‘결합 차수 바꾸기’ 버튼을 누르세요.' },
          { kind: 'do', text: '수소가 하나씩만 남은 탄소입니다. C≡C까지 올려 보세요.', start: without('ethane', [3, 4, 6, 7]), bond: [0, 1], readout: 'bond', goal: { check: 'bondOrder', bond: [0, 1], order: 3 }, relax: true, hint: '차수 버튼을 두 번 누르면 삼중결합입니다.' },
          { kind: 'learn', title: 'sp³ → sp² → sp', body: 'π 결합은 새 방향을 차지하지 않고 이미 있는 σ 결합 옆에 겹칩니다. 그래서 탄소가 펼칠 방향은 4 → 3 → 2개로 줄고, 각도는 109.5° → 120° → 180°가 됩니다. 결합 길이도 1.54 → 1.34 → 1.20 Å로 짧아집니다.', grade: 'fact' },
          { kind: 'quiz', q: 'H–C≡N에서 H–C–N 각도는?', options: [
            { t: '180°', ok: true, why: '탄소가 펼칠 방향이 두 개뿐이라 직선입니다.' },
            { t: '120°', why: '방향이 세 개일 때의 값입니다. 삼중결합은 방향 하나로 셉니다.' },
            { t: '109.5°', why: '방향이 네 개일 때의 값입니다. 삼중결합은 방향 하나로 셉니다.' },
          ] },
        ],
      },
      {
        id: '1-4', title: '같은 재료, 다른 분자', boss: true, goal: '구조 이성질체를 직접 만든다',
        steps: [
          { kind: 'do', text: 'C₂H₆O를 만드세요. 조건: O가 사슬 끝에 있어야 합니다(C–C–O).', start: preset('methane'), place: ['C', 'O'], readout: 'formula', goal: { check: 'structure', formula: 'C2H6O', path: ['C', 'C', 'O'] } },
          { kind: 'do', text: '같은 C₂H₆O인데 이번에는 O가 가운데에 있어야 합니다(C–O–C).', start: preset('methane'), place: ['C', 'O'], readout: 'formula', goal: { check: 'structure', formula: 'C2H6O', path: ['C', 'O', 'C'] } },
          { kind: 'learn', title: '구조 이성질체', body: '방금 만든 에탄올과 다이메틸 에터는 원자의 종류와 개수가 같습니다. 이어진 순서가 다르므로 서로 다른 물질입니다. 끓는점은 약 78 °C와 −24 °C로 크게 다릅니다.', grade: 'fact' },
          { kind: 'quiz', q: '에탄올의 끓는점이 훨씬 높은 까닭은?', options: [
            { t: 'O–H가 있어 분자끼리 수소결합을 하므로', ok: true, why: '에터에는 O–H가 없어 자기들끼리 수소결합을 줄 수 없습니다.' },
            { t: '분자량이 더 커서', why: '분자식이 같으니 분자량도 같습니다.' },
            { t: '끓을 때 C–C 결합이 끊어져서', why: '끓을 때 끊어지는 것은 분자 사이의 인력입니다.' },
          ] },
          { kind: 'quiz', q: '다음 중 C₄H₁₀의 구조 이성질체 쌍은?', options: [
            { t: '일자 사슬(n-뷰테인)과 가지 사슬(아이소뷰테인)', ok: true, why: '연결 순서가 다릅니다.' },
            { t: '곧게 편 n-뷰테인과 구부린 n-뷰테인', why: '연결 순서가 같습니다. 회전으로 오갈 수 있는 같은 분자입니다.' },
          ] },
        ],
      },
    ],
  },
  {
    id: 'w2', title: '돌려 보면 보이는 것', source: '2·3장',
    stages: [
      {
        id: '2-1', title: '엇갈림과 가려짐', goal: '단일결합 회전의 에너지 언덕을 직접 넘는다',
        steps: [
          { kind: 'predict', q: '에테인의 앞뒤 수소가 어떻게 놓일 때 가장 불안정할까요?', options: ['서로 엇갈릴 때', '정확히 겹쳐 보일 때', '항상 같다'], answer: 1 },
          { kind: 'do', text: '결합을 돌려 언덕 꼭대기(가려진형)를 찾으세요.', start: preset('ethane'), torsion: { atoms: [2, 0, 1, 5], curve: 'ethane' }, goal: { check: 'dihedral', atoms: [2, 0, 1, 5], target: 0, tol: 7 }, hint: '0° 근처를 보세요. C–C 축 방향에서 바라보면 앞뒤 H가 겹쳐 보입니다.' },
          { kind: 'do', text: '이제 골짜기(엇갈린형)로 내려가세요.', torsion: { atoms: [2, 0, 1, 5], curve: 'ethane' }, goal: { check: 'dihedral', atoms: [2, 0, 1, 5], target: 60, tol: 7, mirror: true }, hint: '60° 또는 −60° 근처입니다.' },
          { kind: 'learn', title: '비틀림 스트레인', body: '가려진형은 엇갈린형보다 약 2.9 kcal/mol 높습니다. 겹친 결합 전자쌍의 반발, 그리고 엇갈린 배치에서만 생기는 전자 비편재화(초공액)가 함께 거론됩니다. 언덕이 낮아 실온에서 끊임없이 회전합니다.', grade: 'fact' },
          { kind: 'quiz', q: '실온에서 엇갈린형 에테인만 병에 따로 담을 수 있을까요?', options: [
            { t: '없다. 언덕이 낮아 순식간에 서로 바뀐다', ok: true, why: '이렇게 회전으로 오가는 모양을 배좌(conformer)라고 합니다.' },
            { t: '있다. 더 안정하니 그대로 머문다', why: '더 많이 존재할 뿐 계속 회전합니다. 언덕의 높이를 떠올려 보세요.' },
          ] },
        ],
      },
      {
        id: '2-2', title: '메틸끼리 부딪힐 때', goal: 'anti·gauche·가려진형을 구분한다',
        steps: [
          { kind: 'predict', q: '뷰테인의 양 끝 CH₃는 어디에 있을 때 가장 편할까요?', options: ['서로 겹친 0°', '비스듬한 60° 부근', '정반대인 180°'], answer: 2 },
          { kind: 'do', text: '가장 높은 언덕을 찾으세요. 두 CH₃를 지켜보세요.', start: preset('butane'), torsion: { atoms: [0, 1, 2, 3], curve: 'butane' }, goal: { check: 'dihedral', atoms: [0, 1, 2, 3], target: 0, tol: 7 }, hint: '두 CH₃가 정면으로 겹치는 0°입니다.' },
          { kind: 'do', text: '언덕 옆의 얕은 골짜기(gauche)에 멈추세요.', torsion: { atoms: [0, 1, 2, 3], curve: 'butane' }, goal: { check: 'dihedral', atoms: [0, 1, 2, 3], target: 65, tol: 12, mirror: true }, hint: '±65° 부근입니다.' },
          { kind: 'do', text: '가장 깊은 골짜기(anti)로 가세요.', torsion: { atoms: [0, 1, 2, 3], curve: 'butane' }, goal: { check: 'dihedral', atoms: [0, 1, 2, 3], target: 180, tol: 7 }, hint: '두 CH₃가 정반대인 180°입니다.' },
          { kind: 'learn', title: '엇갈려도 부딪힐 수 있다', body: 'gauche도 엇갈린형이지만 anti보다 약 0.9 kcal/mol 높습니다. 두 CH₃가 가까워 생기는 입체 반발 때문입니다. 곡선의 모양은 UFF 근사이며 꼭대기 높이는 실제보다 과장되어 있습니다.', grade: 'model' },
          { kind: 'quiz', q: '양 끝의 CH₃를 훨씬 큰 원자단으로 바꾸면 anti의 비율은?', options: [
            { t: '늘어난다', ok: true, why: 'gauche에서의 부딪힘이 커져 anti가 더 유리해집니다.' },
            { t: '줄어든다', why: '큰 원자단일수록 가까이 있기 힘듭니다.' },
            { t: '변하지 않는다', why: 'gauche와 anti의 차이가 무엇에서 왔는지 떠올려 보세요.' },
          ] },
        ],
      },
      {
        id: '2-3', title: '돌지 않는 결합', goal: 'π 결합이 회전을 막는 것을 체험한다',
        steps: [
          { kind: 'predict', q: 'C=C도 C–C처럼 쉽게 돌아갈까요?', options: ['비슷하게 돈다', '훨씬 어렵다'], answer: 1 },
          { kind: 'do', text: 'C=C를 90°까지 억지로 비틀어 보세요. 점선은 에테인의 언덕입니다.', start: preset('ethylene'), torsion: { atoms: [2, 0, 1, 4], curve: 'ethylene', compare: 'ethane' }, goal: { check: 'dihedral', atoms: [2, 0, 1, 4], target: 90, tol: 8, mirror: true }, hint: '슬라이더를 90° 또는 −90°로 옮기세요.' },
          { kind: 'do', text: '다시 안정한 평면으로 되돌리세요.', torsion: { atoms: [2, 0, 1, 4], curve: 'ethylene', compare: 'ethane' }, goal: { check: 'dihedral', atoms: [2, 0, 1, 4], target: 0, tol: 7 }, hint: '0°가 평면입니다.' },
          { kind: 'learn', title: 'π 결합은 자물쇠', body: 'π 결합은 나란히 선 두 p 오비탈이 옆으로 겹친 것입니다. 90° 비틀면 겹침이 사라져 π 결합이 끊어집니다. 실제 장벽은 약 65 kcal/mol로, 실온의 열로는 넘을 수 없습니다.', grade: 'fact' },
          { kind: 'quiz', q: 'cis-2-뷰텐과 trans-2-뷰텐은 왜 따로 병에 담을 수 있을까요?', options: [
            { t: '바뀌려면 π 결합을 끊어야 하므로', ok: true, why: '결합을 끊어야 바뀌는 관계를 배치 이성질체라고 합니다.' },
            { t: '연결 순서가 달라서', why: '연결 순서는 같습니다. 공간 배치만 다릅니다.' },
            { t: '둘 다 배좌라서', why: '배좌는 회전만으로 오갈 수 있어 분리되지 않습니다.' },
          ] },
        ],
      },
      {
        id: '2-4', title: '의자에 앉은 탄소', boss: true, goal: 'axial과 equatorial을 구분하고 편한 자리를 고른다',
        steps: [
          { kind: 'do', text: '고리의 위아래로 곧게 선 수소(axial)를 하나 고르세요.', start: preset('cyclohexane_chair'), pick: true, readout: 'ringPick', goal: { check: 'pickRing', kind: 'axial' } },
          { kind: 'do', text: '고리 바깥으로 비스듬히 뻗은 수소(equatorial)를 하나 고르세요.', pick: true, readout: 'ringPick', goal: { check: 'pickRing', kind: 'equatorial' } },
          { kind: 'do', text: '수소 하나를 CH₃로 바꾸되, CH₃가 더 편한 자리에 두세요.', start: preset('cyclohexane_chair'), place: ['C'], readout: 'ringMethyl', goal: { check: 'ringSubstituent', element: 'C', kind: 'equatorial' }, relax: true },
          { kind: 'learn', title: '1,3-diaxial 충돌', body: 'axial CH₃는 같은 쪽에 선 axial H 두 개와 부딪힙니다. 그래서 메틸사이클로헥세인은 equatorial 쪽이 약 1.7 kcal/mol 안정합니다. 고리가 뒤집히면 모든 axial과 equatorial이 서로 바뀝니다.', grade: 'fact' },
          { kind: 'quiz', q: '고리가 뒤집히면 위쪽을 향하던 axial CH₃는?', options: [
            { t: '위쪽을 향한 equatorial이 된다', ok: true, why: 'axial/equatorial만 바뀌고 위·아래는 그대로입니다.' },
            { t: '아래쪽을 향한 axial이 된다', why: '뒤집기는 거울 반사가 아닙니다. axial은 반드시 equatorial로 바뀝니다.' },
          ] },
          { kind: 'quiz', q: 'tert-뷰틸기가 붙은 사이클로헥세인은 거의 한 가지 의자형으로만 존재합니다. 이유는?', options: [
            { t: '큰 원자단이 axial에 있으면 충돌이 너무 커서', ok: true, why: 'equatorial 선호가 약 4.9 kcal/mol로 CH₃보다 훨씬 큽니다.' },
            { t: 'C–C 결합이 이중결합이 되어서', why: '결합 차수는 변하지 않습니다. 원자단의 크기를 생각해 보세요.' },
          ] },
        ],
      },
    ],
  },
  {
    id: 'w3', title: '왼손과 오른손', source: '5장',
    stages: [
      {
        id: '3-1', title: '거울 속의 분자', goal: '거울상을 직접 겹쳐 카이랄성을 판정한다',
        steps: [
          { kind: 'predict', q: '분자와 그 거울상은 돌리면 언제나 겹칠까요?', options: ['언제나 겹친다', '겹치지 않는 분자도 있다'], answer: 1 },
          { kind: 'do', text: '보라색은 CH₂FCl의 거울상입니다. 돌려서 완전히 겹치세요.', start: substituted('methane', [[1, 'F'], [2, 'Cl']]), mirror: { center: 0, axis: 2 }, goal: { check: 'overlap', min: 5 }, hint: 'F(초록)가 서로 만나는 각도를 찾으세요.' },
          { kind: 'do', text: '이번에는 CHFClBr입니다. 한 바퀴를 다 돌려 가장 많이 겹치는 곳을 찾으세요.', start: substituted('methane', [[1, 'F'], [2, 'Cl'], [3, 'Br']]), mirror: { center: 0, axis: 3 }, goal: { check: 'sweep', angles: [0, 120, 240] }, hint: '슬라이더를 처음부터 끝까지 천천히 옮기세요.' },
          { kind: 'learn', title: '카이랄', body: '네 원자단이 모두 다르면 거울상을 아무리 돌려도 다섯 원자가 다 겹치지 않습니다. 왼손과 오른손의 관계입니다. 이런 분자를 카이랄, 서로를 거울상 이성질체라고 합니다. 카이랄성은 탄소 하나가 아니라 분자 전체의 성질입니다.', grade: 'rule' },
          { kind: 'quiz', q: '다음 중 카이랄 분자는?', options: [
            { t: '2-뷰탄올 CH₃CH(OH)CH₂CH₃', ok: true, why: '2번 탄소에 H, OH, CH₃, C₂H₅가 붙어 네 가지가 모두 다릅니다.' },
            { t: '2-프로판올 (CH₃)₂CHOH', why: 'CH₃가 두 개로 같습니다. 거울상이 겹칩니다.' },
            { t: '뷰테인 CH₃CH₂CH₂CH₃', why: '어느 탄소에도 서로 다른 원자단 네 개가 없습니다.' },
          ] },
        ],
      },
      {
        id: '3-2', title: '이름표 붙이기: R과 S', goal: '우선순위와 회전 방향으로 배열을 부른다',
        steps: [
          { kind: 'learn', title: '세 단계 규칙', body: '① 중심에 붙은 원자의 원자번호가 큰 순서로 1–4번을 매깁니다. ② 4번을 눈에서 먼 쪽에 둡니다. ③ 1→2→3이 시계 방향이면 R, 반시계 방향이면 S입니다.', grade: 'rule' },
          { kind: 'do', text: '메테인의 수소 세 개를 F, Cl, Br로 바꿔 R을 만드세요.', start: preset('methane'), place: ['F', 'Cl', 'Br'], readout: 'rs', labels: true, goal: { check: 'rs', formula: 'CHBrClF', value: 'R' }, hint: 'S가 나왔다면 되돌리기를 두 번 누르고 마지막 두 원소의 자리를 서로 바꾸세요.' },
          { kind: 'do', text: '이번에는 같은 재료로 S를 만드세요.', start: preset('methane'), place: ['F', 'Cl', 'Br'], readout: 'rs', labels: true, goal: { check: 'rs', formula: 'CHBrClF', value: 'S' }, hint: '방금 만든 것에서 두 원소의 자리만 바꾸면 거울상이 됩니다.' },
          { kind: 'learn', title: '두 자리를 바꾸면 거울상', body: '한 중심에서 원자단 두 개의 자리를 바꾸면 R과 S가 뒤집힙니다. 첫 원자가 같으면 그다음 원자들을 큰 것부터 비교하고, 처음 차이 나는 곳에서 순위가 정해집니다.', grade: 'rule' },
          { kind: 'quiz', q: '–CH₂Br과 –CCl₃ 중 우선순위가 높은 쪽은?', options: [
            { t: '–CH₂Br', ok: true, why: '(Br, H, H)와 (Cl, Cl, Cl)을 큰 것부터 비교하면 첫 자리에서 Br이 Cl을 이깁니다.' },
            { t: '–CCl₃', why: '원자번호를 더하지 않습니다. 가장 큰 것끼리 먼저 비교하세요.' },
          ] },
          { kind: 'quiz', q: 'R 배열이면 편광을 항상 오른쪽(+)으로 돌릴까요?', options: [
            { t: '아니다. 회전 방향은 측정해야 안다', ok: true, why: 'R/S는 이름 붙이는 규칙이고 (+)/(−)는 측정값입니다. 둘은 관계가 없습니다.' },
            { t: '그렇다', why: 'R/S는 사람이 정한 우선순위 규칙에서 나온 이름입니다.' },
          ] },
        ],
      },
      {
        id: '3-3', title: '같은 편, 다른 편: E와 Z', goal: '이중결합의 배치를 만들고 이름 붙인다',
        steps: [
          { kind: 'predict', q: '1,2-다이클로로에텐은 몇 종류일까요?', options: ['1종류', '2종류', '무한히 많다'], answer: 1 },
          { kind: 'do', text: '양쪽 탄소의 H를 하나씩 Cl로 바꿔, 두 Cl이 같은 편인 Z를 만드세요.', start: preset('ethylene'), place: ['Cl'], readout: 'ez', goal: { check: 'ez', formula: 'C2H2Cl2', value: 'Z' }, hint: '첫 Cl과 같은 쪽(위 또는 아래)에 있는 반대편 탄소의 H를 고르세요.' },
          { kind: 'do', text: '이번에는 두 Cl이 반대편인 E를 만드세요.', start: preset('ethylene'), place: ['Cl'], readout: 'ez', goal: { check: 'ez', formula: 'C2H2Cl2', value: 'E' }, hint: '대각선 방향의 H를 고르세요.' },
          { kind: 'learn', title: 'R/S와 같은 우선순위', body: '이중결합의 각 탄소에서 우선순위가 높은 쪽을 고릅니다. 둘이 같은 편이면 Z, 반대편이면 E입니다. π 결합이 회전을 막으므로 둘은 서로 다른 물질입니다.', grade: 'rule' },
          { kind: 'quiz', q: '한 탄소에 Br과 F, 다른 탄소에 Cl과 H가 있습니다. Br과 Cl이 같은 편이면?', options: [
            { t: 'Z', ok: true, why: '각 탄소의 우선순위는 Br > F, Cl > H입니다. 높은 둘이 같은 편이므로 Z입니다.' },
            { t: 'E', why: '각 탄소에서 원자번호가 큰 쪽을 먼저 고르세요.' },
            { t: '같은 원자가 없어 정할 수 없다', why: '바로 그 때문에 cis/trans 대신 E/Z를 씁니다.' },
          ] },
        ],
      },
      {
        id: '3-4', title: '2-뷰탄올의 두 얼굴', boss: true, goal: '실제 분자에서 입체중심을 찾아 원하는 배열로 만든다',
        steps: [
          { kind: 'do', text: '뷰테인에 O를 하나 붙여 (R)-2-뷰탄올을 만드세요. 이름은 알려 주지 않습니다. 우선순위 배지를 보고 판단하세요.', start: preset('butane'), place: ['O'], labels: true, goal: { check: 'rs', formula: 'C4H10O', value: 'R' }, hint: '배지가 떴는데 완료되지 않으면 S입니다. 되돌리고 같은 탄소의 다른 H를 고르세요. 배지가 없으면 끝 탄소입니다.' },
          { kind: 'do', text: '이번에는 거울상인 (S)-2-뷰탄올을 만드세요.', start: preset('butane'), place: ['O'], labels: true, goal: { check: 'rs', formula: 'C4H10O', value: 'S' }, hint: '방금 고른 H와 같은 탄소의 다른 H를 고르세요.' },
          { kind: 'learn', title: '끝까지 비교하기', body: '2번 탄소에서 우선순위는 OH > C₂H₅ > CH₃ > H입니다. C₂H₅와 CH₃는 첫 원자가 모두 C라서 동점이고, 그다음 원자 (C, H, H)와 (H, H, H)에서 갈립니다.', grade: 'rule' },
          { kind: 'quiz', q: '(R)-2-뷰탄올과 (S)-2-뷰탄올의 끓는점은?', options: [
            { t: '같다', ok: true, why: '거울상 이성질체는 카이랄하지 않은 환경에서 물리적 성질이 같습니다.' },
            { t: 'R이 높다', why: 'R/S는 이름 규칙입니다. 분자 안의 거리와 각도는 서로 똑같습니다.' },
          ] },
          { kind: 'quiz', q: '그런데 두 거울상을 우리 몸이 다르게 받아들일 수 있는 이유는?', options: [
            { t: '효소와 수용체도 카이랄이라서', ok: true, why: '오른손 장갑에 왼손이 맞지 않는 것과 같습니다.' },
            { t: '한쪽의 분자량이 더 커서', why: '거울상은 원자의 종류와 수가 같습니다.' },
          ] },
        ],
      },
    ],
  },
];

export const STAGES = WORLDS.flatMap((w) => w.stages.map((s) => ({ ...s, world: w.id })));
```

- [ ] **Step 4: 통과 확인**

Run: `node --test`
Expected: 226 pass / 0 fail

- [ ] **Step 5: 커밋**

```bash
git add src/stages.js test/stages.test.js
git commit -m "feat: 학습 스테이지 월드 1-3 콘텐츠 추가"
```

---

### Task 4: 지도·플레이어와 앱 연결

**Files:**
- Create: `src/stage-ui.js`, `src/stages.css`
- Modify: `src/app.js`, `index.html`, `service-worker.js`
- Test: `test/stage-ui.test.js`

**Interfaces:**
- Consumes: Task 2·3의 모든 export
- Produces: `initStages(host)`. `host`의 형식은 다음과 같다.
  - `begin(onRender)` / `end()` — 자유 조립 보관·복원, `body[data-stage="on"]`
  - `load(mol)`, `refresh()`, `arm({ tool, element? })`, `decorate({ companion?, labels? })`
  - `mol()`, `selection()`, `undo()`, `activate(i)`(클릭과 같은 동작), `cycleBond([i, j])`, `rotate(atoms, deg)`
  - `reorient(positions)`(카메라 회전을 초기화해 +z에서 바라봄), `relax()`, `sound(ok)`

- [ ] **Step 1: 실패하는 테스트 작성** — `test/stage-ui.test.js`

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('..', import.meta.url);
const source = (relative) => readFile(new URL(relative, root), 'utf8');

test('스테이지 화면이 쓰는 고정 id가 마크업에 모두 있다', async () => {
  const [html, ui] = await Promise.all([source('index.html'), source('src/stage-ui.js')]);
  const fixed = ['stage-open', 'stage-map', 'stage-map-close', 'stage-total', 'stage-worlds', 'stage-player',
    'stage-title', 'stage-leave', 'stage-progress', 'stage-body', 'stage-feedback', 'stage-hint', 'stage-undo', 'stage-reset', 'stage-next'];
  for (const id of fixed) {
    assert.match(html, new RegExp(`id="${id}"`), id);
    assert.ok(ui.includes(`'${id}'`), id);
  }
  assert.match(html, /:not\(#stage-open\)/, '모바일 헤더에서도 진입 버튼이 보여야 한다');
});

test('스테이지는 자유 조립 저장본을 덮어쓰지 않고 편집 단축키를 막는다', async () => {
  const app = await source('src/app.js');
  assert.match(app, /clearTimeout\(saveTimer\);\s*if \(stageSession\) return;/);
  assert.match(app, /if \(stageSession && !\(\(ev\.ctrlKey \|\| ev\.metaKey\) && k === 'z'\)\) return;/);
  assert.match(app, /stageSession\?\.onRender\(\);/);
});

test('오프라인 셸이 스테이지 파일을 포함한다', async () => {
  const worker = await source('service-worker.js');
  for (const file of ['stages.js', 'stage-engine.js', 'stage-ui.js', 'stages.css']) assert.ok(worker.includes(`./src/${file}`), file);
  assert.match(worker, /mol-craft-shell-v4/);
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test test/stage-ui.test.js`
Expected: 3 fail (`src/stage-ui.js` 없음, 앱 연결 없음, 캐시 목록 없음)

- [ ] **Step 3: 화면 구현** — `src/stage-ui.js`

```js
import { CURVES, STAGES, WORLDS } from './stages.js';
import {
  checkGoal, cipLabels, isUnlocked, mirrorOverlay, nextStage, orientAway, overlapCount,
  parseProgress, PROGRESS_KEY, recordStage, starsFor,
} from './stage-engine.js';
import { electronDomains, formula, geometryName, IDEAL_ANGLES, LONE_PAIRS } from './snap.js';
import { axialEquatorialLabels, stereochemicalAssignments } from './learning.js';
import { bondBetween, measure, neighbors } from './model.js';

const $ = (id) => document.getElementById(id);
const GRADE = { rule: '정답 규칙', model: '정성 모델', fact: '문헌값' };
const starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

// 지금 만든 구조를 한 줄로 되비춰 준다. 틀린 자리에 붙였을 때의 즉시 피드백이기도 하다.
const READOUT = {
  domains: (mol) => {
    const bonds = neighbors(mol, 0).length;
    const lone = LONE_PAIRS[mol.atoms[0].el];
    return `결합 ${bonds}개 · 비공유 전자쌍 ${lone}개 · 펼칠 방향 ${electronDomains(mol, 0)}개(이상각 ${IDEAL_ANGLES[electronDomains(mol, 0)][0]}°)`;
  },
  bond: (mol) => `결합 차수 ${bondBetween(mol, 0, 1).order} · C–C ${measure(mol, [0, 1]).toFixed(2)} Å · ${geometryName(mol, 0)}`,
  formula: (mol) => `현재 분자식 ${formula(mol)}`,
  rs: (mol) => { const a = stereochemicalAssignments(mol).rs[0]; return a ? `현재 배열: ${a.configuration}` : '아직 서로 다른 원자단 4개가 아닙니다'; },
  ez: (mol) => { const a = stereochemicalAssignments(mol).ez[0]; return a ? `현재 배치: ${a.configuration}` : '아직 E/Z가 정해지지 않았습니다'; },
  ringPick: (mol, selection) => { const l = axialEquatorialLabels(mol).find((x) => x.substituent === selection[0]); return l ? `고른 원자: ${l.kind}` : '고리에 붙은 H를 누르세요'; },
  ringMethyl: (mol) => { const l = axialEquatorialLabels(mol).find((x) => mol.atoms[x.substituent].el === 'C'); return l ? `CH₃ 위치: ${l.kind}` : 'H 하나를 CH₃로 바꾸세요'; },
};

const curveAt = (key, k) => CURVES[key][Math.abs(k)];
function curveSvg({ curve, compare }) {
  const top = Math.max(...CURVES[curve]);
  const path = (key) => Array.from({ length: 25 }, (_, i) => `${i ? 'L' : 'M'}${i * 12.5} ${(84 - (curveAt(key, i - 12) / top) * 72).toFixed(1)}`).join('');
  return `<svg class="stage-curve" viewBox="-6 0 312 92" role="img" aria-label="이면각에 따른 상대 에너지 곡선">${compare ? `<path class="compare" d="${path(compare)}"/>` : ''}<path d="${path(curve)}"/><circle id="stage-dot" r="6"/></svg>`;
}
function moveDot(curve, deg) {
  const x = (deg + 180) / 15;
  const k = Math.min(23, Math.floor(x));
  const e = curveAt(curve, k - 12) * (1 - (x - k)) + curveAt(curve, k - 11) * (x - k);
  $('stage-dot').setAttribute('cx', x * 12.5);
  $('stage-dot').setAttribute('cy', 84 - (e / Math.max(...CURVES[curve])) * 72);
}

export function initStages(host) {
  const map = $('stage-map');
  const player = $('stage-player');
  let run = null; // { stage, index, mistakes, guess, done, visited, angle }

  const progress = () => { try { return parseProgress(localStorage.getItem(PROGRESS_KEY)); } catch { return parseProgress(null); } };
  const save = (p) => { try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(p)); } catch { /* 저장 불가여도 이번 풀이는 계속된다 */ } };

  function renderMap() {
    const p = progress();
    const next = nextStage(STAGES, p);
    const total = STAGES.reduce((sum, s) => sum + (p.stages[s.id] ?? 0), 0);
    $('stage-total').textContent = `★ ${total} / ${STAGES.length * 3}`;
    $('stage-worlds').innerHTML = WORLDS.map((w) => {
      const cleared = w.stages.every((s) => p.stages[s.id]);
      return `<section class="stage-world"><h2>${w.title}${cleared ? ' <span class="stage-badge">정복</span>' : ''}</h2><ol>${w.stages.map((s) => {
        const open = isUnlocked(STAGES, p, s.id);
        const stars = p.stages[s.id] ?? 0;
        const status = stars ? `별 ${stars}개` : open ? '도전 가능' : '잠김';
        return `<li><button type="button" class="stage-node${s.boss ? ' boss' : ''}${stars ? ' cleared' : ''}${next?.id === s.id ? ' next' : ''}" data-stage="${s.id}" ${open ? '' : 'disabled'} aria-label="${s.id} ${s.title}, ${status}"><b>${open ? s.id : '🔒'}</b></button><span>${s.title}</span><small>${stars ? starText(stars) : status}</small></li>`;
      }).join('')}</ol></section>`;
    }).join('');
  }

  function openMap() {
    renderMap();
    if (!map.open) map.showModal();
    map.querySelector('.stage-node.next, .stage-node')?.focus();
  }

  function start(id) {
    map.close();
    run = { stage: STAGES.find((s) => s.id === id), index: -1, mistakes: 0, guess: null };
    host.begin(onRender);
    player.hidden = false;
    advance();
  }

  function leave() {
    run = null;
    player.hidden = true;
    host.end();
    openMap();
  }

  function advance() {
    run.index += 1;
    const step = run.stage.steps[run.index];
    if (!step) { finish(); return; }
    Object.assign(run, { done: step.kind === 'learn', visited: [], angle: 60, best: 0 });
    host.decorate({ labels: step.labels });
    run.companion = null;
    if (step.start) { run.start = step.start; host.load(step.start()); }
    host.arm(step.kind === 'do' && step.place ? { tool: 'place', element: step.place[0] } : { tool: step.pick ? 'select' : 'view' });
    draw(step);
    if (step.mirror) spin(step, run.angle);
    host.refresh();
  }

  function draw(step) {
    const { stage, index } = run;
    $('stage-progress').value = index / stage.steps.length;
    $('stage-title').textContent = `${stage.id} ${stage.title}`;
    $('stage-body').innerHTML = BODY[step.kind](step);
    $('stage-feedback').textContent = '';
    $('stage-feedback').className = '';
    $('stage-hint').hidden = !step.hint;
    $('stage-next').hidden = false;
    $('stage-reset').hidden = $('stage-undo').hidden = !(step.kind === 'do' && (step.place || step.bond));
    $('stage-next').disabled = !run.done;
    $('stage-body').querySelector('h3')?.focus();
  }

  const heading = (text) => `<h3 tabindex="-1">${text}</h3>`;
  const options = (list) => `<div class="stage-options">${list.map((t, i) => `<button type="button" data-option="${i}">${t}</button>`).join('')}</div>`;
  const BODY = {
    predict: (s) => `<p class="stage-kind">예측 · 틀려도 괜찮아요</p>${heading(s.q)}${options(s.options)}`,
    quiz: (s) => `<p class="stage-kind">확인 문제</p>${heading(s.q)}${options(s.options.map((o) => o.t))}`,
    learn: (s) => `<p class="stage-kind">개념 정리 · ${GRADE[s.grade]}</p>${heading(s.title)}<p>${s.body}</p>${run.guess ? `<p class="stage-guess">내 예측 “${run.guess.text}” — ${run.guess.ok ? '맞았어요' : '방금 본 결과와 달랐어요'}</p>` : ''}`,
    do: (s) => `<p class="stage-kind">직접 해 보기</p>${heading(s.text)}
      ${s.place ? `<div class="stage-chips" role="group" aria-label="붙일 원소">${s.place.map((el, i) => `<button type="button" data-element="${el}" aria-pressed="${i === 0}">${el}</button>`).join('')}</div>` : ''}
      ${s.bond ? '<button type="button" data-cycle>결합 차수 바꾸기</button>' : ''}
      ${s.torsion ? `${curveSvg(s.torsion)}<label>이면각 <output id="stage-angle"></output><input id="stage-torsion" type="range" min="-180" max="180" step="5"></label>` : ''}
      ${s.mirror ? `<label>거울상 돌리기 <output id="stage-overlap"></output><input id="stage-mirror" type="range" min="0" max="360" step="5" value="${run.angle}"></label>` : ''}
      ${s.labels ? '<button type="button" data-away>4번을 뒤로 보내고 보기</button>' : ''}
      ${s.readout ? '<p id="stage-readout" role="status"></p>' : ''}
      ${s.place || s.pick ? '<details><summary>목록에서 원자 고르기</summary><div id="stage-atoms" class="stage-chips"></div></details>' : ''}`,
  };

  // 앱의 render()가 끝날 때마다 불린다. 목표 판정은 여기 한 곳에서만 한다.
  function onRender() {
    const step = run?.stage.steps[run.index];
    if (step?.kind !== 'do') return;
    const mol = host.mol();
    const selection = host.selection();
    if (step.readout) $('stage-readout').textContent = READOUT[step.readout](mol, selection);
    if ($('stage-atoms')) $('stage-atoms').innerHTML = mol.atoms.map((a, i) => `<button type="button" data-atom="${i}">${a.el}${i}</button>`).join('');
    if (step.torsion) {
      const deg = Math.round(measure(mol, step.torsion.atoms));
      $('stage-torsion').value = deg;
      $('stage-angle').textContent = `${deg}°`;
      moveDot(step.torsion.curve, deg);
    }
    if (run.done || !checkGoal(step.goal, { mol, selection, visited: run.visited, companion: run.companion })) return;
    run.done = true;
    feedback('좋아요! 목표를 달성했어요.', true);
    $('stage-hint').hidden = true;
    $('stage-next').disabled = false;
    if (step.relax) host.relax();
  }

  function spin(step, angle) {
    run.angle = angle;
    run.visited.push(angle);
    const mol = host.mol();
    run.companion = mirrorOverlay(mol, step.mirror.center, step.mirror.axis, angle);
    const count = overlapCount(mol, run.companion);
    run.best = Math.max(run.best, count);
    $('stage-overlap').textContent = `겹친 원자 ${count}/${mol.atoms.length} · 최고 ${run.best}`;
    host.decorate({ companion: run.companion });
    host.refresh();
  }

  function feedback(text, ok) {
    $('stage-feedback').textContent = text;
    $('stage-feedback').className = ok ? 'ok' : 'retry';
    host.sound(ok);
  }

  function answer(index, button) {
    const step = run.stage.steps[run.index];
    if (step.kind === 'predict') {
      run.guess = { text: step.options[index], ok: index === step.answer };
      advance();
      return;
    }
    if (run.done) return;
    const option = step.options[index];
    button.classList.add(option.ok ? 'right' : 'wrong');
    button.disabled = !option.ok;
    if (option.ok) { run.done = true; $('stage-next').disabled = false; } else run.mistakes += 1;
    feedback(option.why, Boolean(option.ok));
  }

  function finish() {
    const stars = starsFor(run.mistakes);
    const { stage } = run;
    const before = progress();
    const after = recordStage(before, stage.id, stars);
    save(after);
    const world = WORLDS.find((w) => w.id === stage.world);
    const conquered = stage.boss && world.stages.every((s) => after.stages[s.id]) && !before.stages[stage.id];
    const next = STAGES[STAGES.indexOf(stage) + 1];
    host.decorate({});
    host.arm({ tool: 'view' });
    $('stage-progress').value = 1;
    $('stage-body').innerHTML = `<div class="stage-clear"><p class="stage-stars" aria-label="별 ${stars}개">${starText(stars)}</p>${heading(conquered ? `월드 정복! ${world.title}` : '스테이지 클리어!')}<p>해낸 것: ${stage.goal}</p><button type="button" data-again>다시 풀기</button>${next ? `<button type="button" class="primary" data-go="${next.id}">다음: ${next.title}</button>` : '<p>준비된 스테이지를 모두 깼어요.</p>'}</div>`;
    $('stage-feedback').textContent = '';
    $('stage-feedback').className = '';
    for (const id of ['stage-hint', 'stage-reset', 'stage-undo', 'stage-next']) $(id).hidden = true;
    $('stage-body').querySelector('h3').focus();
    host.sound(true);
  }

  $('stage-open').addEventListener('click', openMap);
  $('stage-map-close').addEventListener('click', () => map.close());
  $('stage-worlds').addEventListener('click', (ev) => {
    const node = ev.target.closest('[data-stage]');
    if (node) start(node.dataset.stage);
  });
  $('stage-leave').addEventListener('click', leave);
  $('stage-next').addEventListener('click', advance);
  $('stage-undo').addEventListener('click', () => host.undo());
  $('stage-reset').addEventListener('click', () => { run.done = false; $('stage-next').disabled = true; $('stage-feedback').textContent = ''; $('stage-feedback').className = ''; host.load(run.start()); host.refresh(); });
  $('stage-hint').addEventListener('click', () => {
    run.mistakes += 1;
    $('stage-hint').hidden = true;
    $('stage-feedback').textContent = run.stage.steps[run.index].hint;
    $('stage-feedback').className = 'retry';
  });
  $('stage-body').addEventListener('input', (ev) => {
    const step = run.stage.steps[run.index];
    if (ev.target.id === 'stage-torsion') host.rotate(step.torsion.atoms, Number(ev.target.value));
    if (ev.target.id === 'stage-mirror') spin(step, Number(ev.target.value));
  });
  $('stage-body').addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const step = run.stage.steps[run.index];
    if (b.dataset.option) answer(Number(b.dataset.option), b);
    if (b.dataset.element) {
      host.arm({ tool: 'place', element: b.dataset.element });
      b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }
    if ('cycle' in b.dataset) host.cycleBond(step.bond);
    if (b.dataset.atom) host.activate(Number(b.dataset.atom));
    if ('away' in b.dataset) {
      const low = cipLabels(host.mol()).find((l) => l.text === '4');
      if (low) host.reorient(orientAway(host.mol(), low.center, low.atom));
    }
    if ('again' in b.dataset) start(run.stage.id);
    if (b.dataset.go) start(b.dataset.go);
  });
}
```

- [ ] **Step 4: 스타일** — `src/stages.css`

```css
#stage-open { color: var(--primary-fg); background: var(--primary); font-weight: 650; }
#stage-map { width: min(720px, calc(100vw - 20px)); max-height: 92dvh; padding: 18px; border: 1px solid var(--glass-border); border-radius: 24px; color: var(--fg); background: var(--surface); }
#stage-map::backdrop { background: rgba(5, 7, 13, .5); }
.stage-map-head { display: flex; align-items: center; gap: 12px; position: sticky; top: -18px; z-index: 1; padding: 10px 0; background: var(--surface); }
.stage-map-head h1 { margin: 0 auto 0 0; font-size: 20px; }
.stage-world h2 { font-size: 15px; letter-spacing: 0; text-transform: none; color: var(--fg); }
.stage-world ol { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 0; padding: 0; list-style: none; }
.stage-world li { display: grid; justify-items: center; align-content: start; gap: 4px; text-align: center; font-size: 12.5px; }
.stage-world li:nth-child(even) { margin-top: 22px; }
.stage-world small { color: var(--muted-fg); }
.stage-node { width: 68px; height: 68px; border-radius: 50%; font-size: 16px; border: 2px solid color-mix(in srgb, var(--fg) 14%, transparent); }
.stage-node.boss { border-radius: 22px; }
.stage-node.cleared { color: #1c1917; background: #facc15; }
.stage-node.next { color: var(--primary-fg); background: var(--primary); box-shadow: 0 0 0 6px color-mix(in srgb, var(--primary) 22%, transparent); }
.stage-node:disabled { opacity: .5; cursor: not-allowed; }
.stage-badge { padding: 2px 8px; border-radius: 999px; color: #1c1917; background: #facc15; font-size: 11px; }

#stage-player[hidden] { display: none; }
#stage-player { display: flex; flex-direction: column; gap: 10px; min-height: 0; padding: 14px 18px; border: 1px solid var(--glass-border); border-radius: 22px; background: var(--surface); box-shadow: var(--shadow-md); overflow-y: auto; }
#stage-player header { display: flex; align-items: center; gap: 10px; padding: 0; border: 0; box-shadow: none; background: none; -webkit-backdrop-filter: none; backdrop-filter: none; }
#stage-player header strong { margin-right: auto; }
#stage-progress { width: 100%; height: 8px; border: 0; border-radius: 999px; overflow: hidden; appearance: none; background: color-mix(in srgb, var(--fg) 12%, transparent); }
#stage-progress::-webkit-progress-bar { background: transparent; }
#stage-progress::-webkit-progress-value { background: var(--success); }
#stage-progress::-moz-progress-bar { background: var(--success); }
#stage-body { flex: 1; }
#stage-body [data-cycle], #stage-body [data-away], .stage-chips button { min-height: 44px; border: 1px solid color-mix(in srgb, var(--fg) 18%, transparent); }
#stage-body h3 { margin: 4px 0 12px; font-size: 17px; line-height: 1.45; outline: none; }
#stage-body label { display: grid; gap: 6px; margin-top: 8px; font-size: 13px; }
#stage-body input[type="range"] { width: 100%; min-height: 32px; }
.stage-kind { margin: 0; color: var(--primary); font-size: 12px; font-weight: 650; }
.stage-guess { padding: 10px 12px; border-radius: 12px; background: color-mix(in srgb, var(--primary) 10%, transparent); }
.stage-options { display: grid; gap: 8px; }
.stage-options button { min-height: 48px; padding: 10px 14px; border: 1px solid color-mix(in srgb, var(--fg) 18%, transparent); border-radius: 14px; font-size: 14px; text-align: left; }
.stage-options .right { border-color: var(--success); background: color-mix(in srgb, var(--success) 22%, transparent); }
.stage-options .wrong { border-color: var(--danger); text-decoration: line-through; }
.stage-chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0; }
.stage-chips button { min-width: 44px; border-radius: 14px; }
.stage-chips button[aria-pressed="true"] { color: var(--primary-fg); background: var(--primary); }
.stage-curve { width: 100%; }
.stage-curve path { fill: none; stroke: var(--primary); stroke-width: 3; }
.stage-curve .compare { stroke: var(--muted-fg); stroke-width: 2; stroke-dasharray: 4 4; }
.stage-curve circle { fill: var(--accent); stroke: var(--surface); stroke-width: 2; }
#stage-readout { font: 600 13px/1.5 var(--font-mono); }
#stage-feedback { min-height: 1.5em; margin: 0; }
#stage-feedback.ok::before { content: '✓ '; color: var(--success); font-weight: 700; }
#stage-feedback.retry::before { content: '→ '; color: var(--accent); font-weight: 700; }
.stage-actions { display: flex; gap: 8px; }
.stage-actions button { min-height: 44px; }
#stage-next, .stage-clear .primary { color: var(--primary-fg); background: var(--primary); }
#stage-next { margin-left: auto; }
#stage-next:disabled { opacity: .4; }
.stage-clear { display: grid; gap: 10px; justify-items: center; text-align: center; }
.stage-clear button { min-height: 44px; }
.stage-stars { margin: 0; color: #eab308; font-size: 44px; animation: stage-pop .4s var(--ease-out); }
@keyframes stage-pop { from { transform: scale(.6); opacity: 0; } }

/* 스테이지 중에는 뷰어와 플레이어만 남긴다. */
#stage-player [hidden] { display: none !important; }
body[data-stage="on"] { grid-template-rows: minmax(0, 1fr); }
body[data-stage="on"] > :is(#app-header, #toolbar, #toolhint, aside), body[data-stage="on"] :is(#stability, #warnlayer, #legend, #mobile-view-actions) { display: none; }

@media (max-width: 720px) {
  .stage-world ol { grid-template-columns: repeat(2, 1fr); }
  body[data-stage="on"] #viewer { inset: 8px 8px auto; height: 44dvh; }
  #stage-player { position: fixed; z-index: var(--z-panel); inset: calc(44dvh + 16px) 8px max(8px, env(safe-area-inset-bottom)); padding: 12px 14px; }
  #stage-player header { position: static; min-height: 0; }
  #stage-player header > * { display: revert !important; }
}
@media (prefers-reduced-motion: reduce) { .stage-stars { animation: none; } }
```

- [ ] **Step 5: 앱·마크업·서비스 워커 연결** (Task 1이 적용된 상태 기준)

```diff
--- a/src/app.js
+++ b/src/app.js
@@ -15,6 +15,8 @@
 import { initCatalog } from './catalog.js';
 import { amideSites, compareStructuralIsomerCandidate, electrostaticContacts, formalChargeSummary, nucleobaseLabels, peptideBackboneTorsions, predictedIrBands, protonNmrSignals, qualitativePartialCharges, scanTorsion, stereochemicalAssignments, summarizeStructure, torsionInterpretation } from './learning.js';
 import { createMenuSelect } from './menu-select.js';
+import { initStages } from './stage-ui.js';
+import { cipLabels } from './stage-engine.js';
 
 const ELEMENTS = ['H', 'C', 'N', 'O', 'F', 'S', 'P', 'Cl', 'Si', 'B', 'Br', 'I'];
 
@@ -48,8 +50,10 @@
 // render()가 불릴 때마다 동기로 쓰면(마우스 이동·슬라이더 한 칸마다) 문자열 직렬화 +
 // localStorage 쓰기가 프레임을 막는다. 마지막 조작에서 400 ms 뒤 한 번만 쓴다.
 let saveTimer;
+let stageSession = null; // 학습 스테이지 중이면 자유 조립 분자(saved)와 화면 장식(decor)을 보관한다.
 function saveLocal() {
   clearTimeout(saveTimer);
+  if (stageSession) return; // 스테이지 분자가 사용자의 작업을 덮어쓰지 않게 한다.
   saveTimer = setTimeout(() => {
     try { localStorage.setItem(LS_KEY, encodeState(state.mol)); }
     catch { /* 용량 초과·프라이빗 모드 등은 무시한다. 저장 실패가 앱을 막으면 안 된다. */ }
@@ -231,6 +235,8 @@
     stick: { radius: 0.14, colorfunc: (atom) => colors[atom.serial] },
   });
 
+  drawStageDecor();
+
   // 선택 표시는 원자를 덮는 반투명 구가 아니라 원자 위에 뜨는 순서 배지다 — 구는 원소 색과
   // 모양을 가렸고, 무엇보다 "몇 번째로 고른 원자인지"를 보여주지 못했다(이면각은 순서가
   // 의미를 갖는다: i-j-k-l).
@@ -276,6 +282,7 @@
   updateHistoryControls();
   renderMaterialControls();
   saveLocal();
+  stageSession?.onRender();
 }
 
 // 문제 원자의 3D 좌표를 화면 좌표로 옮겨 글로우 div를 얹는다. modelToScreen은 페이지
@@ -1885,6 +1892,8 @@
     if (ev.shiftKey) heldKeys.add('shift'); else heldKeys.delete('shift');
     return;
   }
+  // 스테이지에서는 카메라와 실행 취소만 남긴다. 원소·삭제·복제 단축키는 목표를 우회할 수 있다.
+  if (stageSession && !((ev.ctrlKey || ev.metaKey) && k === 'z')) return;
   if (ev.key === 'Escape') {
     state.selection = [];
     state.selectedBond = null;
@@ -2067,6 +2076,104 @@
 
 initCatalog();
 
+// ---- 학습 스테이지 연결 -----------------------------------------------------
+// stage-ui.js는 이 host를 통해서만 뷰어·분자를 만진다. 조립·선택 동작은 자유 조립과 같은 함수를 쓴다.
+function drawStageDecor() {
+  const { companion, labels } = stageSession?.decor ?? {};
+  if (companion) {
+    viewer.addModel(toXYZ(companion), 'xyz').setStyle({}, {
+      sphere: { radius: 0.24, opacity: 0.75, colorfunc: (atom) => CPK_COLOR[companion.atoms[atom.serial].el] },
+      stick: { radius: 0.07, color: '#a855f7' },
+    });
+  }
+  for (const { atom, text } of labels ? cipLabels(state.mol) : []) {
+    const [x, y, z] = state.mol.atoms[atom].pos;
+    overlayLabels.push(viewer.addLabel(text, {
+      position: { x, y, z }, backgroundColor: '#7c3aed', backgroundOpacity: 0.95,
+      fontColor: '#ffffff', fontSize: 14, borderThickness: 0, alignment: 'center', inFront: true,
+    }));
+  }
+}
+
+function stageLoad(mol) {
+  state.mol = mol;
+  Object.assign(state, { selection: [], selectedBond: null, snapState: {}, undoStack: [], redoStack: [], undoLabels: [], redoLabels: [] });
+  clearGhost();
+  closeSlotRing();
+  closeAnchorCandidates();
+  firstRender = true;
+}
+
+initStages({
+  begin(onRender) {
+    if (!stageSession) {
+      clearTimeout(saveTimer);
+      const saved = encodeState(state.mol);
+      try { localStorage.setItem(LS_KEY, saved); } catch { /* 저장 불가여도 메모리의 saved로 복원한다 */ }
+      stageSession = { saved, educationalSketch: state.mol.educationalSketch, element: state.element };
+      if (state.flat) $('view2d').click();
+      document.body.dataset.stage = 'on';
+    }
+    stageSession.onRender = onRender;
+    stageSession.decor = {};
+    viewer.resize();
+  },
+  end() {
+    const { saved, educationalSketch, element } = stageSession;
+    stageSession = null;
+    delete document.body.dataset.stage;
+    const mol = decodeState(saved);
+    if (educationalSketch) mol.educationalSketch = true;
+    stageLoad(mol);
+    state.element = element;
+    setTool('view');
+    viewer.resize();
+    checkSnaps();
+    render();
+  },
+  load: stageLoad,
+  refresh: render,
+  arm({ tool, element }) {
+    if (element) state.element = element;
+    setTool(tool);
+  },
+  decorate(decor) { stageSession.decor = decor; },
+  mol: () => state.mol,
+  selection: () => state.selection,
+  undo,
+  rotate(atoms, deg) { setDihedral(state.mol, atoms, deg); render(); },
+  cycleBond([i, j]) { handleBondOrderClick(bondFor(i, j)); },
+  activate(i) {
+    if (state.tool !== 'place') { handleAtomClick(i, false); return; }
+    if (previewAttach(i, state.element).reason === 'substitute') substituteAtom(i);
+    else attachAtom(i);
+  },
+  reorient(positions) {
+    positions.forEach((pos, i) => { state.mol.atoms[i].pos = pos; });
+    const view = viewer.getView();
+    viewer.setView([0, 0, 0, view[3], 0, 0, 0, 1]);
+    viewer.center();
+    render();
+  },
+  // 목표 달성 뒤 최적화 궤적을 짧게 재생해 모양이 바뀌는 과정을 보여 준다.
+  relax() {
+    const mol = state.mol;
+    const { trajectory } = minimize(mol, { recordTrajectory: true });
+    const last = trajectory.length - 1;
+    if (last < 1 || prefersReducedMotion()) { render(); return; }
+    const t0 = performance.now();
+    const frame = (now) => {
+      if (state.mol !== mol) return;
+      const k = Math.min(last, Math.max(0, Math.round(((now - t0) / 900) * last)));
+      trajectory[k].positions.forEach((pos, i) => { mol.atoms[i].pos = [...pos]; });
+      render();
+      if (k < last) requestAnimationFrame(frame);
+    };
+    requestAnimationFrame(frame);
+  },
+  sound: (ok) => playClick(ok ? 1320 : 180),
+});
+
 // 진입 시 우선순위: URL 해시 > localStorage > 기본 프리셋. 손상된 링크/저장값은
 // 조용히 무시하고 다음 우선순위로 넘어간다.
 // decodeStateAsync는 압축 해시일 때만 실제로 await하며(비압축·해시 없음 경로는
--- a/index.html
+++ b/index.html
@@ -28,6 +28,7 @@
 </script>
 <script src="https://cdn.jsdelivr.net/npm/3dmol@3.0.0/build/3Dmol-min.js" integrity="sha384-im1q6KeE/I9CzisqKyDaaKEOraUbZkj2RCRtmq8lpMuZJTjPhLB1xXd8ZzMhxX3R" crossorigin="anonymous"></script>
 <link rel="stylesheet" href="src/catalog.css">
+<link rel="stylesheet" href="src/stages.css">
 <style>
   :root {
     color-scheme: light dark;
@@ -598,7 +599,7 @@
       min-height: 54px; padding: 8px 10px; border-radius: 18px;
       flex-wrap: nowrap; gap: 8px;
     }
-    header > :not(strong):not(#theme-toggle):not(#mobile-more):not(#mobile-status):not(#level-toggle) { display: none; }
+    header > :not(strong):not(#theme-toggle):not(#mobile-more):not(#mobile-status):not(#level-toggle):not(#stage-open) { display: none; }
     #level-toggle { min-height: 44px; padding: 0 12px; flex-shrink: 0; font-size: 12px; }
     header strong { min-width: 0; margin-right: 0; font-size: 15px; white-space: nowrap; }
     #mobile-status { display: inline-flex; min-width: 0; flex: 1; color: var(--muted-fg); font: 600 10px/1.2 var(--font-mono); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
@@ -687,6 +688,7 @@
 <header id="app-header">
   <strong>mol-craft</strong>
   <span id="mobile-status" role="status" aria-live="polite">온라인 · 이 기기에 저장됨</span>
+  <button id="stage-open" type="button" aria-haspopup="dialog">스테이지</button>
   <select id="preset"></select>
   <button id="level-toggle" type="button" aria-pressed="false" title="심화 분석 도구(에너지·분광학·배좌 등) 표시 전환">기초 모드</button>
   <select id="colorby" data-advanced title="원자 색을 무엇으로 칠할지">
@@ -792,6 +794,22 @@
     <section class="model-limit"><h2>계산 모델의 경계</h2><p>표시는 UFF 기반의 기하·상대 에너지·비결합 접촉을 학습용으로 해석합니다. 용매 효과, 전자 비편재화, 반응 경로, 수율과 정량 활성화 장벽은 직접 예측하지 않습니다.</p></section>
   </div>
 </aside>
+<section id="stage-player" aria-label="학습 스테이지" hidden>
+  <header><strong id="stage-title"></strong><button id="stage-leave" type="button">나가기</button></header>
+  <progress id="stage-progress" max="1" value="0" aria-label="스테이지 진행"></progress>
+  <div id="stage-body"></div>
+  <p id="stage-feedback" role="status" aria-live="polite"></p>
+  <div class="stage-actions">
+    <button id="stage-hint" type="button">힌트</button>
+    <button id="stage-undo" type="button">되돌리기</button>
+    <button id="stage-reset" type="button">처음부터</button>
+    <button id="stage-next" type="button">계속</button>
+  </div>
+</section>
+<dialog id="stage-map" aria-labelledby="stage-map-title">
+  <div class="stage-map-head"><h1 id="stage-map-title">학습 스테이지</h1><span id="stage-total"></span><button id="stage-map-close" type="button">닫기</button></div>
+  <div id="stage-worlds"></div>
+</dialog>
 <section id="mobile-more-sheet" role="dialog" aria-modal="true" aria-labelledby="mobile-more-title" hidden>
   <div class="mobile-sheet-heading"><div><strong id="mobile-more-title">추가 도구</strong><p>현재 구조에 적용할 작업을 고르세요.</p></div><button id="mobile-more-close" type="button" aria-label="추가 도구 닫기">닫기</button></div>
   <div class="mobile-more-grid">
--- a/service-worker.js
+++ b/service-worker.js
@@ -1,9 +1,10 @@
-const CACHE_NAME = 'mol-craft-shell-v3';
+const CACHE_NAME = 'mol-craft-shell-v4';
 const APP_SHELL = [
   './', './index.html', './offline.html', './manifest.webmanifest', './icons/mol-craft-icon.svg',
   './src/app.js', './src/io.js', './src/uff.js', './src/model.js', './src/snap.js', './src/params.js',
   './src/presets.js', './src/geom.js', './src/share.js', './src/sketch2d.js', './src/catalog.js',
-  './src/catalog.css', './src/learning.js', './src/menu-select.js'
+  './src/catalog.css', './src/learning.js', './src/menu-select.js',
+  './src/stages.js', './src/stage-engine.js', './src/stage-ui.js', './src/stages.css'
 ];
 const VIEWER_LIB = 'https://cdn.jsdelivr.net/npm/3dmol@3.0.0/build/3Dmol-min.js';
 
```

- [ ] **Step 6: 통과 확인**

Run: `node --test`
Expected: 229 pass / 0 fail

- [ ] **Step 7: 커밋**

```bash
git add src/stage-ui.js src/stages.css src/app.js index.html service-worker.js test/stage-ui.test.js
git commit -m "feat: 학습 스테이지 지도와 플레이어 연결"
```

---

### Task 5: 브라우저 전체 풀이, 내용 검수, 문서

**Files:**
- Create: `scripts/verify-stages.cjs`
- Modify: `README.md` (`## 조작법` 바로 앞에 절 추가)

**Interfaces:**
- Consumes: 완성된 앱
- Produces: `node scripts/verify-stages.cjs [desktop|mobile] [스크린샷 폴더]`. 성공하면 종료 코드 0

- [ ] **Step 1: 전체 풀이 스크립트 작성** — `scripts/verify-stages.cjs`

```js
// 학습 스테이지 12개를 실제 브라우저에서 끝까지 푼다. 사용: node scripts/verify-stages.cjs [desktop|mobile] [스크린샷 폴더]
// playwright가 전역 설치된 환경에서만 실행한다(저장소 의존성이 아니며 CI에서 돌리지 않는다).
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { existsSync, readFileSync, statSync } = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const mobile = process.argv[2] === 'mobile';
const shots = process.argv[3];
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };
const CDN = 'https://cdn.jsdelivr.net/npm/3dmol@3.0.0/build/3Dmol-min.js';

const server = createServer((req, res) => {
  const url = req.url.split('?')[0];
  const file = path.join(root, url === '/' ? 'index.html' : url);
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});

(async () => {
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const lib = Buffer.from(await (await fetch(CDN)).arrayBuffer());
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  try {
    const context = await browser.newContext({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: mobile, isMobile: mobile, serviceWorkers: 'block',
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    await page.route(CDN, (route) => route.fulfill({ body: lib, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
    // 모듈 안의 viewer/state는 전역이 아니므로 검증용으로만 노출한다.
    await page.route('**/src/app.js', (route) => route.fulfill({ contentType: 'text/javascript', body: `${readFileSync(path.join(root, 'src/app.js'), 'utf8')}\nwindow.__probe = { state, viewer };` }));
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => window.__probe && localStorage.getItem('molcraft:last'));
    const before = await page.evaluate(() => localStorage.getItem('molcraft:last'));

    const visible = async (selector) => { const el = await page.$(selector); return el && await el.isVisible() ? el : null; };
    // 화면의 원자를 실제로 누른다. 터치에서는 겹친 후보 → 자리 순서로 이어 고른다.
    const press = async (atom) => {
      const [x, y] = await page.evaluate((i) => {
        const [px, py, pz] = window.__probe.state.mol.atoms[i].pos;
        const s = window.__probe.viewer.modelToScreen({ x: px, y: py, z: pz });
        return [s.x - scrollX, s.y - scrollY];
      }, atom);
      if (!mobile) { await page.mouse.move(x - 3, y); await page.mouse.move(x, y); await page.mouse.click(x, y); await page.waitForTimeout(60); return; }
      await page.touchscreen.tap(x, y);
      await page.waitForTimeout(80);
      await (await visible(`[data-anchor-candidate="${atom}"], [data-selection-candidate="${atom}"]`))?.click();
      await page.waitForTimeout(80);
      await (await visible('.slot-button:not(.lonepair)'))?.click({ force: true });
      await page.waitForTimeout(80);
    };
    const element = (el) => page.click(`#stage-body [data-element="${el}"]`);
    const lastH = () => page.evaluate(() => window.__probe.state.mol.atoms.findLastIndex((a) => a.el === 'H'));
    const slide = (id, value) => page.evaluate(([target, v]) => {
      const input = document.getElementById(target);
      input.value = v;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, [id, value]);
    const spin = async () => { for (let a = 0; a <= 360; a += 10) await slide('stage-mirror', a); };
    const cycle = () => page.click('#stage-body [data-cycle]');
    const ring = (kind) => page.evaluate(async (k) => {
      const { axialEquatorialLabels } = await import('./src/learning.js');
      return axialEquatorialLabels(window.__probe.state.mol).find((l) => l.kind === k).substituent;
    }, kind);
    const swap = (pairs) => async () => { for (const [el, atom] of pairs) { await element(el); await press(atom); } };
    const list = (atom) => page.evaluate((i) => document.querySelector(`#stage-atoms [data-atom="${i}"]`).click(), atom);

    const actions = {
      '1-1': [async () => { for (let k = 0; k < 4; k++) await press(0); }],
      '1-2': [async () => { await press(0); await press(0); }, async () => { for (let k = 0; k < 3; k++) await press(0); }],
      '1-3': [cycle, async () => { await cycle(); await cycle(); }],
      '1-4': [async () => { await element('C'); await list(1); await element('O'); await list(await lastH()); },
        async () => { await element('O'); await list(1); const h = await lastH(); await element('C'); await list(h); }],
      '2-4': [async () => list(await ring('axial')), async () => list(await ring('equatorial')), async () => list(await ring('equatorial'))],
      '3-1': [spin, spin],
      '3-2': [swap([['F', 2], ['Cl', 1], ['Br', 3]]), swap([['F', 1], ['Cl', 2], ['Br', 3]])],
      '3-3': [swap([['Cl', 2], ['Cl', 4]]), swap([['Cl', 2], ['Cl', 5]])],
      '3-4': [() => list(8), () => list(7)],
    };

    await page.click('#stage-open');
    if (shots) await page.screenshot({ path: path.join(shots, 'map.png') });
    const stages = await page.evaluate(async () => (await import('./src/stages.js')).STAGES.map((s) => ({
      id: s.id, steps: s.steps.map((x) => ({ kind: x.kind, answer: x.answer, target: x.goal?.target, ok: x.kind === 'quiz' ? x.options.findIndex((o) => o.ok) : null })),
    })));
    for (const [index, stage] of stages.entries()) {
      await page.click(index ? `[data-go="${stage.id}"]` : `[data-stage="${stage.id}"]`);
      let done = 0;
      for (const [k, step] of stage.steps.entries()) {
        if (step.kind === 'predict') { await page.click(`[data-option="${step.answer}"]`); continue; }
        if (step.kind === 'quiz') await page.click(`[data-option="${step.ok}"]`);
        if (step.kind === 'do') {
          assert.ok(await page.isDisabled('#stage-next'), `${stage.id} ${k}: 조작 전에는 잠겨 있어야 한다`);
          const act = actions[stage.id]?.[done++];
          if (act) await act(); else await slide('stage-torsion', step.target);
          if (shots) { await page.waitForTimeout(1000); await page.screenshot({ path: path.join(shots, `${stage.id}-${k}.png`) }); }
        }
        assert.equal(await page.isDisabled('#stage-next'), false, `${stage.id} ${k}: 목표에 도달하지 못했다`);
        await page.click('#stage-next');
      }
      assert.match(await page.textContent('.stage-clear'), /★★★/, stage.id);
    }
    await page.click('#stage-leave');
    await page.click('#stage-map-close');
    await page.waitForTimeout(600);
    const after = await page.evaluate(() => ({
      saved: localStorage.getItem('molcraft:last'), stars: Object.values(JSON.parse(localStorage.getItem('molcraft:progress')).stages),
      overflow: document.documentElement.scrollWidth - innerWidth,
    }));
    assert.equal(after.saved, before, '자유 조립 분자가 그대로 돌아와야 한다');
    assert.deepEqual(after.stars, Array(12).fill(3));
    assert.ok(after.overflow <= 0, '가로 스크롤이 없어야 한다');
    assert.deepEqual(errors, []);
    console.log(`${mobile ? 'mobile' : 'desktop'}: 12개 스테이지 통과`);
  } finally { await browser.close(); server.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
```

- [ ] **Step 2: 데스크톱·모바일 실행**

```bash
node scripts/verify-stages.cjs desktop
```

```bash
node scripts/verify-stages.cjs mobile
```

Expected: 각각 `desktop: 12개 스테이지 통과`, `mobile: 12개 스테이지 통과`. 스크립트는 콘솔 오류 0건, 가로 스크롤 없음, 조립하던 분자의 복원까지 확인한다.

- [ ] **Step 3: 눈으로 확인**

`mkdir -p /tmp/stage-shots && node scripts/verify-stages.cjs desktop /tmp/stage-shots`로 화면을 저장하고 다음을 본다.

- 3-2: "4번을 뒤로 보내고 보기"를 누르면 1→2→3이 R에서 시계 방향으로 보인다(직접 눌러 확인).
- 3-1: 원래 분자와 보라색 거울상이 구별된다.
- 다크 테마의 지도에서 잠긴 칸과 열린 칸이 구별된다.
- 키보드만으로 지도 열기 → 1-1 풀기("목록에서 원자 고르기" 사용) → 나가기가 된다.

- [ ] **Step 4: 화학 내용 검수**

화면에 나오는 수치를 원전과 대조한다. 확인하지 못한 값은 문장에서 뺀다.

| 값 | 위치 | 근거 |
|---|---|---|
| 에테인 장벽 2.9, gauche 0.9, 메틸 1.7, tBu 약 4.9 kcal/mol | 2-1, 2-2, 2-4 | KB ch02 |
| 1.54 / 1.34 / 1.20 Å, C=C 장벽 약 65 kcal/mol | 1-3, 2-3 | KB ch03 |
| 에탄올 끓는점 약 78 °C | 1-4 | KB ch07 |
| 암모니아 약 107°, 물 104.5°, 다이메틸 에터 약 −24 °C | 1-2, 1-4 | KB에서 직접 확인되지 않음. 데이터베이스(NIST 등)에서 확인할 것 |

문항의 설명과 오답 이유는 유기화학을 가르치는 사람 1명 이상이 읽는다.

- [ ] **Step 5: README 추가**

````markdown
## 학습 스테이지

헤더의 `스테이지` 버튼으로 연다. 예측 → 3D 조작 → 개념 정리 → 확인 문제 순서로 진행하며, 앞 스테이지를 깨야 다음이 열린다.

- 콘텐츠는 `src/stages.js`에 데이터로만 추가한다. 새 판정이 필요할 때만 `src/stage-engine.js`의 `CHECKS`에 함수를 더한다.
- 진행도는 이 기기의 `localStorage`(`molcraft:progress`)에만 저장된다. 스테이지에 들어가도 조립하던 분자는 보존되지만 실행 취소 기록은 비워진다.
- 비틀림 곡선은 UFF 완화 스캔을 미리 계산한 값이며 `test/stages.test.js`가 엔진과 대조한다. 높이는 정성적으로만 읽는다.
- 브라우저 전체 풀이 검증(Playwright 전역 설치 필요): `node scripts/verify-stages.cjs desktop`, `node scripts/verify-stages.cjs mobile`
````

- [ ] **Step 6: 최종 확인과 커밋**

Run: `node --test`
Expected: 229 pass / 0 fail

```bash
git add scripts/verify-stages.cjs README.md
git commit -m "docs: 학습 스테이지 사용법과 전체 풀이 검증 추가"
```

---

## 4. 확장 전 관문: 사용자 관찰

월드 4를 만들기 전에 실제 학습자 5명이 월드 1을 푸는 모습을 도움 없이 지켜본다.

| 관찰 | 통과 기준(제안) | 미달 시 |
|---|---|---|
| 1-1을 설명 없이 끝냄 | 5명 중 4명 | 첫 조작 안내를 고친다 |
| 월드 1 완주 | 5명 중 3명 | 멈춘 단계의 분량·난이도를 줄인다 |
| "CH₂Cl₂가 왜 한 종류인지" 자기 말로 설명 | 5명 중 3명 | 개념 정리와 문제를 고친다 |

기준값은 연구 결과가 아니라 출발점으로 정한 값이다. 화면 밖에서 관찰만 하며 데이터 수집 코드는 넣지 않는다.

## 5. 가정과 알려진 한계

- 진행도는 기기별이다. 브라우저 데이터를 지우면 사라진다.
- 스테이지 도중 나가면 그 스테이지는 처음부터 다시 한다. 진입 전의 실행 취소 기록도 비워진다.
- 객관식 정답은 브라우저 코드에서 볼 수 있다. 자기 학습용이며 평가·성적용이 아니다.
- 화면 낭독기로 3D 모양 자체를 전달하지는 못한다. 상태 문구와 목록 버튼만 제공한다.
- iOS Safari 실기기 확인은 이 계획의 자동 검증(Chromium)에 포함되지 않는다. 출시 전에 따로 확인한다.

## 6. 별도 수정 대상

- 심화 모드 비틀림 스캔의 뷰테인 에너지 순서 오류는 별도 수정 대상이다.
