import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSmiles, fromSmiles, applyOp, sameMolecule, stereoMatches, setStereo, diagnose,
  difference,
} from '../src/stage-chem.js';
import { createMolecule, addAtom, neighbors, bondBetween, findRings, atomCharge } from '../src/model.js';
import { distance, dihedralDeg } from '../src/geom.js';
import { formula } from '../src/snap.js';
import { assignRS, aromaticRingSummary, stereochemicalAssignments } from '../src/learning.js';
import { loadPreset } from '../src/presets.js';

// 계획서 월드 표에 나오는 모든 SMILES.
const SMILES = `
C O N CC C=C C#C CO C=O CN C#N [NH4+] [OH3+] CCO COC
CCCC CC(C)C CCCCC CCC(C)C CC(C)(C)C CCC C1CC1 C1CCCC1 CC1CCCCC1 C1CCCCC1
ClC=CCl C=CC CC=C CC(Br)C CCCBr CC#CC CC=CC C=CCC C=C(C)C
C1=CC=CC=C1 BrC1=CC=CC=C1 ClC1=CC=CC=C1Cl ClC1=CC=CC(Cl)=C1 ClC1=CC=C(Cl)C=C1
OC1=CC=CC=C1 OC1=CC=C(Br)C=C1 OC1=CC=CC=C1Br O=[N+]([O-])C1=CC=CC=C1 O=[N+]([O-])C1=CC=CC(Br)=C1
C1=CN=CN1 C1=CNC=C1 OC1=C(Br)C=C(Br)C=C1Br
FCCl FC(Cl)Br CCC(C)O CC(O)CC CC(N)C(=O)O CCC(=O)O CC(Br)C(C)Br CC(O)C=CC
CCBr CBr CCC#N CCC(C)Br CCCC(C)(Br)CC CCCC(C)(O)CC CC(C)(C)Br CC(C)(C)O
CCCCO CC(C)CO CC=O CC(=O)O CC(C)O CC(=O)C [O-]C1=CC=CC=C1 CCOC C1CO1 OCCO CS CSSC
C1CCC2OC2C1 OC1CCCCC1O CCC=O CC(C)(O)C CC(O)C CC(O)OC CC(OC)OC C=C(O)C CC(O)CC=O
CC(=O)[O-] CC(=O)OCC CC(=O)NC CCCN CC(C)N CCNC CN(C)C C[NH3+]
OC(=O)C1=CC=CC=C1O CC(=O)OC1=CC=CC=C1C(=O)O NC1=CC=C(O)C=C1 CC(=O)NC1=CC=C(O)C=C1
CC#N COC=O CCC1=CC=CC=C1 CC1=CC=CC=C1C CC1=CC=CC(C)=C1 CC1=CC=C(C)C=C1
CCCCCC CCCCCCCC CCCC=CCCC OCC(O)CO CC(=O)OCC(OC(=O)C)COC(=O)C OCCCCC=O OC1CCCCO1
NCC(=O)O [NH3+]CC(=O)[O-] NCC(=O)NCC(=O)O O=C1C=CNC(=O)N1 O=C1C(C)=CNC(=O)N1 NC1=NC(=O)NC=C1
NCC(=O)NC(C)C(=O)O
`.trim().split(/\s+/);

const clone = (m) => structuredClone(m);
const run = (mol, ops) => {
  for (const [k, [tool, i, j]] of ops.entries()) {
    const r = applyOp(mol, tool, i, j);
    assert.deepEqual(r, { ok: true }, `연산 ${k} ${tool} ${i} ${j}: ${r.reason}`);
  }
  return mol;
};
const hOf = (mol, i) => neighbors(mol, i).filter((n) => mol.atoms[n].el === 'H');
const heavy = (mol) => mol.atoms.map((_, i) => i).filter((i) => mol.atoms[i].el !== 'H');

function assertRefused(mol, tool, i, j) {
  const before = clone(mol);
  const r = applyOp(mol, tool, i, j);
  assert.equal(r.ok, false);
  assert.match(r.reason, /[가-힣]/);
  assert.deepEqual(mol, before);
}

