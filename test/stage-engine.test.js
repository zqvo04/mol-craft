import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cipLabels, cluesFor, emptyProgress, evaluate, isUnlocked, loadStart, mirrorOverlay, nextStage, orientAway,
  overlapCount, parseProgress, readsFor, recordStage, resultFacts, starsFor,
} from '../src/stage-engine.js';
import { applyOp } from '../src/stage-chem.js';
import { setDihedral } from '../src/model.js';
import { assignRS, axialEquatorialLabels } from '../src/learning.js';
import { sub, unit } from '../src/geom.js';

const run = (step, mol, extra = {}) => evaluate({ feedback: '잘했습니다.', ...step },
  { mol, selection: [], visited: [], companion: null, found: [], ...extra });

test('시작 분자는 맨 원자·SMILES·프리셋에서 만들고 입체 배열을 지정할 수 있다', () => {
  assert.deepEqual(loadStart({ atom: 'C' }).atoms.map((a) => a.el), ['C']);
  assert.equal(loadStart({ smiles: 'CO' }).atoms.length, 6);
  assert.equal(loadStart({ preset: 'cyclohexane_chair' }).atoms.length, 18);
  for (const rs of ['R', 'S']) {
    assert.equal(assignRS(loadStart({ smiles: 'CCC(C)Br', rs }), 2).configuration, rs);
  }
});

test('build: 맞으면 feedback, 틀리면 준비된 안내가 자동 진단보다 먼저다', () => {
  const step = { goal: { check: 'build', smiles: 'CC(Br)C' }, wrong: [{ smiles: 'CCCBr', say: '브로민이 끝에 붙었습니다.' }] };
  assert.deepEqual(run(step, loadStart({ smiles: 'CC(Br)C' })), { ok: true, message: '잘했습니다.' });
  assert.deepEqual(run(step, loadStart({ smiles: 'CCCBr' })), { ok: false, message: '브로민이 끝에 붙었습니다.' });
  assert.match(run(step, loadStart({ smiles: 'CCC' })).message, /브로민이 1개 부족/);
});

test('wrong은 입체 배열까지 지정할 수 있다', () => {
  const step = { goal: { check: 'build', smiles: 'CC=CC', ez: 'Z' }, wrong: [{ smiles: 'CC=CC', ez: 'E', say: '반대편입니다.' }] };
  assert.equal(run(step, loadStart({ smiles: 'CC=CC', ez: 'Z' })).ok, true);
  assert.equal(run(step, loadStart({ smiles: 'CC=CC', ez: 'E' })).message, '반대편입니다.');
});

test('collect: 새로 찾음·이미 찾음·대상 아님을 구분하고 다 모아야 통과한다', () => {
  const step = { goal: { check: 'collect', items: [{ smiles: 'CCCC', name: '뷰테인' }, { smiles: 'CC(C)C', name: '아이소뷰테인' }] } };
  const butane = loadStart({ smiles: 'CCCC' });
  const first = run(step, butane);
  assert.equal(first.ok, false);
  assert.equal(first.found, '뷰테인');
  assert.match(first.message, /1\/2/);
  const again = run(step, butane, { found: ['뷰테인'] });
  assert.equal(again.found, undefined);
  assert.match(again.message, /이미 찾은.*뷰테인/);
  assert.equal(again.repeat, true);
  assert.equal(first.repeat, undefined);
  assert.deepEqual(run(step, loadStart({ smiles: 'CC(C)C' }), { found: ['뷰테인'] }),
    { ok: true, found: '아이소뷰테인', message: '잘했습니다.' });
  const other = run(step, loadStart({ smiles: 'CCC' }));
  assert.equal(other.found, undefined);
  assert.equal(other.repeat, undefined);
  assert.match(other.message, /C₃H₈.*C₄H₁₀/);
});

test('collect: 분자식이 같으면 남은 분자와 무엇이 다른지 말한다', () => {
  const step = { goal: { check: 'collect', items: [{ smiles: 'C=CCC', name: '1-뷰텐' }] } };
  const { ok, message } = run(step, loadStart({ smiles: 'C1CCC1' }));
  assert.equal(ok, false);
  assert.match(message, /분자식은 맞지만.*이중결합이 1개 부족/);
});

test('pick: 원자나 거기 붙은 수소를 받고, 틀리면 고른 원자가 왜 아닌지만 말한다', () => {
  const mol = loadStart({ smiles: 'CCBr' });
  const step = { goal: { check: 'pick', atoms: [1] }, wrong: [{ atoms: [0], say: '고른 곳은 Br에서 먼 탄소입니다.' }] };
  const hydrogen = mol.bonds.filter((b) => b.i === 1 || b.j === 1).map((b) => (b.i === 1 ? b.j : b.i)).find((i) => mol.atoms[i].el === 'H');
  assert.equal(run(step, mol, { selection: [1] }).ok, true);
  assert.equal(run(step, mol, { selection: [hydrogen] }).ok, true);
  for (const atom of [0, 3]) assert.equal(run(step, mol, { selection: [atom] }).message, '고른 곳은 Br에서 먼 탄소입니다.');
  // 준비된 안내가 없어도 찾는 원자가 무엇인지는 밝히지 않는다.
  const { message } = run(step, mol, { selection: [2] });
  assert.match(message, /탄소 1개와 이어진 브로민/);
  assert.doesNotMatch(message, /찾는/);
  assert.match(run(step, mol).message, /하나/);
});

