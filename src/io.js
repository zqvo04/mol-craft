import { MAX_VALENCE, UFF_PARAMS } from './params.js';
import { aromatize, kekulize, kekulized } from './model.js';

const f4 = (x) => x.toFixed(4).padStart(10);

export function toXYZ(mol, comment = 'mol-craft') {
  const charged = mol.atoms.map((atom, index) => ({ index, charge: Number.isFinite(atom.charge) ? Math.trunc(atom.charge) : 0 }))
    .filter(({ charge }) => charge !== 0);
  const chargeNote = charged.length
    ? ` | formal charges: ${charged.map(({ index, charge }) => `${index + 1}${charge > 0 ? '+' : ''}${charge}`).join(', ')} (comment only; use MOL/share for machine-readable charges)`
    : '';
  const lines = [String(mol.atoms.length), `${comment}${chargeNote}`];
  for (const a of mol.atoms) {
    lines.push(`${a.el} ${a.pos.map((v) => v.toFixed(4)).join(' ')}`);
  }
  return lines.join('\n') + '\n';
}

export function toMolBlock(mol, title = 'mol-craft') {
  const L = [title, '  mol-craft', ''];
  L.push(
    `${String(mol.atoms.length).padStart(3)}${String(mol.bonds.length).padStart(3)}` +
    '  0  0  0  0  0  0  0  0999 V2000',
  );
  for (const a of mol.atoms) {
    L.push(`${f4(a.pos[0])}${f4(a.pos[1])}${f4(a.pos[2])} ${a.el.padEnd(3)} 0  0  0  0  0  0  0  0  0  0  0  0`);
  }
  for (const b of kekulized(mol).bonds) {
    L.push(`${String(b.i + 1).padStart(3)}${String(b.j + 1).padStart(3)}${String(b.order).padStart(3)}  0  0  0  0`);
  }
  const charged = mol.atoms
    .map((atom, index) => ({ index: index + 1, charge: Number.isFinite(atom.charge) ? Math.trunc(atom.charge) : 0 }))
    .filter(({ charge }) => charge !== 0);
  for (let offset = 0; offset < charged.length; offset += 8) {
    const chunk = charged.slice(offset, offset + 8);
    L.push(`M  CHG${String(chunk.length).padStart(3)}${chunk.map(({ index, charge }) => `${String(index).padStart(4)}${String(charge).padStart(4)}`).join('')}`);
  }
  L.push('M  END');
  return L.join('\n') + '\n';
}

export function toPDB(mol) {
  const L = [];
  mol.atoms.forEach((a, i) => {
    const charge = Number.isFinite(a.charge) ? Math.trunc(a.charge) : 0;
    const pdbCharge = charge === 0 ? '  ' : `${Math.min(9, Math.abs(charge))}${charge > 0 ? '+' : '-'}`;
    L.push(
      'HETATM' + String(i + 1).padStart(5) + ' ' + (a.el + String(i + 1)).padEnd(4).slice(0, 4) +
      ' LIG A   1    ' + a.pos.map((v) => v.toFixed(3).padStart(8)).join('') +
      '  1.00  0.00          ' + a.el.padStart(2) + pdbCharge,
    );
  });
  mol.atoms.forEach((_, i) => {
    const nb = mol.bonds.filter((b) => b.i === i || b.j === i).map((b) => (b.i === i ? b.j : b.i));
    if (nb.length) {
      L.push('CONECT' + String(i + 1).padStart(5) + nb.map((n) => String(n + 1).padStart(5)).join(''));
    }
  });
  L.push('END');
  return L.join('\n') + '\n';
}

// URL 해시용 상태. base64url로 인코딩해 '#s=' 뒤에 붙인다.
const b64url = (s) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = (s) => atob(s.replace(/-/g, '+').replace(/_/g, '/'));

const compact = (mol) => JSON.stringify({
  a: mol.atoms.map((x) => [x.el, ...x.pos.map((v) => Math.round(v * 1000) / 1000), Number.isFinite(x.charge) ? Math.trunc(x.charge) : 0, x.nucleobase ?? null, x.stereoUnspecified ? 1 : 0,
    x.type ?? null, x.aromaticLonePair ? 1 : 0, x.aromaticPiContribution ?? null]),
  b: mol.bonds.map((x) => [x.i, x.j, x.order]),
  ...(mol.educationalSketch ? { e: 1 } : {}),
});

export function encodeState(mol) {
  return b64url(compact(mol));
}

