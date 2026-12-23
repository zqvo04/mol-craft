import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { CURVES, STAGES, WORLDS } from '../src/stages/index.js';
import { SOURCES } from '../src/stage-sources.js';
import { evaluate, hintsOf, loadStart, mirrorOverlay } from '../src/stage-engine.js';
import { applyOp, parseSmiles } from '../src/stage-chem.js';
import { loadPreset } from '../src/presets.js';
import { setDihedral } from '../src/model.js';
import { MAX_VALENCE } from '../src/params.js';
import { minimize, scanDihedral } from '../src/uff.js';
import { depthProblems, shallowSolutions } from '../scripts/check-stage-depth.mjs';

// 월드가 늘어도 고칠 필요가 없다. 월드는 WORLDS에서, 정답 기록은 test/solutions에서 찾는다.
const folder = (path) => readdirSync(new URL(path, import.meta.url)).filter((name) => name.endsWith('.js'));
const SOLUTIONS = {};
for (const file of folder('./solutions')) {
  for (const [key, ops] of Object.entries((await import(`./solutions/${file}`)).default)) {
    assert.ok(!(key in SOLUTIONS), `${file}: ${key} 기록이 중복됩니다`);
    SOLUTIONS[key] = ops;
  }
}

const GRADES = ['rule', 'model', 'fact'];
const TOOLS = [...Object.keys(MAX_VALENCE), 'bond', 'erase', 'flip', '+', '-', 'benzene', 'cyclohexane'];
const READOUTS = ['domains', 'formula', 'rs', 'ez', 'bond', 'ringPick', 'ringMethyl', 'spectrum'];
const CLUES = ['ir', 'nmr', 'formula'];
const CHECKS_OF = {
  build: ['build', 'ringSubstituent'], transform: ['build', 'ringSubstituent'], riddle: ['build'], collect: ['collect'],
  pick: ['pick', 'pickRing'], torsion: ['dihedral'], mirror: ['overlap', 'sweep'],
};
const ASSEMBLY = ['build', 'transform', 'collect', 'riddle'];

const sentences = (text) => text.split(/[.!?](?:\s|$)/).filter((s) => s.trim()).length;
const within = (list, value, at, what) => assert.ok(list.includes(value), `${at}: ${what} '${value}'은(는) 쓸 수 없습니다`);
const text = (value, at, what) => assert.ok(typeof value === 'string' && value.trim(), `${at}: ${what}이(가) 필요합니다`);

test('월드: 번호 순서, ID, 보스 위치가 맞고 모든 월드 파일이 등록되어 있다', () => {
  const numbers = WORLDS.map((w) => Number(w.id.match(/^w(\d+)$/)?.[1]));
  assert.ok(numbers.every((n, k) => n >= 1 && (k === 0 || n > numbers[k - 1])), `월드 순서: ${WORLDS.map((w) => w.id)}`);
  assert.equal(folder('../src/stages').filter((name) => /^w\d+/.test(name)).length, WORLDS.length, 'src/stages/index.js에 등록하지 않은 월드 파일이 있습니다');
  assert.equal(new Set(STAGES.map((s) => s.id)).size, STAGES.length, '스테이지 ID가 겹칩니다');
  WORLDS.forEach((world, w) => {
    text(world.title, world.id, 'title');
    world.stages.forEach((stage, k) => {
      assert.equal(stage.id, `${numbers[w]}-${k + 1}`, `${world.id}: ${k + 1}번째 스테이지 ID`);
      assert.equal(stage.boss === true, k === world.stages.length - 1, `${stage.id}: 보스는 월드의 마지막 스테이지 하나입니다`);
    });
  });
  for (const stage of STAGES) assert.notEqual(stage.steps.at(-1).kind, 'read', `${stage.id}: 마지막 단계는 read일 수 없습니다`);
  for (const stage of STAGES) assert.ok(WORLDS.some((w) => w.id === stage.world.id && w.title === stage.world.title), stage.id);
});

