import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMolecule, addAtom, addBond, neighbors, removeAtom, valenceUsed } from '../src/model.js';
import { RING_TEMPLATES, insertRingTemplate, loadPreset } from '../src/presets.js';
import { cycleBondOrder, formula, stability, syncHydrogens } from '../src/snap.js';
import { decodeState, decodeStateAsync, encodeState, encodeStateAsync, toMolBlock } from '../src/io.js';
import { renderSVG } from '../src/sketch2d.js';
import { parseSdf } from '../src/catalog.js';
import { aromaticRingSummary } from '../src/learning.js';

// 메틸 탄소에 구조 단위를 붙이고 수소를 채운 분자.
function methyl(key) {
  const m = createMolecule();
  addAtom(m, 'C', [0, 0, 0]);
  const ring = insertRingTemplate(m, 0, RING_TEMPLATES[key], [1, 0, 0]);
  return { m, ring };
}
const FORMULA = {
  benzene: 'C7H8', pyridine: 'C6H7N', furan: 'C5H6O', pyrrole: 'C5H7N', imidazole: 'C4H6N2', pyrimidine: 'C5H6N2',
  purine: 'C6H6N4', adenine: 'C6H7N5', guanine: 'C6H7N5O', cytosine: 'C5H7N3O', thymine: 'C6H8N2O2', uracil: 'C5H6N2O2',
};

test('구조 단위를 붙이고 수소를 채우면 메틸 치환체의 분자식이 된다', () => {
  for (const [key, expected] of Object.entries(FORMULA)) {
    const { m } = methyl(key);
    syncHydrogens(m);
    assert.equal(formula(m), expected, key);
    assert.deepEqual(stability(m).issues.filter((x) => x.msg.includes('원자가')), [], key);
  }
});

test('이미다졸과 피리미딘의 두 질소는 이웃하지 않는다', () => {
  for (const key of ['imidazole', 'pyrimidine']) {
    const { m } = methyl(key);
    const nitrogens = m.atoms.flatMap((a, i) => (a.el === 'N' ? [i] : []));
    assert.equal(nitrogens.length, 2);
    assert.ok(!neighbors(m, nitrogens[0]).includes(nitrogens[1]), key);
    assert.ok(neighbors(m, nitrogens[0]).some((i) => neighbors(m, nitrogens[1]).includes(i)), `${key} N–C–N`);
    assert.deepEqual(aromaticRingSummary(m).map((r) => r.piElectrons), [6], key);
  }
});

test('방향족 결합의 차수 변경은 거부하고 그대로 둔다', () => {
  const { m, ring } = methyl('benzene');
  for (const i of [ring[7], ring[6]].sort((a, b) => b - a)) removeAtom(m, i); // 이웃한 두 탄소의 H를 떼어 원자가를 비운다.
  for (const bond of m.bonds.filter((b) => b.order === 1.5)) {
    assert.deepEqual(cycleBondOrder(m, bond), { ok: false, reason: 'aromatic' });
    assert.equal(bond.order, 1.5);
  }
});

test('저장과 공유 링크를 거쳐도 방향족 고리의 원자가·안정도·수소 수가 같다', async () => {
  for (const key of Object.keys(FORMULA)) {
    const { m } = methyl(key);
    syncHydrogens(m);
    for (const back of [decodeState(encodeState(m)), await decodeStateAsync(await encodeStateAsync(m))]) {
      assert.deepEqual(back.atoms.map((a) => a.type), m.atoms.map((a) => a.type), key);
      assert.deepEqual(back.atoms.map((_, i) => valenceUsed(back, i)), m.atoms.map((_, i) => valenceUsed(m, i)), key);
      assert.deepEqual(aromaticRingSummary(back), aromaticRingSummary(m), key);
      syncHydrogens(back);
      assert.equal(formula(back), FORMULA[key]);
    }
  }
});

test('교육용 골격 표시는 저장을 거쳐도 남는다', () => {
  assert.equal(decodeState(encodeState(loadPreset('amp_5mp'))).educationalSketch, true);
  assert.equal(decodeState(encodeState(loadPreset('water'))).educationalSketch, undefined);
});

test('링크에 든 모르는 원자 타입은 버린다', () => {
  const link = btoa(JSON.stringify({ a: [['C', 0, 0, 0, 0, null, 0, 'N_R'], ['C', 1.5, 0, 0, 0, null, 0, '<img>'], ['C', 3, 0, 0, 0, null, 0, 'toString']], b: [] }));
  assert.deepEqual(decodeState(link).atoms.map((a) => a.type), [undefined, undefined, undefined]);
});

const KEKULE_DOUBLES = { benzene: 3, pyridine: 3, furan: 2, pyrrole: 2, imidazole: 2, pyrimidine: 3, purine: 4 };

test('MOL 내보내기는 방향족 고리를 교대 단일·이중결합으로 쓰고 원본은 그대로 둔다', () => {
  for (const [key, doubles] of Object.entries(KEKULE_DOUBLES)) {
    const { m } = methyl(key);
    syncHydrogens(m);
    const before = structuredClone(m);
    const back = parseSdf(toMolBlock(m));
    assert.equal(back.bonds.filter((b) => b.order === 2).length, doubles, key);
    assert.deepEqual(back.atoms.map((_, i) => valenceUsed(back, i)), m.atoms.map((_, i) => valenceUsed(m, i)), key);
    assert.deepEqual(m, before);
  }
});

test('2D 골격식은 방향족 고리를 교대 단일·이중결합으로 그린다', () => {
  const lines = (m) => (renderSVG(m).match(/<line [^>]*stroke="var\(--fg\)"/g) ?? []).length;
  for (const [key, doubles] of Object.entries(KEKULE_DOUBLES)) {
    const { m } = methyl(key);
    syncHydrogens(m);
    const heavy = m.bonds.filter((b) => m.atoms[b.i].el !== 'H' && m.atoms[b.j].el !== 'H').length;
    assert.equal(lines(m), heavy + doubles, key);
  }
});

test('Gly-Gly-Gly의 C 말단은 카복실산이다', () => {
  assert.equal(formula(loadPreset('glycine_tripeptide')), 'C6H11N3O4');
});