test('설명 다시 보기: 앞 do 다음에 읽은 카드를 모두, 새 카드가 없으면 직전 묶음을 보여 준다', () => {
  const steps = ['read', 'read', 'do', 'do', 'read', 'do', 'quiz'].map((kind, id) => ({ kind, id }));
  const ids = (index) => readsFor(steps, index).map((s) => s.id);
  assert.deepEqual([ids(2), ids(3), ids(5)], [[0, 1], [0, 1], [4]]);
});

test('dihedral: 지금 각도와 돌릴 방향을 알려 준다', () => {
  const mol = loadStart({ preset: 'butane' });
  const goal = { check: 'dihedral', atoms: [0, 1, 2, 3], target: 65, tol: 12 };
  const at = (deg, extra) => { setDihedral(mol, goal.atoms, deg); return run({ goal: { ...goal, ...extra } }, mol); };
  assert.equal(at(70).ok, true);
  assert.match(at(20).message, /20°.*45°.*늘려/);
  assert.match(at(150).message, /150°.*85°.*줄여/);
  assert.equal(at(-65).ok, false);
  assert.equal(at(-65, { mirror: true }).ok, true);
  assert.match(at(-20, { mirror: true }).message, /45°.*줄여/);
  assert.equal(at(-178, { target: 180, tol: 7 }).ok, true);
  assert.match(at(-150, { target: 180, tol: 7 }).message, /30°.*줄여/);
});

test('dihedral: period가 있으면 대칭으로 같은 각도를 모두 받고 가장 가까운 쪽을 안내한다', () => {
  const mol = loadStart({ preset: 'ethane' });
  const at = (deg, target) => {
    setDihedral(mol, [2, 0, 1, 5], deg);
    return run({ goal: { check: 'dihedral', atoms: [2, 0, 1, 5], target, tol: 7, period: 120 } }, mol);
  };
  for (const deg of [0, 120, -120]) { assert.equal(at(deg, 0).ok, true, `${deg}`); assert.equal(at(deg, 60).ok, false, `${deg}`); }
  for (const deg of [60, -60, 180, -180]) { assert.equal(at(deg, 60).ok, true, `${deg}`); assert.equal(at(deg, 0).ok, false, `${deg}`); }
  assert.match(at(100, 0).message, /20°.*늘려.* 120°/);
  assert.match(at(-100, 0).message, /20°.*줄여.* −120°/);
  assert.match(at(160, 60).message, /20°.*늘려.* 180°/);
});

test('overlap·sweep: 겹친 수와 아직 안 가 본 각도를 알려 준다', () => {
  const mol = loadStart({ smiles: 'FC(Cl)Br' });
  const overlap = { goal: { check: 'overlap', min: 5 } };
  assert.match(run(overlap, mol).message, /거울상/);
  const companion = mirrorOverlay(mol, 1, 0, 0);
  assert.ok(overlapCount(mol, companion) < 5);
  assert.match(run(overlap, mol, { companion }).message, /5개 가운데 \d개/);
  assert.equal(run(overlap, mol, { companion: mol }).ok, true);
  const sweep = { goal: { check: 'sweep', angles: [0, 120, 240] } };
  assert.match(run(sweep, mol, { visited: [0, 118] }).message, /240°/);
  assert.equal(run(sweep, mol, { visited: [0, 118, -120] }).ok, true);
});

test('pickRing·ringSubstituent: axial과 equatorial을 구분해 안내한다', () => {
  const mol = loadStart({ preset: 'cyclohexane_chair' });
  const site = (kind) => axialEquatorialLabels(mol).find((l) => l.kind === kind).substituent;
  const [axial, equatorial] = [site('axial'), site('equatorial')];
  const pick = { goal: { check: 'pickRing', kind: 'axial' } };
  assert.equal(run(pick, mol, { selection: [axial] }).ok, true);
  assert.match(run(pick, mol, { selection: [equatorial] }).message, /equatorial 자리입니다/);
  assert.match(run(pick, mol, { selection: [0] }).message, /고리를 이루는 탄소/);
  const step = { goal: { check: 'ringSubstituent', element: 'C', kind: 'equatorial' } };
  assert.match(run(step, mol).message, /아직/);
  const on = (...ops) => { const m = loadStart({ preset: 'cyclohexane_chair' }); ops.forEach(([el, h]) => applyOp(m, el, h)); return run(step, m); };
  assert.equal(on(['C', equatorial]).ok, true);
  assert.match(on(['C', axial]).message, /axial 자리/);
  assert.match(on(['O', equatorial]).message, /산소/);
  assert.match(on(['C', equatorial], ['C', axial]).message, /하나만/);
  const opened = loadStart({ preset: 'cyclohexane_chair' });
  applyOp(opened, 'erase', 0);
  for (const result of [run(step, opened), run(pick, opened, { selection: [0] })]) {
    assert.equal(result.ok, false);
    assert.match(result.message, /고리가 끊어졌습니다.*되돌리기.*처음부터/);
  }
});