function assertSoundGeometry(mol, label) {
  for (const b of mol.bonds) {
    const d = distance(mol.atoms[b.i].pos, mol.atoms[b.j].pos);
    assert.ok(d > 0.9 && d < 2.2, `${label}: 결합 ${b.i}-${b.j} ${d.toFixed(2)} Å`);
  }
  const rings = findRings(mol);
  const strained = (i, j) => rings.some((r) => r.length <= 4 && r.includes(i))
    && rings.some((r) => r.length <= 4 && r.includes(j));
  const atoms = heavy(mol);
  for (const i of atoms) {
    for (const j of atoms) {
      if (i >= j || bondBetween(mol, i, j) || strained(i, j)) continue;
      const d = distance(mol.atoms[i].pos, mol.atoms[j].pos);
      assert.ok(d > 1.9, `${label}: 비결합 ${i}…${j} ${d.toFixed(2)} Å`);
    }
  }
}

test('parseSmiles: 가지·고리·다중결합·대괄호 원자를 읽는다', () => {
  assert.deepEqual(parseSmiles('CC(=O)[O-]'), {
    atoms: [{ el: 'C', charge: 0 }, { el: 'C', charge: 0 }, { el: 'O', charge: 0 }, { el: 'O', charge: -1 }],
    bonds: [{ i: 0, j: 1, order: 1 }, { i: 1, j: 2, order: 2 }, { i: 1, j: 3, order: 1 }],
  });
  assert.deepEqual(parseSmiles('[NH4+]'), { atoms: [{ el: 'N', charge: 1 }], bonds: [] });
  assert.deepEqual(parseSmiles('C1=CC1').bonds, [
    { i: 0, j: 1, order: 2 }, { i: 1, j: 2, order: 1 }, { i: 0, j: 2, order: 1 },
  ]);
  assert.equal(parseSmiles('C1CCC2OC2C1').bonds.length, 8);
  assert.equal(parseSmiles('ClCBr').atoms.map((a) => a.el).join(), 'Cl,C,Br');
});

test('parseSmiles: 지원하지 않거나 잘못된 표기는 Error', () => {
  for (const s of ['', 'c1ccccc1', 'C/C=C/C', '[C@H](F)Cl', 'C.C', 'C1CC', 'C(C', 'CC)', 'C=', '=C', 'CX', '[Na+]', '[CH2]', 'C11', '[NH4+', 'C(C)(C)(C)(C)C', 'C(=)C', 'C==C', 'C()C', 'C((C))C', 'C((C)C)C', 'C=1CC#1', 'C#1CCCCCCC=1']) {
    assert.throws(() => parseSmiles(s), Error, s);
  }
});

test('fromSmiles: 표의 모든 SMILES가 같은 분자이고 모양이 정상이다', () => {
  for (const s of SMILES) {
    const m = fromSmiles(s);
    const target = parseSmiles(s);
    assert.ok(sameMolecule(m, s), s);
    assert.deepEqual(m.atoms.slice(0, target.atoms.length).map((a) => a.el), target.atoms.map((a) => a.el), s);
    assert.ok(m.atoms.slice(target.atoms.length).every((a) => a.el === 'H'), s);
    assertSoundGeometry(m, s);
  }
});

test('fromSmiles: 벤젠은 방향족이고 포화 산소 고리·락탐은 방향족이 아니다', () => {
  assert.equal(aromaticRingSummary(fromSmiles('C1=CC=CC=C1')).length, 1);
  for (const s of ['OC1CCCCO1', 'C1=CCCCC1', 'O=C1C=CNC(=O)N1']) {
    assert.ok(fromSmiles(s).bonds.every((b) => b.order !== 1.5), s);
  }
});

test('sameMolecule: 서로 다른 표의 SMILES는 구별하고 같은 분자의 다른 표기는 묶는다', () => {
  const same = [['CCO', 'OCC'], ['C1=CC=CC=C1', 'C=1C=CC=CC1'], ['ClC1=CC=CC=C1Cl', 'ClC1=C(Cl)C=CC=C1'], ['C=CC', 'CC=C'], ['C1=CN=CN1', 'N1C=NC=C1']];
  for (const [a, b] of same) assert.ok(sameMolecule(fromSmiles(a), b), `${a} = ${b}`);
  const groups = [
    ['CCO', 'COC'],
    ['ClC1=CC=CC=C1Cl', 'ClC1=CC=CC(Cl)=C1', 'ClC1=CC=C(Cl)C=C1'],
    ['CC(=O)O', 'CC(=O)[O-]', 'COC=O'],
    ['CC(=O)C', 'C=C(O)C', 'CCC=O', 'C1CCO1'],
    ['C=CCC', 'CC=CC', 'C=C(C)C', 'C1CCC1'],
    ['C1=CC=CC=C1', 'C1=CCCCC1', 'C1CCCCC1'],
  ];
  for (const g of groups) for (const a of g) for (const b of g) {
    assert.equal(sameMolecule(fromSmiles(a), b), a === b, `${a} / ${b}`);
  }
});