// 공유 링크와 저장본은 누구나 고쳐 쓸 수 있는 외부 입력이다. 원소 기호와 핵염기 이름은 화면에
// HTML로 들어가므로, 정해진 값만 통과시켜 뒤의 계산·표시 코드가 다시 의심하지 않게 한다.
const NUCLEOBASES = ['adenine', 'guanine', 'cytosine', 'thymine', 'uracil'];
// UFF 타입 이름의 앞 두 글자는 원소다(C_R, Cl).
const isTypeOf = (type, el) => Object.keys(UFF_PARAMS).includes(type) && type.slice(0, 2) === el.padEnd(2, '_');
const LINK_MAX_ATOMS = 500;
const LINK_MAX_BYTES = 200_000;

function toMolecule(o, maxAtoms = Infinity) {
  if (o.a.length > maxAtoms) throw new Error('구조가 너무 큽니다');
  const seen = new Set();
  for (const [el, x, y, z] of o.a) {
    if (!Object.keys(MAX_VALENCE).includes(el) || ![x, y, z].every(Number.isFinite)) throw new Error('잘못된 원자');
  }
  for (const [i, j, order] of o.b) {
    const key = `${Math.min(i, j)}-${Math.max(i, j)}`;
    if (![i, j].every((k) => Number.isInteger(k) && k >= 0 && k < o.a.length) || i === j
      || ![1, 1.5, 2, 3].includes(order) || seen.has(key)) throw new Error('잘못된 결합');
    seen.add(key);
  }
  const mol = {
    atoms: o.a.map(([el, x, y, z, charge = 0, nucleobase = null, unspecified = 0, type = null, lonePair = 0, pi = null]) => ({
      el, pos: [x, y, z], charge: Math.trunc(charge) || 0,
      ...(NUCLEOBASES.includes(nucleobase) ? { nucleobase } : {}), ...(unspecified ? { stereoUnspecified: true } : {}),
      ...(isTypeOf(type, el) ? { type } : {}), ...(lonePair ? { aromaticLonePair: true } : {}), ...([0, 1, 2].includes(pi) ? { aromaticPiContribution: pi } : {}),
    })),
    bonds: o.b.map(([i, j, order]) => ({ i, j, order })),
    ...(o.e ? { educationalSketch: true } : {}),
  };
  // 방향족 정보를 담지 않던 시절의 링크와 저장본은 결합 차수에서 다시 계산한다.
  const aromatic = mol.bonds.filter((b) => b.order === 1.5);
  if (aromatic.length && o.a.every((atom) => atom.length < 8)) {
    kekulize(mol);
    aromatize({ atoms: mol.atoms, bonds: aromatic });
  }
  return mol;
}

export function decodeState(str, maxAtoms) {
  return toMolecule(JSON.parse(unb64url(str)), maxAtoms);
}

// 브라우저 네이티브 CompressionStream. Node 18+에도 전역으로 있어 테스트가 그대로 돈다.
// ponytail: pako/fflate 같은 압축 라이브러리를 쓰지 않는다. 플랫폼이 이미 준다.
async function streamThrough(bytes, stream, maxBytes = Infinity) {
  let size = 0;
  const limit = new TransformStream({
    transform(chunk, controller) {
      size += chunk.length;
      if (size > maxBytes) throw new Error('구조가 너무 큽니다'); // 작은 링크가 거대한 데이터로 풀리는 것을 막는다.
      controller.enqueue(chunk);
    },
  });
  const out = new Blob([bytes]).stream().pipeThrough(stream).pipeThrough(limit);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

const bytesToB64url = (u8) =>
  btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlToBytes = (s) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function encodeStateAsync(mol) {
  if (typeof CompressionStream === 'undefined') return encodeState(mol);
  const packed = await streamThrough(new TextEncoder().encode(compact(mol)), new CompressionStream('deflate-raw'));
  return 'z' + bytesToB64url(packed);
}

export async function decodeStateAsync(str) {
  if (!str.startsWith('z')) return decodeState(str, LINK_MAX_ATOMS); // 구버전 무압축 링크
  const raw = await streamThrough(b64urlToBytes(str.slice(1)), new DecompressionStream('deflate-raw'), LINK_MAX_BYTES);
  return toMolecule(JSON.parse(new TextDecoder().decode(raw)), LINK_MAX_ATOMS);
}

// SMILES는 정규화 알고리즘이 필요해 직접 구현하지 않는다.
// 앱에서 버튼을 누를 때만 RDKit JS(WASM, ~8MB)를 동적 로드해 한 줄로 변환한다.
export async function toSMILES(mol) {
  const initRDKitModule = window.initRDKitModule;
  if (!initRDKitModule) throw new Error('RDKit 스크립트가 로드되지 않았습니다');
  const RDKit = await initRDKitModule();
  const m = RDKit.get_mol(toMolBlock(mol));
  try { return m.get_smiles(); } finally { m.delete(); }
}
