import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { CURVES, STAGES, WORLDS } from '../src/stages/index.js';
import { SOURCES } from '../src/stage-sources.js';
import { evaluate, loadStart, mirrorOverlay } from '../src/stage-engine.js';
import { applyOp, parseSmiles } from '../src/stage-chem.js';
import { loadPreset } from '../src/presets.js';
import { setDihedral } from '../src/model.js';
import { MAX_VALENCE } from '../src/params.js';
import { minimize, scanDihedral } from '../src/uff.js';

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
  for (const field of ['text', 'hint', 'feedback']) text(step[field], at, field);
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

test('저장해 둔 비틀림 곡선이 UFF 완화 스캔과 일치한다', () => {
  for (const [key, atoms] of [['ethane', [2, 0, 1, 5]], ['butane', [0, 1, 2, 3]], ['ethylene', [2, 0, 1, 4]]]) {
    const mol = loadPreset(key); minimize(mol);
    const scan = scanDihedral(mol, atoms, { stepDeg: 15, relax: true }).filter((p) => p.angle >= 0);
    assert.equal(scan.length, CURVES[key].length, key);
    scan.forEach((p, k) => assert.ok(Math.abs(p.relative - CURVES[key][k]) < 0.3, `${key} ${p.angle}: ${p.relative}`));
  }
});