test('sameMolecule: 수소가 덜 붙은 원자는 다른 분자이고 비교가 mol을 바꾸지 않는다', () => {
  const bare = createMolecule();
  addAtom(bare, 'C', [0, 0, 0]);
  assert.equal(sameMolecule(bare, 'C'), false);
  const m = fromSmiles('O=C1C=CNC(=O)N1');
  const before = clone(m);
  sameMolecule(m, 'C');
  diagnose(m, { smiles: 'C' });
  assert.deepEqual(m, before);
});

test('원소: 맨 탄소에 H 넷이 정사면체로 붙고 다섯째는 거절', () => {
  const m = createMolecule();
  addAtom(m, 'C', [0, 0, 0]);
  run(m, [['H', 0], ['H', 0], ['H', 0], ['H', 0]]);
  assert.ok(sameMolecule(m, 'C'));
  assertRefused(m, 'H', 0);
  assertRefused(m, 'H', 1);
});

test('원소: H를 누르면 그 방향을 지키며 치환한다', () => {
  const m = fromSmiles('C');
  const dir = (mol) => mol.atoms[1].pos.map((x, d) => x - mol.atoms[0].pos[d]);
  const before = dir(m);
  run(m, [['O', 1]]);
  const after = dir(m);
  const cos = before.reduce((s, x, d) => s + x * after[d], 0) / (Math.hypot(...before) * Math.hypot(...after));
  assert.ok(cos > 0.999);
  assert.ok(sameMolecule(m, 'CO'));
});

test('원소: 무거운 원자를 누르면 빈 자리, 없으면 H 하나를 쓴다', () => {
  const bare = createMolecule();
  addAtom(bare, 'C', [0, 0, 0]);
  run(bare, [['Cl', 0]]);
  assert.equal(formula(bare), 'CCl');
  assert.ok(sameMolecule(run(fromSmiles('CC'), [['Br', 0]]), 'CCBr'));
  const full = fromSmiles('CC(C)(C)C');
  assertRefused(full, 'C', 1);
  assertRefused(full, 'Xx', 0);
  assertRefused(full, 'C', 99);
});

test('원소: 방향족 고리의 H를 치환해도 방향족이 유지된다', () => {
  const m = fromSmiles('C1=CC=CC=C1');
  run(m, [['Br', hOf(m, 0)[0]]]);
  assert.ok(sameMolecule(m, 'BrC1=CC=CC=C1'));
  assert.equal(aromaticRingSummary(m).length, 1);
});

test('bond: 1→2→3→1로 돌고 H를 맞춘다', () => {
  const m = fromSmiles('CC');
  run(m, [['bond', 0, 1]]);
  assert.ok(sameMolecule(m, 'C=C'));
  run(m, [['bond', 0, 1]]);
  assert.ok(sameMolecule(m, 'C#C'));
  assert.ok(Math.abs(distance(m.atoms[0].pos, m.atoms[1].pos) - 1.2) < 0.05);
  run(m, [['bond', 0, 1]]);
  assert.ok(sameMolecule(m, 'CC'));
});

test('bond: 3차가 불가능한 이중결합은 단일로 돌아간다', () => {
  assert.ok(sameMolecule(run(fromSmiles('CC=O'), [['bond', 1, 2]]), 'CCO'));
  assert.ok(sameMolecule(run(fromSmiles('C1=CCCCC1'), [['bond', 0, 1]]), 'C1CCCCC1'));
});

test('bond: 떨어진 두 원자를 이어 고리를 만든다', () => {
  for (const [start, i, j, goal] of [
    ['CCC', 0, 2, 'C1CC1'], ['CCCC', 0, 3, 'C1CCC1'], ['CCCCC', 0, 4, 'C1CCCC1'], ['CCCCCC', 0, 5, 'C1CCCCC1'],
    ['OCCCCCO', 0, 5, 'OC1CCCCO1'], ['OCC', 0, 2, 'C1CO1'], ['OCC(O)CC', 0, 5, 'C1OCC(O)C1'],
  ]) {
    const m = run(fromSmiles(start), [['bond', i, j]]);
    assert.ok(sameMolecule(m, goal), goal);
    assertSoundGeometry(m, goal);
  }
});

