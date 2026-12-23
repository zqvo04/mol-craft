import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPreset } from '../src/presets.js';
import { toXYZ, toMolBlock, toPDB, encodeState, decodeState, encodeStateAsync, decodeStateAsync } from '../src/io.js';

test('toXYZ 포맷', () => {
  const s = toXYZ(loadPreset('water'), 'test');
  const lines = s.trim().split('\n');
  assert.equal(lines[0].trim(), '3');
  assert.equal(lines[1].trim(), 'test');
  assert.match(lines[2], /^O\s+-?\d+\.\d{4}\s+-?\d+\.\d{4}\s+-?\d+\.\d{4}$/);
});

test('toMolBlock V2000 헤더/카운트 라인', () => {
  const s = toMolBlock(loadPreset('methane'));
  const lines = s.split('\n');
  assert.equal(lines[3].slice(0, 6), '  5  4');
  assert.match(lines[3], /V2000\s*$/);
  assert.ok(s.trimEnd().endsWith('M  END'));
});

test('toMolBlock 결합 블록이 1-based 인덱스를 쓴다', () => {
  const s = toMolBlock(loadPreset('water'));
  const bondLines = s.split('\n').slice(4 + 3, 4 + 3 + 2);
  assert.match(bondLines[0], /^\s+1\s+2\s+1/);
});

test('toPDB에 CONECT가 포함된다', () => {
  const s = toPDB(loadPreset('methane'));
  assert.ok(s.includes('HETATM'));
  assert.ok(s.includes('CONECT'));
  assert.ok(s.trimEnd().endsWith('END'));
});

test('encodeState/decodeState 왕복', () => {
  const m = loadPreset('sf6');
  const back = decodeState(encodeState(m));
  assert.equal(back.atoms.length, m.atoms.length);
  assert.deepEqual(back.bonds, m.bonds);
  assert.ok(Math.abs(back.atoms[1].pos[0] - m.atoms[1].pos[0]) < 0.001);
});

test('encodeState 결과가 URL 안전 문자만 포함한다', () => {
  assert.match(encodeState(loadPreset('methane')), /^[A-Za-z0-9\-_]+$/);
});

test('압축 왕복이 원본을 복원한다', async () => {
  const m = loadPreset('cyclohexane_chair');
  const enc = await encodeStateAsync(m);
  const back = await decodeStateAsync(enc);
  assert.equal(back.atoms.length, m.atoms.length);
  assert.deepEqual(back.bonds, m.bonds);
});

test('압축본이 무압축본보다 짧다', async () => {
  const m = loadPreset('sf6');
  assert.ok((await encodeStateAsync(m)).length < encodeState(m).length);
});

test('무압축 구형 링크도 계속 열린다 (하위 호환)', async () => {
  const m = loadPreset('water');
  const back = await decodeStateAsync(encodeState(m)); // 'z' 접두사 없음
  assert.equal(back.atoms.length, 3);
});

test('압축 문자열이 URL 안전 문자만 포함한다', async () => {
  assert.match(await encodeStateAsync(loadPreset('methane')), /^z[A-Za-z0-9\-_]+$/);
});

test('형식전하와 핵염기 태그가 동기·압축 공유 상태에서 보존된다', async () => {
  const molecule = loadPreset('amp_5mp');
  const plain = decodeState(encodeState(molecule));
  const packed = await decodeStateAsync(await encodeStateAsync(molecule));
  assert.deepEqual(plain.atoms.map((atom) => atom.charge), molecule.atoms.map((atom) => atom.charge));
  assert.equal(plain.atoms[0].nucleobase, 'adenine');
  assert.deepEqual(packed.atoms.map((atom) => atom.charge), molecule.atoms.map((atom) => atom.charge));
});

