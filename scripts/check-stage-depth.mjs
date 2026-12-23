// 난이도 3단계부터는 조립 문제가 조작 2번 이하로 풀리면 안 된다. 정답 기록의 길이만 보면 더 짧은 길을
// 놓치므로, 화면에서 누를 수 있는 조작을 모두 applyOp으로 해 보고 evaluate로 판정한다.
// 사용법: node scripts/check-stage-depth.mjs [월드ID…]. 위반이 있으면 종료 코드 1.
import { pathToFileURL } from 'node:url';
import { readdirSync } from 'node:fs';
import { STAGES, WORLDS } from '../src/stages/index.js';
import { evaluate, loadStart } from '../src/stage-engine.js';
import { applyOp, parseSmiles } from '../src/stage-chem.js';
import { bondBetween, neighbors } from '../src/model.js';
import { MAX_VALENCE } from '../src/params.js';
import { implicitH } from '../src/snap.js';
import { minimize } from '../src/uff.js';

const ASSEMBLY = ['build', 'transform', 'collect', 'riddle'];
const RINGS = ['benzene', 'cyclohexane'];
const heavyCount = (mol) => mol.atoms.filter((a) => a.el !== 'H').length;
const isElement = (tool) => MAX_VALENCE[tool] !== undefined;

// 도구 한 번이 바꿀 수 있는 무거운 원자 수의 범위. 지우기는 떨어져 나간 조각까지 없앤다.
function change(tool) {
  if (tool === 'erase') return [-Infinity, -1];
  if (RINGS.includes(tool)) return [6, 6];
  return isElement(tool) && tool !== 'H' ? [1, 1] : [0, 0];
}

// 화면에서 그 도구로 누를 수 있는 원자(들). everyH가 아니면 같은 원자에 붙은 수소는 결과가 같으므로
// 줄인다. 빈 자리가 없는 원자를 누르면 첫 수소를 누른 것과 같아서 수소를 따로 누를 필요도 없다.
// 빈 자리가 있으면 수소를 눌렀을 때만 그 자리가 빈 채로 남으므로 하나는 눌러 본다.
function clicks(mol, tool, everyH) {
  const heavy = mol.atoms.map((_, i) => i).filter((i) => mol.atoms[i].el !== 'H');
  if (tool === 'bond' || tool === 'flip') {
    const pairs = heavy.flatMap((i, k) => heavy.slice(k + 1).map((j) => [i, j]));
    return tool === 'bond' ? pairs : pairs.filter(([i, j]) => bondBetween(mol, i, j)?.order === 2);
  }
  const single = heavy.map((i) => [i]);
  // 수소를 눌러도 되는 것은 그 수소를 바꾸는 원소(H 제외)와 고리 도구뿐이다.
  if (!RINGS.includes(tool) && !(isElement(tool) && tool !== 'H')) return single;
  return single.concat(heavy.flatMap((i) => {
    if (!everyH && implicitH(mol, i) <= 0) return [];
    const hydrogens = neighbors(mol, i).filter((n) => mol.atoms[n].el === 'H');
    return hydrogens.slice(0, everyH ? undefined : 1).map((h) => [h]);
  }));
}

// applyOp은 성공할 때만 atoms·bonds를 새 배열로 갈아 끼우므로 겉만 복사하면 앞 상태가 남는다.
function attempt(step, mol, tool, [i, j], relax) {
  const next = { ...mol };
  // 결합은 누른 순서에 따라 떼는 수소가 달라 모양 때문에 거절될 수 있으니 반대 순서도 해 본다.
  if (!applyOp(next, tool, i, j).ok && !(tool === 'bond' && applyOp(next, tool, j, i).ok)) return null;
  if (relax) minimize(next);
  return next;
}

// 원자를 붙인 순서까지 같은 상태는 한 번만 펼친다. 모양을 따지지 않는 목표에서만 쓴다.
function stateKey(mol) {
  const heavy = mol.atoms.map((_, i) => i).filter((i) => mol.atoms[i].el !== 'H');
  const atoms = heavy.map((i) => [mol.atoms[i].el, mol.atoms[i].charge, neighbors(mol, i).filter((n) => mol.atoms[n].el === 'H').length]);
  const bonds = mol.bonds.filter((b) => heavy.includes(b.i) && heavy.includes(b.j))
    .map((b) => `${[heavy.indexOf(b.i), heavy.indexOf(b.j)].sort((x, y) => x - y)}:${b.order}`).sort();
  return JSON.stringify([atoms, bonds]);
}