test('bond: 포화 고리를 닫으면 납작하게 갇히지 않고 접힌다', () => {
  const twist = (mol, ring) => Math.max(...ring.map((_, k) => Math.abs(
    dihedralDeg(...[0, 1, 2, 3].map((d) => mol.atoms[ring[(k + d) % ring.length]].pos)))));
  for (const n of [5, 6]) {
    const mol = run(fromSmiles('C'.repeat(n)), [['bond', 0, n - 1]]);
    const [ring] = findRings(mol);
    assert.equal(ring.length, n);
    assert.ok(twist(mol, ring) > 15, `${n}원 고리의 최대 이면각 ${twist(mol, ring).toFixed(1)}°`);
    assertSoundGeometry(mol, `${n}원 고리`);
  }
  // 접으면서도 고리 안 두 입체중심(1번·3번)의 공간 배열은 지킨다.
  const side = (mol, c, ligands) => {
    const [x, y, z] = ligands.map((i) => mol.atoms[i].pos.map((v, k) => v - mol.atoms[c].pos[k]));
    return Math.sign(x[0] * (y[1] * z[2] - y[2] * z[1]) - x[1] * (y[0] * z[2] - y[2] * z[0]) + x[2] * (y[0] * z[1] - y[1] * z[0]));
  };
  const sides = (mol) => [side(mol, 1, [0, 2, 3]), side(mol, 3, [1, 4, 5])];
  for (const rs of ['R,R', 'R,S', 'S,R', 'S,S']) {
    const mol = setStereo(fromSmiles('CC(F)C(Cl)CC'), { rs });
    const before = sides(mol);
    run(mol, [['bond', 0, 6]]);
    assert.ok(twist(mol, findRings(mol)[0]) > 15, rs);
    assert.deepEqual(sides(mol), before, rs);
  }
});

test('bond: 의자형 고리의 결합 셋을 올리면 벤젠이 되고, 방향족 결합은 거절', () => {
  const m = loadPreset('cyclohexane_chair');
  for (let k = 0; k < 3; k++) {
    const ring = findRings(m)[0];
    const single = (i) => neighbors(m, i).every((n) => bondBetween(m, i, n).order === 1);
    const at = ring.findIndex((i, n) => single(i) && single(ring[(n + 1) % 6]));
    run(m, [['bond', ring[at], ring[(at + 1) % 6]]]);
  }
  assert.ok(sameMolecule(m, 'C1=CC=CC=C1'));
  const [a, b] = findRings(m)[0];
  assert.ok(Math.abs(distance(m.atoms[a].pos, m.atoms[b].pos) - 1.4) < 0.03);
  assertRefused(m, 'bond', a, b);
});

test('bond: 자리가 없거나 잘못 고르면 거절', () => {
  const m = fromSmiles('COC');
  assertRefused(m, 'bond', 0, 1); // O에는 자리가 없다
  assertRefused(m, 'bond', 0, 0);
  assertRefused(m, 'bond', 0);
  assertRefused(m, 'bond', 0, hOf(m, 0)[0]);
  assertRefused(fromSmiles('CC(C)(C)C'), 'bond', 0, 1);
});

test('erase: 가지까지 지우고 H로 채운다', () => {
  assert.ok(sameMolecule(run(fromSmiles('CCCO'), [['erase', 2]]), 'CC'));
  assert.ok(sameMolecule(run(fromSmiles('CC=O'), [['erase', 2]]), 'CC'));
  assert.ok(sameMolecule(run(fromSmiles('CC#N'), [['erase', 2]]), 'CC'));
  const m = fromSmiles('C');
  assertRefused(m, 'erase', 0);
  assertRefused(m, 'erase', 1);
});

test('erase: 방향족 고리를 끊으면 방향족 표시가 남지 않는다', () => {
  const m = run(fromSmiles('C1=CNC=C1'), [['erase', 2]]);
  assert.ok(sameMolecule(m, 'C=CC=C'));
  assert.ok(m.atoms.every((a) => !a.type && !a.aromaticLonePair && !a.aromaticPiContribution));
  const benzene = run(fromSmiles('C1=CC=CC=C1'), [['erase', 0]]);
  assert.ok(benzene.bonds.every((b) => b.order !== 1.5));
  assert.equal(formula(benzene), 'C5H8');
  assertSoundGeometry(benzene, '고리를 끊은 벤젠');
});