// 화면은 이 문자열들을 innerHTML과 속성에 그대로 넣는다.
test('콘텐츠 문자열에는 마크업으로 읽힐 글자가 없다', () => {
  const visit = (value, at) => {
    if (typeof value === 'string') assert.doesNotMatch(value, /[<>"&]/, `${at}: < > " & 는 쓸 수 없습니다`);
    else if (value && typeof value === 'object') for (const [key, child] of Object.entries(value)) visit(child, `${at}.${key}`);
  };
  for (const world of WORLDS) {
    visit({ ...world, stages: [] }, world.id);
    for (const stage of world.stages) visit(stage, stage.id);
  }
});

test('정답 기록은 모두 실제 do 단계를 가리킨다', () => {
  for (const key of Object.keys(SOLUTIONS)) {
    const [id, index] = key.split('/');
    assert.equal(STAGES.find((s) => s.id === id)?.steps[index]?.kind, 'do', `${key}: 해당하는 do 단계가 없습니다`);
  }
});

// '문헌값'이라고 적은 단계는 어디서 온 값인지 보여야 하고, 나머지 등급에는 출처를 달지 않는다.
function checkSource(step, at) {
  assert.equal(Boolean(step.source?.length), step.grade === 'fact', `${at}: source는 문헌값 단계에만, 반드시 답니다`);
  for (const key of step.source ?? []) assert.ok(SOURCES[key], `${at}: 없는 출처 '${key}'`);
}

function checkRead(step, at) {
  text(step.title, at, 'title');
  text(step.body, at, 'body');
  within(GRADES, step.grade, at, 'grade');
  checkSource(step, at);
  assert.ok([...step.body].length <= 180, `${at}: 설명이 ${[...step.body].length}자입니다(180자 이내)`);
  assert.ok(sentences(step.body) <= 3, `${at}: 설명이 ${sentences(step.body)}문장입니다(3문장 이내)`);
}

function checkQuiz(step, at) {
  text(step.q, at, 'q');
  assert.ok(step.options?.length >= 2, `${at}: 보기가 둘 이상이어야 합니다`);
  assert.equal(step.options.filter((o) => o.ok).length, 1, `${at}: 정답은 하나여야 합니다`);
  step.options.forEach((o, k) => { text(o.t, at, `보기 ${k + 1}의 t`); text(o.why, at, `보기 ${k + 1}의 why`); });
}

function checkDo(step, at) {
  for (const field of ['text', 'feedback']) text(step[field], at, field);
  // hint는 한 문장이거나 문장 목록이다.
  assert.ok(hintsOf(step).length, `${at}: hint이(가) 필요합니다`);
  for (const hint of hintsOf(step)) text(hint, at, 'hint');
  within(GRADES, step.grade, at, 'grade');
  checkSource(step, at);
  assert.ok(sentences(step.feedback) <= 3, `${at}: 피드백이 ${sentences(step.feedback)}문장입니다(3문장 이내)`);
  within(Object.keys(CHECKS_OF), step.type, at, 'type');
  within(CHECKS_OF[step.type], step.goal?.check, at, `${step.type}의 goal.check`);
  if (step.readout !== undefined) within(READOUTS, step.readout, at, 'readout');
  for (const clue of step.clues ?? []) within(CLUES, clue, at, 'clues');
  if (step.type === 'riddle') assert.ok(step.clues?.length, `${at}: riddle에는 clues가 필요합니다`);
  if (step.extraClues !== undefined) {
    assert.ok(step.clues?.length && Array.isArray(step.extraClues) && step.extraClues.length, `${at}: extraClues는 clues와 함께 하나 이상 적습니다`);
    for (const clue of step.extraClues) text(clue, at, 'extraClues 항목');
  }
  if (ASSEMBLY.includes(step.type)) {
    assert.ok(step.tools?.length, `${at}: tools가 필요합니다`);
    for (const tool of step.tools) within(TOOLS, tool, at, '도구');
  } else {
    assert.equal(step.tools, undefined, `${at}: ${step.type}에는 tools를 쓰지 않습니다`);
    if (step.goal.check !== 'pick') assert.equal(step.wrong, undefined, `${at}: ${step.type}에는 wrong을 쓰지 않습니다`);
  }
  if (step.goal.check === 'pick') {
    // 어느 원자를 잘못 골라도 왜 아닌지 설명이 나와야 한다.
    const heavy = parseSmiles(step.start.smiles).atoms.map((_, i) => i).filter((i) => !step.goal.atoms.includes(i));
    assert.deepEqual((step.wrong ?? []).flatMap((w) => w.atoms).sort((a, b) => a - b), heavy, `${at}: wrong이 정답 아닌 원자를 하나씩 모두 다뤄야 합니다`);
  }
  if (step.type === 'torsion') {
    assert.deepEqual(step.torsion?.atoms, step.goal.atoms, `${at}: torsion.atoms와 goal.atoms가 같아야 합니다`);
    for (const curve of [step.torsion.curve, step.torsion.compare]) if (curve !== undefined) within(Object.keys(CURVES), curve, at, '곡선');
  }
  if (step.type === 'mirror') assert.ok(Number.isInteger(step.mirror?.center) && Number.isInteger(step.mirror?.axis), `${at}: mirror { center, axis }가 필요합니다`);
  const { items } = step.goal;
  for (const item of items ?? []) text(item.name, at, `${item.smiles}의 name`);
  if (items) assert.equal(new Set(items.map((x) => x.name)).size, items.length, `${at}: 수집 항목의 name이 겹칩니다`);
  const targets = [...(items ?? []), ...(step.goal.smiles ? [step.goal] : []), ...(step.goal.check === 'pick' ? [] : step.wrong ?? [])];
  for (const { smiles } of targets) assert.doesNotThrow(() => parseSmiles(smiles), `${at}: ${smiles}`);
}

const context = (mol, extra = {}) => ({ mol, selection: [], visited: [], companion: null, found: [], ...extra });

// 화면과 같은 순서로 기록을 재생하고 제출할 상태를 돌려준다.
function replay(step, start, ops, at) {
  const ctx = context(structuredClone(start));
  for (const [tool, ...args] of ops) {
    if (tool === 'torsion') {
      assert.ok(setDihedral(ctx.mol, step.torsion.atoms, args[0]), `${at}: 돌릴 수 없는 결합입니다`);
    } else if (tool === 'mirror') {
      ctx.visited.push(...args);
      ctx.companion = mirrorOverlay(ctx.mol, step.mirror.center, step.mirror.axis, args.at(-1));
    } else if (tool === 'pick') ctx.selection = [args[0]];
    else {
      assert.ok(step.tools?.includes(tool), `${at}: 기록이 tools에 없는 도구 '${tool}'을(를) 씁니다`);
      const result = applyOp(ctx.mol, tool, ...args);
      assert.ok(result.ok, `${at}: ${JSON.stringify([tool, ...args])} 거절 — ${result.reason}`);
      if (step.relax) minimize(ctx.mol);
    }
  }
  return ctx;
}

function playDo(step, start, at) {
  const idle = evaluate(step, context(structuredClone(start)));
  assert.ok(!idle.ok && !idle.found, `${at}: 시작 상태가 이미 정답입니다`);
  text(idle.message, at, '시작 상태로 제출했을 때의 안내');
  for (const wrong of step.wrong ?? []) {
    const what = `${at}: wrong ${wrong.smiles ?? `원자 ${wrong.atoms}`}`;
    text(wrong.say, at, `${what}의 say`);
    for (const ctx of wrong.atoms?.map((atom) => context(start, { selection: [atom] })) ?? [context(loadStart(wrong))]) {
      const result = evaluate(step, ctx);
      assert.ok(!result.ok && !result.found, `${what}은(는) 정답입니다`);
      assert.equal(result.message, wrong.say, `${what} 안내가 나오지 않습니다`);
    }
  }

  const solution = SOLUTIONS[at];
  assert.ok(solution, `${at}: test/solutions에 정답 기록이 없습니다`);
  if (step.type !== 'collect') {
    const ctx = replay(step, start, solution, at);
    const result = evaluate(step, ctx);
    assert.ok(result.ok, `${at}: 정답 기록이 통과하지 못합니다 — ${result.message}`);
    return ctx.mol;
  }
  const { items } = step.goal;
  assert.equal(solution.length, items.length, `${at}: 수집 항목마다 기록이 하나씩 필요합니다`);
  const found = [];
  solution.forEach((ops, k) => {
    const result = evaluate(step, { ...replay(step, start, ops, at), found: [...found] });
    assert.ok(result.found, `${at}: ${k + 1}번째 기록이 새 항목이 아닙니다 — ${result.message}`);
    assert.equal(result.ok, k === items.length - 1, `${at}: ${k + 1}번째 기록의 완료 여부`);
    found.push(result.found);
  });
  return null;
}

for (const world of WORLDS) {
  test(`${world.id} ${world.title}: 콘텐츠 형식이 맞고 정답 기록이 통과한다`, () => {
    for (const stage of world.stages) {
      text(stage.title, stage.id, 'title');
      text(stage.goal, stage.id, 'goal');
      assert.equal(stage.steps[0]?.kind, 'read', `${stage.id}: 첫 단계는 read여야 합니다`);
      assert.ok(stage.steps.some((s) => s.kind === 'do'), `${stage.id}: do 단계가 필요합니다`);
      let current = null;
      let played = false;
      stage.steps.forEach((step, index) => {
        const at = `${stage.id}/${index}`;
        within(['read', 'do', 'quiz'], step.kind, at, 'kind');
        if (step.kind === 'read') checkRead(step, at);
        if (step.kind === 'quiz') {
          assert.ok(played, `${at}: quiz는 do 뒤에만 올 수 있습니다`);
          checkQuiz(step, at);
        }
        if (step.kind === 'do') {
          checkDo(step, at);
          assert.ok(step.start || current, `${at}: start가 필요합니다(첫 do이거나 collect 다음 단계)`);
          current = playDo(step, step.start ? loadStart(step.start) : current, at);
          played = true;
        }
      });
    }
  });
}

// ---- 난이도 단계 규칙 -----------------------------------------------------------

// 명세 5절의 월드별 단계 배정. 스테이지 순서대로 한 글자가 한 단계다.
const LEVELS = {
  w1: '111223', w2: '1122233', w3: '2223334', w4: '223334', w5: '2233344', w6: '2233344',
  w7: '22333444', w8: '233444', w9: '2333444', w10: '233444', w11: '23334444',
};

// level이 있는 월드의 규칙 위반을 문장 목록으로 돌려준다. 최단 조작 수는 scripts/check-stage-depth.mjs가 본다.
function levelProblems(world) {
  const levels = world.stages.map((s) => s.level);
  if (levels.every((level) => level === undefined)) return [];
  if (levels.includes(undefined)) return [`${world.id}: 월드의 모든 스테이지에 level을 두거나 하나도 두지 않습니다`];
  const problems = [];
  if (levels.some((level) => ![1, 2, 3, 4].includes(level))) problems.push(`${world.id}: level은 1~4의 정수입니다`);
  if (levels.some((level, k) => k && (level < levels[k - 1] || level > levels[k - 1] + 1))) {
    problems.push(`${world.id}: level이 내려가거나 한 번에 2 이상 오릅니다`);
  }
  if (levels.join('') !== LEVELS[world.id]) problems.push(`${world.id}: 배정이 명세와 다릅니다(${levels.join(' ')})`);
  for (const stage of world.stages) {
    stage.steps.forEach((step, index) => {
      if (step.kind !== 'do') return;
      const at = `${stage.id}/${index}`;
      const assembly = ASSEMBLY.includes(step.type);
      if (assembly && stage.level >= 2 && !step.formulaGiven && /C(?:[₁-₉]|H)/.test(step.text)) {
        problems.push(`${at}: 2단계부터는 문제에 분자식·구조식을 쓰지 않습니다(분자식이 조건이면 formulaGiven)`);
      }
      const hints = hintsOf(step).length;
      if (assembly && stage.level >= 3) {
        if (hints !== 2) problems.push(`${at}: 3단계 이상 조립 문제는 힌트가 2개입니다`);
      } else if (!hints) problems.push(`${at}: 힌트가 1개 이상 있어야 합니다`);
    });
  }
  // 긴 보기를 고르면 맞는 퀴즈가 많으면 읽지 않고도 풀린다.
  const quizzes = world.stages.flatMap((s) => s.steps).filter((s) => s.kind === 'quiz');
  const longest = quizzes.filter(({ options }) => options.every((o) => o.ok
    || [...o.t].length < [...options.find((x) => x.ok).t].length)).length;
  if (longest > quizzes.length * 0.34) problems.push(`${world.id}: 정답이 가장 긴 퀴즈가 ${longest}/${quizzes.length}개입니다(34% 이하)`);
  return problems;
}

const buildStep = (extra) => ({ kind: 'do', type: 'build', text: '에테인을 만드세요.', hint: '방향', ...extra });
const quizStep = (right, wrong) => ({ kind: 'quiz', options: [{ t: right, ok: true }, { t: wrong }] });
const fakeWorld = (levels, steps = () => [], id = 'w1') => ({
  id, stages: [...levels].map((level, k) => ({ id: `${id}-${k + 1}`, level: level === '-' ? undefined : Number(level), steps: steps(k) })),
});

test('난이도 규칙: level이 없는 월드와 규칙을 지킨 월드는 통과한다', () => {
  assert.deepEqual(levelProblems(fakeWorld('------', () => [buildStep({ text: 'CH₄', hint: undefined })])), []);
  assert.deepEqual(levelProblems(fakeWorld('111223', (k) => [buildStep({ hint: k === 5 ? ['방향', '방법'] : '방향' }), quizStep('가', '나다')])), []);
});

test('난이도 규칙: 어긴 것을 하나씩 잡는다', () => {
  const only = (world, pattern) => {
    const problems = levelProblems(world);
    assert.equal(problems.length, 1, problems.join('\n'));
    assert.match(problems[0], pattern);
  };
  const two = (k) => [buildStep({ hint: k === 5 ? ['방향', '방법'] : '방향' })];
  only(fakeWorld('11122-', two), /모든 스테이지/);
  only(fakeWorld('22', () => [], 'w99'), /배정/);
  assert.ok(levelProblems(fakeWorld('05', () => [], 'w99')).some((p) => /1~4/.test(p)));
  assert.ok(levelProblems(fakeWorld('21', () => [], 'w99')).some((p) => /내려가거나/.test(p)));
  assert.ok(levelProblems(fakeWorld('13', () => [], 'w99')).some((p) => /내려가거나/.test(p)));
  only(fakeWorld('111222', two), /배정/);
  for (const formula of ['C₂H₆를 만드세요.', 'CH₃를 붙이세요.', 'C₁₀ 사슬을 만드세요.']) {
    only(fakeWorld('111223', (k) => (k === 3 ? [buildStep({ text: formula })] : two(k))), /분자식/);
    assert.deepEqual(levelProblems(fakeWorld('111223', (k) => (k === 3 ? [buildStep({ text: formula, formulaGiven: true })] : two(k)))), []);
  }
  only(fakeWorld('111223', () => [buildStep()]), /힌트가 2개/);
  only(fakeWorld('111223', (k) => (k === 0 ? [buildStep({ hint: [] })] : two(k))), /힌트가 1개 이상/);
  only(fakeWorld('111223', (k) => [...two(k), quizStep(k < 3 ? '긴 정답' : '답', '오답')]), /정답이 가장 긴 퀴즈/);
});

test('깊이 검사: 지금의 3-6 미션은 2번에 풀리고, 메테인에서 프로펜은 2번에 풀리지 않는다', () => {
  const butene = { kind: 'do', type: 'transform', start: { smiles: 'C=CCC' }, tools: ['bond', 'flip', 'erase'], goal: { check: 'build', smiles: 'CC=CC', ez: 'E' }, relax: true };
  const [shortest] = shallowSolutions(butene, loadStart(butene.start));
  assert.equal(shortest?.ops.length, 2);
  const propene = { kind: 'do', type: 'build', start: { smiles: 'C' }, tools: ['C', 'bond', 'flip', 'erase'], goal: { check: 'build', smiles: 'C=CC' }, relax: true };
  assert.deepEqual(shallowSolutions(propene, loadStart(propene.start)), []);
});

test('깊이 검사: 수소 자리를 가리는 목표와 모으기 항목을 빠뜨리지 않는다', () => {
  const axial = { kind: 'do', type: 'transform', tools: ['C'], goal: { check: 'ringSubstituent', element: 'C', kind: 'axial', smiles: 'CC1CCCCC1' } };
  assert.equal(shallowSolutions(axial, loadStart({ smiles: 'C1CCCCC1' }))[0]?.ops.length, 1);
  const collect = { kind: 'do', type: 'collect', tools: ['C', 'bond'], goal: { check: 'collect', items: [{ smiles: 'CC', name: '에테인' }, { smiles: 'C=CC', name: '프로펜' }, { smiles: 'C=C', name: '에텐' }] } };
  assert.deepEqual(shallowSolutions(collect, loadStart({ smiles: 'C' })).map((s) => [s.name, s.ops.length]), [['에테인', 1], ['에텐', 2]]);
});

// 가지치기는 지우기(원자 여러 개 감소)와 고리 붙이기(6개 증가)를 건너뛰면 안 된다.
test('깊이 검사: 지우기와 고리 붙이기로 짧게 풀리는 길을 놓치지 않는다', () => {
  const shortest = (start, tools, smiles) => shallowSolutions(
    { kind: 'do', type: 'transform', tools, goal: { check: 'build', smiles } }, loadStart({ smiles: start }),
  )[0]?.ops.length;
  assert.equal(shortest('CCCCC', ['erase', 'O'], 'CCO'), 2);
  assert.equal(shortest('C', ['benzene'], 'CC1=CC=CC=C1'), 1);
});

test('깊이 검사: start가 없는 단계는 앞 단계의 정답에서 시작하고, 3단계 미만은 보지 않는다', () => {
  const steps = [
    { kind: 'do', type: 'build', start: { smiles: 'C' }, tools: ['C'], goal: { check: 'build', smiles: 'CCC' } },
    { kind: 'do', type: 'transform', tools: ['bond'], goal: { check: 'build', smiles: 'C#CC' } },
  ];
  const solutions = { '9-1/0': [['C', 0], ['C', 0]] };
  const problems = depthProblems([{ id: '9-1', level: 3, steps }], solutions);
  assert.equal(problems.length, 2, problems.join('\n'));
  assert.match(problems[1], /^9-1\/1: 조작 2번/);
  assert.deepEqual(depthProblems([{ id: '9-1', level: 2, steps }], solutions), []);
});

for (const world of WORLDS) {
  test(`${world.id} ${world.title}: 난이도 단계 규칙`, () => assert.deepEqual(levelProblems(world), []));
}

test('저장해 둔 비틀림 곡선이 UFF 완화 스캔과 일치한다', () => {
  for (const [key, atoms] of [['ethane', [2, 0, 1, 5]], ['butane', [0, 1, 2, 3]], ['ethylene', [2, 0, 1, 4]]]) {
    const mol = loadPreset(key); minimize(mol);
    const scan = scanDihedral(mol, atoms, { stepDeg: 15, relax: true }).filter((p) => p.angle >= 0);
    assert.equal(scan.length, CURVES[key].length, key);
    scan.forEach((p, k) => assert.ok(Math.abs(p.relative - CURVES[key][k]) < 0.3, `${key} ${p.angle}: ${p.relative}`));
  }
});