// start에서 조작 depth번 이하로 풀리는 목표와 그 가장 짧은 조작. 모으기는 항목마다 하나씩이다.
export function shallowSolutions(step, start, depth = 2) {
  const { items } = step.goal;
  const targets = items ?? [step.goal];
  // smiles가 없는 목표(ringSubstituent)는 원자 수를 모르므로 가지치지 않는다.
  const counts = targets.map((t) => (t.smiles ? parseSmiles(t.smiles).atoms.filter((a) => a.el !== 'H').length : null));
  // 입체 배열이나 axial·equatorial을 따지면 어느 수소를 바꾸는지와 모양이 답을 가른다.
  const shaped = step.goal.check === 'ringSubstituent' || targets.some((t) => t.rs || t.ez);
  const found = new Map();
  const judge = (mol, ops) => {
    // level 4는 안내 문장을 만들지 않을 뿐 판정은 같다.
    const result = evaluate(step, { mol, selection: [], visited: [], companion: null, found: [], level: 4 });
    const name = items ? result.found : result.ok && '';
    if (typeof name === 'string' && !found.has(name)) found.set(name, ops);
  };
  const done = () => found.size === targets.length;
  const answers = () => [...found].map(([name, ops]) => ({ name, ops }));
  const reaches = ([lo, hi]) => counts.some((n) => n === null || (n >= lo && n <= hi));
  // 원자 수가 [lo, hi]인 상태에서 left번 안에 더 해서 목표의 원자 수가 될 수 있는지.
  const within = ([lo, hi], left) => reaches([lo, hi])
    || (left > 0 && step.tools.some((tool) => within(after([lo, hi], tool), left - 1)));
  const after = ([lo, hi], tool) => [lo + change(tool)[0], hi + change(tool)[1]];
  const seen = new Set();
  let frontier = [{ mol: start, ops: [] }];
  judge(start, []);
  for (let used = 0; used < depth && !done(); used++) {
    const left = depth - used - 1; // 이번 조작 뒤에 남는 횟수
    const next = [];
    for (const { mol, ops } of frontier) {
      const n = heavyCount(mol);
      for (const tool of step.tools) {
        // 남은 조작을 다 써도 원자 수를 맞출 수 없으면 해 보지 않는다.
        if (!within(after([n, n], tool), left)) continue;
        for (const click of clicks(mol, tool, shaped)) {
          // 더 펼치지 않는 상태의 모양 정돈은 모양을 보는 목표에서만 판정에 영향을 준다.
          const result = attempt(step, mol, tool, click, step.relax && (left > 0 || shaped));
          if (!result) continue;
          const path = [...ops, [tool, ...click]];
          judge(result, path);
          if (done()) return answers();
          if (!left) continue;
          if (!shaped) {
            const key = stateKey(result);
            if (seen.has(key)) continue;
            seen.add(key);
          }
          next.push({ mol: result, ops: path });
        }
      }
    }
    frontier = next;
  }
  return answers();
}

// 다음 단계에 start가 없으면 화면처럼 이 단계의 정답에서 이어진다. 비틀기·고르기·거울상 기록은
// 연결을 바꾸지 않으므로 건너뛴다.
function solved(step, start, ops, at) {
  const mol = { ...start };
  for (const [tool, i, j] of ops) {
    if (!step.tools?.includes(tool)) continue;
    const result = applyOp(mol, tool, i, j);
    if (!result.ok) throw new Error(`${at}: 정답 기록이 거절됩니다 — ${result.reason}`);
    if (step.relax) minimize(mol);
  }
  return mol;
}

export function depthProblems(stages, solutions) {
  const problems = [];
  for (const stage of stages.filter((s) => s.level >= 3)) {
    let current = null;
    stage.steps.forEach((step, index) => {
      if (step.kind !== 'do') return;
      const at = `${stage.id}/${index}`;
      const start = step.start ? loadStart(step.start) : current;
      if (!start) throw new Error(`${at}: 시작 분자를 알 수 없습니다`);
      if (ASSEMBLY.includes(step.type)) {
        for (const { name, ops } of shallowSolutions(step, start)) {
          problems.push(`${at}: 조작 ${ops.length}번으로 풀립니다${name && `(${name})`} — ${JSON.stringify(ops)}`);
        }
      }
      // collect 다음 단계는 start를 따로 적는다.
      const follow = stage.steps.slice(index + 1).find((s) => s.kind === 'do');
      current = null;
      if (!follow || follow.start || step.type === 'collect') return;
      if (!solutions[at]) throw new Error(`${at}: test/solutions에 정답 기록이 없습니다`);
      current = solved(step, start, solutions[at], at);
    });
  }
  return problems;
}

async function main(ids) {
  const unknown = ids.filter((id) => !WORLDS.some((w) => w.id === id));
  if (unknown.length) throw new Error(`없는 월드: ${unknown.join(', ')}`);
  const solutions = {};
  const folder = new URL('../test/solutions/', import.meta.url);
  for (const file of readdirSync(folder).filter((name) => name.endsWith('.js'))) {
    Object.assign(solutions, (await import(new URL(file, folder))).default);
  }
  const started = Date.now();
  const stages = STAGES.filter((s) => !ids.length || ids.includes(s.world.id));
  const problems = depthProblems(stages, solutions);
  for (const problem of problems) console.error(problem);
  const checked = stages.filter((s) => s.level >= 3).length;
  console.log(`깊이 검사: 3단계 이상 스테이지 ${checked}개, 위반 ${problems.length}건, ${((Date.now() - started) / 1000).toFixed(1)}초`);
  if (problems.length) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv.slice(2));