test('erase: 작은 조각만 남아도 무거운 원자를 남긴다', () => {
  const m = run(fromSmiles('C'), [['N', 1]]); // CH3NH2, N은 H 자리(1번)에 있다
  run(m, [['bond', 0, 1], ['bond', 0, 1]]);
  assert.ok(sameMolecule(m, 'C#N'));
  run(m, [['erase', 0]]);
  assert.ok(sameMolecule(m, 'N'));
});

test('전하: +/-가 H 수를 맞추고 범위를 지킨다', () => {
  const m = run(fromSmiles('N'), [['+', 0]]);
  assert.ok(sameMolecule(m, '[NH4+]'));
  assertRefused(m, '+', 0);
  assert.ok(sameMolecule(run(m, [['-', 0]]), 'N'));
  assert.ok(sameMolecule(run(fromSmiles('O'), [['+', 0]]), '[OH3+]'));
  const acid = run(fromSmiles('CC(=O)O'), [['-', 3]]);
  assert.ok(sameMolecule(acid, 'CC(=O)[O-]'));
  assertRefused(acid, '-', 3);
  assertRefused(fromSmiles('COC'), '-', 1); // 뗄 H가 없다
  assertRefused(fromSmiles('CBr'), '-', 1);
  assertRefused(fromSmiles('C'), '+', 1);
});

test('전하: 피롤 N에 양성자를 붙이면 방향족이 깨진다', () => {
  const m = run(fromSmiles('C1=CNC=C1'), [['+', 2]]);
  assert.ok(sameMolecule(m, 'C1=C[NH2+]C=C1'));
  assert.ok(m.bonds.every((b) => b.order !== 1.5));
});

test('고리 조각: H 하나를 벤젠·사이클로헥세인으로 바꾼다', () => {
  const toluene = fromSmiles('C');
  run(toluene, [['benzene', 1]]);
  assert.ok(sameMolecule(toluene, 'CC1=CC=CC=C1'));
  assertSoundGeometry(toluene, '톨루엔');
  const m = run(fromSmiles('C'), [['cyclohexane', 1]]);
  assert.ok(sameMolecule(m, 'CC1CCCCC1'));
  assertSoundGeometry(m, '메틸사이클로헥세인');
  const p = findRings(m)[0].map((i) => m.atoms[i].pos);
  const torsions = p.map((_, k) => dihedralDeg(...[0, 1, 2, 3].map((d) => p[(k + d) % 6])));
  assert.ok(torsions.every((t, k) => Math.abs(t) > 40 && Math.sign(t) !== Math.sign(torsions[(k + 1) % 6])), '의자형');
  assert.ok(sameMolecule(run(fromSmiles('CC'), [['benzene', 0]]), 'CCC1=CC=CC=C1'));
  assertRefused(fromSmiles('CC(C)(C)C'), 'benzene', 1);
});

test('고리 조각: 어느 자리에 붙여도 고리가 앵커와 겹치지 않는다', () => {
  for (const ring of ['benzene', 'cyclohexane']) {
    for (const s of ['C', 'N', 'CCO', 'C1=CC=CC=C1', 'C1=CNC=C1']) {
      const start = fromSmiles(s);
      for (const h of start.atoms.map((_, i) => i).filter((i) => start.atoms[i].el === 'H')) {
        assertSoundGeometry(run(clone(start), [[ring, h]]), `${s} ${ring} ${h}`);
      }
    }
  }
});

test('스테이지 경로: 알켄의 H를 골라 치환하면 E와 Z를 모두 만들 수 있다', () => {
  const made = hOf(fromSmiles('CC=C'), 2).map((h) => {
    const m = run(fromSmiles('CC=C'), [['C', h]]);
    assert.ok(sameMolecule(m, 'CC=CC'));
    return ['E', 'Z'].find((ez) => stereoMatches(m, { ez }));
  });
  assert.deepEqual(made.sort(), ['E', 'Z']);
});