test('구형 무전하 상태는 charge 0으로 계속 열린다', () => {
  const legacy = btoa(JSON.stringify({ a: [['O', 0, 0, 0]], b: [] })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  assert.equal(decodeState(legacy).atoms[0].charge, 0);
});

test('MOL V2000 내보내기는 명시 형식전하를 M  CHG 레코드에 기록한다', () => {
  const mol = toMolBlock(loadPreset('glycine_zwitterion'));
  assert.match(mol, /M  CHG\s+2\s+1\s+1\s+5\s+-1/);
});

test('XYZ는 전하를 주석으로만 밝히고 PDB는 제한된 formal charge 열에 기록한다', () => {
  const molecule = loadPreset('glycine_zwitterion');
  assert.match(toXYZ(molecule), /comment only; use MOL\/share for machine-readable charges/);
  const chargedPdbRows = toPDB(molecule).split('\n').filter((line) => line.startsWith('HETATM') && /[1][+-]$/.test(line));
  assert.equal(chargedPdbRows.length, 2);
});

test('encodeState/decodeState가 입체 미지정 표시를 보존한다', async () => {
  const { encodeState, decodeState } = await import('../src/io.js');
  const mol = { atoms: [{ el: 'C', pos: [0, 0, 0], stereoUnspecified: true }, { el: 'H', pos: [1, 0, 0] }], bonds: [{ i: 0, j: 1, order: 1 }] };
  const back = decodeState(encodeState(mol));
  assert.equal(back.atoms[0].stereoUnspecified, true);
  assert.equal(back.atoms[1].stereoUnspecified, undefined);
});

test('압축 해시(encodeStateAsync)도 입체 미지정 표시를 보존한다', async () => {
  const { encodeStateAsync, decodeStateAsync } = await import('../src/io.js');
  const mol = { atoms: [{ el: 'C', pos: [0, 0, 0], stereoUnspecified: true }], bonds: [] };
  assert.equal((await decodeStateAsync(await encodeStateAsync(mol))).atoms[0].stereoUnspecified, true);
});

const pack = (value) => btoa(typeof value === 'string' ? value : JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

test('형식이 틀린 외부 구조는 두 디코더가 모두 거부한다', async () => {
  const C = ['C', 0, 0, 0];
  const bad = {
    '객체가 아님': 1,
    '원자 목록 없음': { b: [] },
    '결합 목록 없음': { a: [C] },
    '미지원 원소': { a: [['Fe', 0, 0, 0]], b: [] },
    '원소 자리의 HTML': { a: [['<img src=x>', 0, 0, 0]], b: [] },
    '배열로 감싼 원소': { a: [[['C'], 0, 0, 0]], b: [] },
    '프로토타입 속성 이름': { a: [['constructor', 0, 0, 0]], b: [] },
    '숫자가 아닌 좌표': { a: [['C', null, 'x', 0]], b: [] },
    '무한대 좌표': '{"a":[["C",1e999,0,0]],"b":[]}',
    '없는 원자와의 결합': { a: [C], b: [[0, 9, 1]] },
    '자기 자신과의 결합': { a: [C, C], b: [[1, 1, 1]] },
    '중복 결합': { a: [C, C], b: [[0, 1, 1], [1, 0, 1]] },
    '없는 결합 차수': { a: [C, C], b: [[0, 1, 9]] },
  };
  for (const [name, value] of Object.entries(bad)) {
    assert.throws(() => decodeState(pack(value)), undefined, name);
    await assert.rejects(decodeStateAsync(pack(value)), undefined, name);
  }
});

test('정해진 이름이 아닌 핵염기 태그는 버린다', () => {
  const [atom] = decodeState(pack({ a: [['C', 0, 0, 0, 0, '<img src=x onerror=alert(1)>', 0]], b: [] })).atoms;
  assert.equal('nucleobase' in atom, false);
});

test('공유 링크는 원자 수와 압축 해제 크기를 제한한다', async () => {
  const chain = (n) => ({ atoms: Array.from({ length: n }, (_, i) => ({ el: 'C', pos: [i, 0, 0] })), bonds: [] });
  assert.equal((await decodeStateAsync(await encodeStateAsync(chain(500)))).atoms.length, 500);
  await assert.rejects(decodeStateAsync(await encodeStateAsync(chain(501))));
  await assert.rejects(decodeStateAsync(encodeState(chain(501))));
  const bomb = new Uint8Array(await new Response(new Blob([' '.repeat(5e6)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  await assert.rejects(decodeStateAsync(`z${Buffer.from(bomb).toString('base64url')}`), /너무 큽니다/);
  // 실행취소·자동 저장은 사용자가 만든 구조라 크기로 막지 않는다.
  assert.equal(decodeState(encodeState(chain(501))).atoms.length, 501);
});

test('모든 프리셋이 검증을 통과해 왕복한다', async () => {
  const { PRESETS } = await import('../src/presets.js');
  for (const key of Object.keys(PRESETS)) {
    const mol = loadPreset(key);
    const back = await decodeStateAsync(await encodeStateAsync(mol));
    assert.deepEqual(back.bonds, mol.bonds.map(({ i, j, order }) => ({ i, j, order })), key);
    assert.deepEqual(back.atoms.map((a) => a.nucleobase), mol.atoms.map((a) => a.nucleobase), key);
  }
});