test('단서는 분자식·IR·NMR을 주되 작용기 이름은 드러내지 않는다', () => {
  const clues = cluesFor({ goal: { check: 'build', smiles: 'CC#N' } });
  assert.match(clues[0], /C₂H₃N/);
  assert.ok(clues.some((c) => c.includes('2210–2260')));
  assert.ok(clues.some((c) => /NMR/.test(c) && /3H/.test(c)));
  assert.doesNotMatch(clues.join(' '), /니트릴|나이트릴/);
  const alcohol = cluesFor({ goal: { check: 'build', smiles: 'CC(O)C' } }).join(' ');
  assert.match(alcohol, /6H 이중선/);
  assert.match(alcohol, /1H 넓은 단일선\(교환\)/);
});

test('extraClues는 계산한 단서 뒤에 붙고 학습자 분자의 읽기값에는 섞이지 않는다', () => {
  const step = { goal: { check: 'build', smiles: 'CC(=O)O' }, clues: ['formula'], extraClues: ['IR 2500–3300 cm⁻¹ · 아주 넓음'] };
  assert.deepEqual(cluesFor(step), ['분자식 C₂H₄O₂', 'IR 2500–3300 cm⁻¹ · 아주 넓음']);
  assert.deepEqual(cluesFor({ clues: ['formula'] }, loadStart({ smiles: 'C' })), ['분자식 CH₄']);
});

test('결과 사실은 최대 4개이고 모형에서 잰 각도를 담는다', () => {
  const facts = resultFacts(loadStart({ smiles: 'C=C' }));
  assert.ok(facts.length <= 4);
  assert.match(facts[0], /C₂H₄/);
  assert.match(facts.join(' '), /불포화도 1/);
  const angle = Number(facts.join(' ').match(/결합각 (\d+)°/)[1]);
  assert.ok(Math.abs(angle - 120) <= 4, `${angle}`);
  assert.match(resultFacts(loadStart({ smiles: '[NH4+]' }))[0], /NH₄⁺/);
  assert.doesNotMatch(resultFacts(loadStart({ smiles: 'C#N' })).join(' '), /아민/);
  assert.match(resultFacts(loadStart({ smiles: 'CN' })).join(' '), /아민/);
});

test('별은 실수 0회 3개, 1–2회 2개, 그 이상 1개다', () => {
  assert.deepEqual([0, 1, 2, 3, 9].map(starsFor), [3, 2, 2, 1, 1]);
});

test('월드 안은 순서대로, 다음 월드는 앞 월드에서 4개를 깨면 열린다', () => {
  const world = (n) => ({ id: `w${n}`, stages: [1, 2, 3, 4, 5].map((k) => ({ id: `${n}-${k}` })) });
  const worlds = [world(1), world(2)];
  let p = emptyProgress();
  const open = (id) => isUnlocked(worlds, p, id);
  assert.deepEqual(['1-1', '1-2', '2-1'].map(open), [true, false, false]);
  p = recordStage(recordStage(p, '1-1', 3), '1-1', 1);
  assert.equal(p.stages['1-1'], 3);
  assert.deepEqual(['1-2', '1-3', '2-1'].map(open), [true, false, false]);
  for (const id of ['1-2', '1-3']) p = recordStage(p, id, 1);
  assert.equal(open('2-1'), false);
  p = recordStage(p, '1-4', 1);
  assert.deepEqual(['1-5', '2-1', '2-2'].map(open), [true, true, false]);
  const list = worlds.flatMap((w) => w.stages);
  assert.equal(nextStage(list, p).id, '1-5');
  assert.equal(nextStage(list.slice(0, 4), p), null);
});

test('손상된 진행 데이터는 빈 진행으로 복구한다', () => {
  for (const raw of [null, '', '{', '{"v":9}', '[]']) assert.deepEqual(parseProgress(raw), emptyProgress());
  assert.deepEqual(parseProgress('{"v":1,"stages":{"a":2}}').stages, { a: 2 });
  assert.deepEqual(parseProgress('{"v":1,"stages":{"a":3,"b":"3","c":99,"d":-1,"e":null,"f":0,"g":1.5}}').stages, { a: 3 });
});

test('최하위 원자단을 뒤로 돌려도 R/S가 유지되고 -z를 향한다', () => {
  const mol = loadStart({ smiles: 'FC(Cl)Br', rs: 'R' });
  const low = cipLabels(mol).find((l) => l.text === '4');
  assert.equal(mol.atoms[low.atom].el, 'H');
  orientAway(mol, low.center, low.atom).forEach((pos, i) => { mol.atoms[i].pos = pos; });
  assert.equal(assignRS(mol, 1).configuration, 'R');
  assert.ok(unit(sub(mol.atoms[low.atom].pos, mol.atoms[1].pos))[2] < -0.999);
  assert.deepEqual(cipLabels(loadStart({ smiles: 'C' })), []);
});