test('입체중심: 무관한 자리의 bond·고리 조각은 R을 지킨다', () => {
  for (const config of ['R', 'S']) {
    const start = () => setStereo(fromSmiles('CCC(C)Br'), { rs: config });
    for (const op of [(m) => ['bond', 0, 1], (m) => ['benzene', hOf(m, 0)[0]], (m) => ['cyclohexane', hOf(m, 0)[0]]]) {
      const m = start();
      assert.equal(assignRS(m, 2).configuration, config);
      const [tool, i, j] = op(m);
      run(m, [[tool, i, j]]);
      const at = m.atoms.findIndex((a) => a.el === 'C' && neighbors(m, m.atoms.indexOf(a)).some((n) => m.atoms[n].el === 'Br'));
      assert.equal(assignRS(m, at).configuration, config, `${tool} ${config}`);
    }
  }
});

test('입체중심: 고리를 닫아도 공간 배열이 뒤집히지 않는다', () => {
  // 고리 닫기 전후로 C2의 CIP 순위(O > C1 > C3 > H)는 같다.
  for (const config of ['R', 'S']) {
    const m = setStereo(fromSmiles('OCC(O)CC'), { rs: config });
    run(m, [['bond', 0, 5]]);
    assert.deepEqual(stereochemicalAssignments(m).rs.map((x) => x.configuration), [config]);
  }
});

test('stereoMatches·setStereo: 허용안과 배열 지정', () => {
  for (const [s, goal] of [
    ['FC(Cl)Br', { rs: 'R' }], ['FC(Cl)Br', { rs: 'S' }], ['ClC=CCl', { ez: 'Z' }], ['ClC=CCl', { ez: 'E' }],
    ['CC(Br)C(C)Br', { rs: 'R,R|S,S' }], ['CC(Br)C(C)Br', { rs: 'S,S' }], ['CC(Br)C(C)Br', { rs: 'R,S' }],
    ['CC(O)C=CC', { rs: 'R', ez: 'E' }], ['CC(O)C=CC', { rs: 'S', ez: 'Z' }], ['CCCC=CCCC', { ez: 'Z' }],
    ['OC1CCCCC1O', { rs: 'R,R|S,S' }], ['OC1CCCCC1O', { rs: 'R,S' }], ['CCCC(C)(Br)CC', { rs: 'R' }],
    ['CCCC(C)(Br)CC', { rs: 'S' }], ['NCC(=O)NC(C)C(=O)O', { rs: 'S' }], ['CC(N)C(=O)O', { rs: 'S' }],
  ]) {
    const m = setStereo(fromSmiles(s), goal);
    assert.ok(stereoMatches(m, goal), `${s} ${JSON.stringify(goal)}`);
    assert.ok(sameMolecule(m, s), s);
    assertSoundGeometry(m, s);
  }
  const rr = setStereo(fromSmiles('CC(Br)C(C)Br'), { rs: 'R,R' });
  assert.equal(stereoMatches(rr, { rs: 'R,R|S,S' }), true);
  assert.equal(stereoMatches(rr, { rs: 'R,S' }), false);
  assert.equal(stereoMatches(rr, {}), true);
  assert.throws(() => setStereo(fromSmiles('CC'), { rs: 'R' }), Error);
});

test('diagnose: 다른 점을 차례대로 말한다', () => {
  const say = (s, goal) => diagnose(fromSmiles(s), goal);
  assert.match(say('CC', { smiles: 'CCO' }), /산소가 1개 부족합니다/);
  assert.match(say('CCCl', { smiles: 'CC' }), /염소가 1개 많습니다/);
  assert.match(say('CCBr', { smiles: 'CC' }), /브로민이 1개 많습니다/);
  assert.match(say('CC(=O)O', { smiles: 'CC(=O)[O-]' }), /음전하를 띤 산소가 1개 부족합니다/);
  assert.match(say('CC', { smiles: 'C=C' }), /수소가 2개 많습니다/);
  assert.match(say('C=C', { smiles: 'CC' }), /수소가 2개 부족합니다/);
  assert.match(say('C1CC1', { smiles: 'C=CC' }), /이중결합이 1개 부족합니다/);
  assert.match(say('COC', { smiles: 'CCO' }), /연결/);
  assert.match(say('ClC1=CC=CC=C1Cl', { smiles: 'ClC1=CC=C(Cl)C=C1' }), /위치/);
  const s = setStereo(fromSmiles('FC(Cl)Br'), { rs: 'S' });
  assert.match(diagnose(s, { smiles: 'FC(Cl)Br', rs: 'R' }), /연결은 맞지만 지금 배열은 S입니다/);
  const e = setStereo(fromSmiles('CC=CC'), { ez: 'E' });
  assert.match(diagnose(e, { smiles: 'CC=CC', ez: 'Z' }), /연결은 맞지만 지금 배열은 E입니다/);
  assert.equal(diagnose(e, { smiles: 'CC=CC', ez: 'E' }), '');
});

test('스테이지 경로: 사이토신을 유라실로 바꿀 수 있다', () => {
  const m = fromSmiles('NC1=NC(=O)NC=C1');
  const at = (pred) => m.atoms.findIndex((a, i) => pred(a, i));
  const amine = at((a, i) => a.el === 'N' && hOf(m, i).length === 2);
  const c4Atom = neighbors(m, amine).find((n) => m.atoms[n].el === 'C');
  const mark = m.atoms[c4Atom].pos;
  run(m, [['erase', amine]]);
  const near = () => m.atoms.map((a, i) => [distance(a.pos, mark), i]).filter(([, i]) => m.atoms[i].el === 'C').sort((a, b) => a[0] - b[0])[0][1];
  const c4 = near();
  const n3 = neighbors(m, c4).find((n) => m.atoms[n].el === 'N');
  run(m, [['O', hOf(m, c4)[0]]]);
  run(m, [['bond', c4, n3]]);
  run(m, [['bond', c4, neighbors(m, c4).find((n) => m.atoms[n].el === 'O')]]);
  assert.ok(sameMolecule(m, 'O=C1C=CNC(=O)N1'));
  assert.ok(m.atoms.every((a) => atomCharge(a) === 0));
});

test('flip: 고리 밖 C=C의 E와 Z를 맞바꾼다', () => {
  const m = setStereo(fromSmiles('CC=CC'), { ez: 'E' });
  for (const ez of ['Z', 'E']) {
    run(m, [['flip', 1, 2]]);
    assert.ok(stereoMatches(m, { ez }), ez);
    assert.ok(sameMolecule(m, 'CC=CC'));
    assertSoundGeometry(m, `flip ${ez}`);
  }
  const alkyne = run(fromSmiles('CC#CC'), [['bond', 1, 2], ['bond', 1, 2], ['flip', 2, 1]]);
  assert.ok(sameMolecule(alkyne, 'CC=CC') && stereoMatches(alkyne, { ez: 'Z' }));
});

test('flip: 입체중심의 배열은 그대로 둔다', () => {
  for (const rs of ['R', 'S']) {
    const m = setStereo(fromSmiles('CC(O)C=CC'), { rs, ez: 'E' });
    run(m, [['flip', 3, 4]]);
    assert.ok(stereoMatches(m, { rs, ez: 'Z' }), rs);
  }
});

test('flip: 고리 밖 C=C가 아니면 거절', () => {
  assertRefused(fromSmiles('CCCC'), 'flip', 1, 2);
  assertRefused(fromSmiles('CC#CC'), 'flip', 1, 2);
  assertRefused(fromSmiles('C1=CCCCC1'), 'flip', 0, 1);
  assertRefused(fromSmiles('C1=CC=CC=C1'), 'flip', 0, 1);
  assertRefused(fromSmiles('CC=CC'), 'flip', 0, 3);
  assertRefused(fromSmiles('CC=CC'), 'flip', 1);
  assertRefused(fromSmiles('CC=O'), 'flip', 1, 2);
});

test('difference는 첫 번째로 다른 점의 종류를 diagnose와 같은 문장에 붙여 돌려준다', () => {
  const cases = [
    ['element', 'CCC', { smiles: 'CCCBr' }],
    ['charge', 'N', { smiles: '[NH4+]' }],
    ['hydrogen', 'C=C', { smiles: 'CC' }],
    ['bond', 'C1CC1', { smiles: 'C=CC' }],
    ['link', 'CCCO', { smiles: 'CC(O)C' }],
    ['stereo', 'CC=CC', { smiles: 'CC=CC', ez: 'Z' }],
  ];
  for (const [kind, smiles, goal] of cases) {
    const mol = kind === 'stereo' ? setStereo(fromSmiles(smiles), { ez: 'E' }) : fromSmiles(smiles);
    const found = difference(mol, goal);
    assert.equal(found.kind, kind);
    assert.ok(found.text);
    assert.equal(diagnose(mol, goal), found.text);
  }
  assert.equal(difference(fromSmiles('CCO'), { smiles: 'OCC' }), null);
  assert.equal(diagnose(fromSmiles('CCO'), { smiles: 'OCC' }), '');
});
