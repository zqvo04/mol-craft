import {
  createMolecule, addAtom, addBond, bondBetween, neighbors, removeAtom, pruneAtom, branchAtoms,
  findRings, aromatize, atomCharge, chargeValenceCap,
} from './model.js';
import { MAX_VALENCE } from './params.js';
import { add, cross, dihedralDeg, distance, dot, rotateAround, scale, sub, unit } from './geom.js';
import { implicitH, idealDirection, substituteHydrogen, syncHydrogens } from './snap.js';
import { bondLength, minimize, typeAtom } from './uff.js';
import { RING_TEMPLATES, insertRingTemplate } from './presets.js';
import { stereochemicalAssignments } from './learning.js';
import { layout } from './sketch2d.js';

export const NAME = {
  H: '수소', B: '붕소', C: '탄소', N: '질소', O: '산소', F: '플루오린', Si: '규소', P: '인', S: '황', Cl: '염소', Br: '브로민', I: '아이오딘',
};
// 받침이 있으면 앞 조사, 없으면 뒤 조사(탄소가·인이).
export const josa = (word, withFinal, without) =>
  word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 ? withFinal : without);

const isH = (mol, i) => mol.atoms[i].el === 'H';
const hydrogensOf = (mol, i) => neighbors(mol, i).filter((n) => isH(mol, n));
const cloneMol = (mol) => ({
  ...mol,
  atoms: mol.atoms.map((a) => ({ ...a, pos: [...a.pos] })),
  bonds: mol.bonds.map((b) => ({ ...b })),
});

// ---- SMILES ----------------------------------------------------------------

const TOKEN = /\[([A-Z][a-z]?)(?:H(\d?))?([+-]?)\]|(Cl|Br|[BCNOFPSI])|([=#])|([()])|([1-9])/y;
const BOND_ORDER = { '=': 2, '#': 3 };

export function parseSmiles(s) {
  const fail = (why) => { throw new Error(`SMILES를 읽을 수 없습니다(${why}): ${s}`); };
  const atoms = [];
  const bonds = [];
  const bracketH = new Map();
  const branches = [];
  const rings = new Map(); // 고리 번호 -> { atom, order }
  let prev = null;
  let order = null;

  const connect = (i, j, value) => {
    if (i === j || bondBetween({ bonds }, i, j)) fail('잘못된 고리 번호');
    addBond({ bonds }, i, j, value);
  };
  const pushAtom = (el, charge) => {
    if (MAX_VALENCE[el] === undefined) fail(`지원하지 않는 원소 ${el}`);
    if (prev === null && (atoms.length || order)) fail('이어지지 않은 원자');
    atoms.push({ el, charge });
    if (prev !== null) connect(prev, atoms.length - 1, order ?? 1);
    prev = atoms.length - 1;
    order = null;
  };
  const ringDigit = (digit) => {
    if (prev === null) fail('원자 없는 고리 번호');
    const open = rings.get(digit);
    if (open) {
      if (open.order && order && open.order !== order) fail('고리 양쪽의 결합 차수가 다름');
      connect(open.atom, prev, order ?? open.order ?? 1);
      rings.delete(digit);
    } else rings.set(digit, { atom: prev, order });
    order = null;
  };

  let opened = false; // 바로 앞 글자가 여는 괄호인지
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < s.length) {
    const at = TOKEN.lastIndex;
    const m = TOKEN.exec(s);
    if (!m) fail(`${at + 1}번째 글자`);
    const [, bracketEl, hCount, sign, el, bond, paren, digit] = m;
    if (opened && paren) fail('빈 괄호나 겹친 괄호');
    opened = paren === '(';
    if (bracketEl) {
      pushAtom(bracketEl, sign === '+' ? 1 : sign === '-' ? -1 : 0);
      bracketH.set(atoms.length - 1, hCount === undefined ? 0 : Number(hCount || 1));
    } else if (el) pushAtom(el, 0);
    else if (bond) {
      if (order || prev === null) fail('결합 기호');
      order = BOND_ORDER[bond];
    } else if (digit) ringDigit(digit);
    else if (order || prev === null) fail('괄호');
    else if (paren === '(') branches.push(prev);
    else {
      if (!branches.length) fail('괄호 짝');
      prev = branches.pop();
    }
  }
  if (!atoms.length || order || branches.length || rings.size) fail('끝나지 않은 표기');
  atoms.forEach((atom, i) => {
    const h = implicitH({ atoms, bonds }, i);
    if (h < 0 || (bracketH.has(i) && bracketH.get(i) !== h)) fail(`${atom.el}${i} 원자가`);
  });
  return { atoms, bonds };
}

// ---- 방향족 표시 ------------------------------------------------------------

// model.aromatize는 π 전자를 내지 않는 원자가 낀 고리(사이클로헥센, 테트라하이드로피란,
// 유라실)도 합이 2·6이면 1.5차로 바꾼다. 그대로 쓰면 이중결합이 사라지고 결합 편집이 막히므로
// 모든 원자가 π계에 참여하는 고리만 골라 넘긴다.
function markAromatic(mol) {
  for (const ring of findRings(mol)) {
    const ringBonds = mol.bonds.filter((b) => ring.includes(b.i) && ring.includes(b.j));
    const conjugated = ring.every((i) => ringBonds.some((b) => (b.i === i || b.j === i) && b.order > 1)
      || (mol.atoms[i].el !== 'C' && atomCharge(mol.atoms[i]) <= 0));
    if (conjugated) aromatize({ atoms: mol.atoms, bonds: ringBonds });
  }
}

// 1.5차 결합을 교대하는 단일·이중결합으로 되돌린다. 편집을 정수 차수에서 하고 나중에 다시
// 표시하면, 고리를 끊었을 때 낡은 방향족 타입·비공유쌍 표시가 남지 않는다.
function kekulize(mol) {
  for (const a of mol.atoms) {
    delete a.type; delete a.aromaticLonePair; delete a.aromaticPiContribution;
  }
  const aromatic = mol.bonds.filter((b) => b.order === 1.5);
  for (const b of aromatic) b.order = 1;
  const needs = new Set(aromatic.flatMap((b) => [b.i, b.j]).filter((i) => implicitH(mol, i) > 0));
  const match = () => {
    const [i] = needs;
    if (i === undefined) return true;
    for (const b of aromatic) {
      const j = b.i === i ? b.j : b.j === i ? b.i : -1;
      if (!needs.has(j)) continue;
      needs.delete(i); needs.delete(j); b.order = 2;
      if (match()) return true;
      needs.add(i); needs.add(j); b.order = 1;
    }
    return false;
  };
  match();
}

// ---- 3D 생성 ----------------------------------------------------------------

function soundGeometry(mol) {
  const close = mol.atoms.some((a, i) => mol.atoms.some((b, j) => i < j && a.el !== 'H' && b.el !== 'H'
    && !bondBetween(mol, i, j) && distance(a.pos, b.pos) < 1.95));
  return !close && mol.bonds.every((b) => {
    const d = distance(mol.atoms[b.i].pos, mol.atoms[b.j].pos);
    return d > 0.9 && d < 2.2;
  });
}

const hasFlexibleRing = (mol) => findRings(mol).some((ring) => ring.length >= 5
  && ring.some((i) => mol.atoms[i].el === 'C' && neighbors(mol, i).length === 4));

// 골격식 배치를 Å로 키우고 z를 흔들어(평면 안장점 회피) 완화한다. 포화 고리는 흔든 모양에 따라
// 의자형·보트형이 갈리므로 몇 번 시도해 가장 안정한 것을 고른다.
export function fromSmiles(s) {
  const graph = parseSmiles(s);
  const flat = layout(graph);
  let best = null;
  for (let seed = 1; seed <= 12; seed++) {
    const mol = createMolecule();
    graph.atoms.forEach((a, i) => {
      const jitter = (k) => 0.4 * Math.sin((i + 1) * 12.9898 * seed + k * 78.233);
      const [x, y] = flat.get(i);
      addAtom(mol, a.el, [1.5 * x + jitter(1), 1.5 * y + jitter(2), jitter(3)], a.charge);
    });
    graph.bonds.forEach((b) => addBond(mol, b.i, b.j, b.order));
    markAromatic(mol);
    syncHydrogens(mol);
    const { energyAfter } = minimize(mol);
    if (!soundGeometry(mol)) continue;
    if (!best || energyAfter < best.energy - 0.1) best = { mol, energy: energyAfter };
    if (seed >= 3 || !hasFlexibleRing(mol)) break;
  }
  if (!best) throw new Error(`3D 구조를 만들 수 없습니다: ${s}`);
  return best.mol;
}

// ---- 입체 배열 ---------------------------------------------------------------

const configurations = (mol) => {
  const { rs, ez } = stereochemicalAssignments(mol);
  return { rs: rs.map((x) => x.configuration), ez: ez.map((x) => x.configuration) };
};
const sortedKey = (list) => [...list].sort().join(',');
const allows = (spec, list) => spec === undefined
  || spec.split('|').some((option) => sortedKey(option.split(',')) === sortedKey(list));

export function stereoMatches(mol, { rs, ez } = {}) {
  const now = configurations(mol);
  return allows(rs, now.rs) && allows(ez, now.ez);
}

// 고리에 묶이지 않은 가지 둘을 이등분선 둘레로 180° 돌려 맞바꾼다. 강체 회전이라 가지 안쪽의
// 다른 입체중심은 그대로다. 그런 가지가 둘이 안 되면 false.
function invertCenter(mol, c) {
  const free = neighbors(mol, c).map((n) => branchAtoms(mol, c, n)).filter(Boolean)
    .sort((a, b) => a.length - b.length);
  if (free.length < 2) return false;
  const origin = mol.atoms[c].pos;
  const axis = add(...free.slice(0, 2).map(([n]) => unit(sub(mol.atoms[n].pos, origin))));
  for (const i of [...free[0], ...free[1]]) mol.atoms[i].pos = rotateAround(mol.atoms[i].pos, origin, axis, 180);
  return true;
}

function flipDoubleBond(mol, [i, j]) {
  const axis = sub(mol.atoms[j].pos, mol.atoms[i].pos);
  for (const a of branchAtoms(mol, i, j) ?? []) mol.atoms[a].pos = rotateAround(mol.atoms[a].pos, mol.atoms[i].pos, axis, 180);
}

export function setStereo(mol, { rs, ez } = {}) {
  const first = (spec) => spec?.split('|')[0].split(',') ?? [];
  const now = stereochemicalAssignments(mol);
  first(rs).forEach((want, k) => {
    if (now.rs[k] && now.rs[k].configuration !== want) invertCenter(mol, now.rs[k].center);
  });
  first(ez).forEach((want, k) => {
    if (now.ez[k] && now.ez[k].configuration !== want) flipDoubleBond(mol, now.ez[k].bond);
  });
  minimize(mol);
  if (!stereoMatches(mol, { rs: rs?.split('|')[0], ez: ez?.split('|')[0] })) {
    throw new Error(`입체 배열을 맞출 수 없습니다: ${rs ?? ''} ${ez ?? ''}`);
  }
  return mol;
}

// 편집 전 입체중심의 공간 배열을 기억한다. 원자 번호는 H를 떼면 밀리므로 원자 객체로 적는다.
const handedness = (center, ligands) => {
  const [a, b, c, d] = ligands.map((x) => sub(x.pos, center.pos));
  return Math.sign(dot(sub(a, d), cross(sub(b, d), sub(c, d))));
};
const rememberCenters = (mol) => stereochemicalAssignments(mol).rs.map(({ center }) => {
  const ligands = neighbors(mol, center).map((n) => mol.atoms[n]);
  return { atom: mol.atoms[center], ligands, sign: handedness(mol.atoms[center], ligands) };
});

// 최소화나 고리 닫기로 뒤집힌 중심을 되돌린다. 리간드 하나가 바뀐 중심은 새 리간드를 그 자리로
// 본다(치환은 배열 유지). 되돌릴 수 없으면 false.
function restoreCenters(mol, centers) {
  const flipped = () => centers.flatMap(({ atom, ligands, sign }) => {
    const c = mol.atoms.indexOf(atom);
    if (c < 0) return [];
    const now = neighbors(mol, c).map((n) => mol.atoms[n]);
    const added = now.filter((x) => !ligands.includes(x));
    if (now.length !== 4 || added.length > 1) return [];
    const order = ligands.map((x) => (now.includes(x) ? x : added[0]));
    return handedness(atom, order) === sign ? [] : [c];
  });
  const wrong = flipped();
  if (!wrong.length) return true;
  if (!wrong.every((c) => invertCenter(mol, c))) return false;
  minimize(mol);
  return !flipped().length;
}

// ---- 조립 연산 ---------------------------------------------------------------

const OK = { ok: true };
const no = (reason) => ({ ok: false, reason });

function addHydrogen(mol, i) {
  const pos = add(mol.atoms[i].pos, scale(idealDirection(mol, i), bondLength(typeAtom(mol, i), 'H_', 1)));
  const h = addAtom(mol, 'H', pos);
  addBond(mol, i, h);
  return h;
}

// 누른 원자만 맞춘다. syncHydrogens는 분자 전체를 채워서 학습자가 비워 둔 자리까지 메운다.
// H를 떼면 번호가 밀리므로 원자 객체로 가리킨다. 뗄 H가 모자라면 false.
function fitHydrogens(mol, atom) {
  const i = () => mol.atoms.indexOf(atom);
  while (implicitH(mol, i()) > 0) addHydrogen(mol, i());
  while (implicitH(mol, i()) < 0) {
    const [h] = hydrogensOf(mol, i());
    if (h === undefined) return false;
    removeAtom(mol, h);
  }
  return true;
}

// 치환할 H의 번호: 누른 H, 또는 무거운 원자의 빈 자리(H를 임시로 채움)나 그 원자의 H.
function siteHydrogen(mol, i) {
  if (isH(mol, i)) return i;
  return implicitH(mol, i) > 0 ? addHydrogen(mol, i) : hydrogensOf(mol, i)[0];
}

function attachElement(mol, el, i) {
  if (el === 'H') {
    if (isH(mol, i)) return no('수소는 결합을 하나만 만듭니다. 다른 원자를 눌러 주세요.');
    if (implicitH(mol, i) <= 0) return no(`이 ${NAME[mol.atoms[i].el]}에는 빈 자리가 없습니다.`);
    addHydrogen(mol, i);
    return OK;
  }
  const h = siteHydrogen(mol, i);
  if (h === undefined) return no(`이 ${NAME[mol.atoms[i].el]}에는 빈 자리도, 바꿀 수소도 없습니다.`);
  return substituteHydrogen(mol, h, el) ? OK : no('이 수소는 바꿀 수 없습니다.');
}

function attachRing(mol, key, i) {
  const h = siteHydrogen(mol, i);
  const anchor = h === undefined ? undefined : neighbors(mol, h)[0];
  if (anchor === undefined) return no('고리를 붙일 수소를 눌러 주세요.');
  const anchorAtom = mol.atoms[anchor];
  const dir = sub(mol.atoms[h].pos, anchorAtom.pos);
  removeAtom(mol, h);
  insertRingTemplate(mol, mol.atoms.indexOf(anchorAtom), outwardTemplate(key), dir);
  kekulize(mol);
  return OK;
}

// 템플릿은 첨부 탄소가 +X쪽 끝이고 insertRingTemplate은 +X를 결합 방향에 맞추므로, 그대로
// 넣으면 고리가 앵커를 감싼 채 겹친다. z축으로 180° 돌려 고리가 앵커 바깥쪽에 놓이게 한다.
// 사이클로헥세인은 납작해서 최소화가 보트형에 갇힐 수 있어 탄소를 번갈아 위아래로 민다
// (0번 탄소의 H가 위 = axial이므로 새 결합은 equatorial).
function outwardTemplate(key) {
  const template = RING_TEMPLATES[key];
  const carbonOf = (k) => (k < 6 ? k : template.bonds.find(([, j]) => j === k)[0]);
  const pucker = (k) => (key === 'cyclohexane' ? (carbonOf(k) % 2 ? -0.25 : 0.25) : 0);
  return {
    ...template,
    atoms: template.atoms.map(([el, [x, y, z], type], k) => [el, [-x, -y, z + pucker(k)], type]),
  };
}

function changeBond(mol, i, j) {
  if (!mol.atoms[j] || i === j) return no('서로 다른 두 원자를 골라 주세요.');
  if (isH(mol, i) || isH(mol, j)) return no('수소는 결합을 하나만 만듭니다. 수소가 아닌 두 원자를 골라 주세요.');
  const bond = bondBetween(mol, i, j);
  const ends = [mol.atoms[i], mol.atoms[j]];
  const full = [i, j].find((k) => implicitH(mol, k) + hydrogensOf(mol, k).length <= 0);
  if (!bond || bond.order === 1) {
    if (full !== undefined) return no(`${josa(NAME[mol.atoms[full].el], '이', '가')} 이미 결합을 모두 써서 더 이을 수 없습니다.`);
    if (bond) bond.order = 2;
    else {
      dropFacingHydrogen(mol, ends[0], ends[1]);
      dropFacingHydrogen(mol, ends[1], ends[0]);
      addBond(mol, mol.atoms.indexOf(ends[0]), mol.atoms.indexOf(ends[1]));
    }
  } else {
    // 작은 고리에는 직선인 삼중결합이 들어갈 수 없다.
    const smallRing = findRings(mol).some((r) => r.length < 8 && r.includes(i) && r.includes(j));
    bond.order = bond.order === 2 && full === undefined && !smallRing ? 3 : 1;
  }
  for (const end of ends) fitHydrogens(mol, end);
  return OK;
}

// 고리를 닫을 때는 상대 쪽을 향한 H를 떼야 나머지가 덜 뒤틀린다.
function dropFacingHydrogen(mol, atom, partner) {
  const i = mol.atoms.indexOf(atom);
  if (implicitH(mol, i) > 0) return;
  const gap = (h) => distance(mol.atoms[h].pos, partner.pos);
  removeAtom(mol, hydrogensOf(mol, i).reduce((a, b) => (gap(b) < gap(a) ? b : a)));
}

// 곧게 편 사슬의 양 끝을 이으면 최소화가 납작한 고리(안장점)에서 멈춘다. 포화 고리가 납작하면
// 원자를 위아래로 조금 밀어 접힌 모양으로 내려가게 한다. 민 고리가 있으면 true.
function puckerFlatRings(mol) {
  const flat = findRings(mol).filter((ring) => {
    const at = (k) => mol.atoms[ring[k % ring.length]].pos;
    return ring.length > 3
      && mol.bonds.every((b) => b.order === 1 || !(ring.includes(b.i) || ring.includes(b.j)))
      && ring.every((_, k) => Math.abs(dihedralDeg(at(k), at(k + 1), at(k + 2), at(k + 3))) < 10);
  });
  for (const ring of flat) {
    const [a, b, c] = ring.map((i) => mol.atoms[i].pos);
    const normal = unit(cross(sub(b, a), sub(c, b)));
    ring.forEach((i, k) => {
      const lift = scale(normal, 0.4 * Math.cos((2 * Math.PI * Math.floor(ring.length / 2) * k) / ring.length));
      // 붙어 있는 H를 두고 오면 최소화가 고리를 다시 납작하게 끌어당긴다.
      for (const n of [i, ...hydrogensOf(mol, i)]) mol.atoms[n].pos = add(mol.atoms[n].pos, lift);
    });
  }
  return flat.length > 0;
}

function eraseAtom(mol, i) {
  if (isH(mol, i)) return no('수소는 자동으로 채워집니다. 수소가 아닌 원자를 눌러 주세요.');
  if (mol.atoms.filter((a) => a.el !== 'H').length === 1) return no('마지막 남은 원자는 지울 수 없습니다.');
  const target = mol.atoms[i];
  const around = neighbors(mol, i).filter((n) => !isH(mol, n)).map((n) => mol.atoms[n]);
  // 지울 원자의 H를 먼저 떼지 않으면 외톨이 H가 남길 조각으로 뽑힐 수 있다.
  for (const h of hydrogensOf(mol, i).sort((a, b) => b - a)) removeAtom(mol, h);
  pruneAtom(mol, mol.atoms.indexOf(target));
  for (const atom of around) if (mol.atoms.includes(atom)) fitHydrogens(mol, atom);
  return OK;
}

function changeCharge(mol, i, delta) {
  const atom = mol.atoms[i];
  const charge = atomCharge(atom) + delta;
  const supported = charge === 0 || ['C', 'N', 'O'].includes(atom.el) || (charge > 0 && ['S', 'P'].includes(atom.el));
  if (Math.abs(charge) > 1) return no('전하는 −1에서 +1까지만 바꿀 수 있습니다.');
  if (!supported) return no(`여기서는 ${NAME[atom.el]}에 이 전하를 둘 수 없습니다.`);
  atom.charge = charge;
  return fitHydrogens(mol, atom) ? OK : no(`이 ${NAME[atom.el]}에는 뗄 수소가 없어 전하를 바꿀 수 없습니다.`);
}

function flipAlkene(mol, i, j) {
  const bond = bondBetween(mol, i, j);
  if (!bond) return no('이중결합으로 이어진 두 탄소를 골라 주세요.');
  if (!branchAtoms(mol, i, j)) return no('고리 안의 결합은 고리에 묶여 있어 뒤집을 수 없습니다.');
  if (bond.order !== 2 || mol.atoms[i].el !== 'C' || mol.atoms[j].el !== 'C') {
    return no('탄소와 탄소 사이의 이중결합만 뒤집을 수 있습니다.');
  }
  flipDoubleBond(mol, [i, j]);
  return OK;
}

function edit(mol, tool, i, j) {
  if (tool === 'bond') return changeBond(mol, i, j);
  if (tool === 'flip') return flipAlkene(mol, i, j);
  if (tool === 'erase') return eraseAtom(mol, i);
  if (tool === '+' || tool === '-') return changeCharge(mol, i, tool === '+' ? 1 : -1);
  if (tool === 'benzene' || tool === 'cyclohexane') return attachRing(mol, tool, i);
  if (MAX_VALENCE[tool] !== undefined) return attachElement(mol, tool, i);
  return no('사용할 수 없는 도구입니다.');
}

export function applyOp(mol, tool, i, j) {
  if (!mol.atoms[i]) return no('원자를 골라 주세요.');
  if (tool === 'bond' && bondBetween(mol, i, j)?.order === 1.5) {
    return no('방향족 고리의 결합은 모두 같은 1.5차라서 하나만 바꿀 수 없습니다.');
  }
  const work = cloneMol(mol);
  kekulize(work);
  const centers = rememberCenters(work);
  const result = edit(work, tool, i, j);
  if (!result.ok) return result;
  markAromatic(work);
  // 원소는 "누른 자리에 그대로" 붙어야 하므로 모양을 정돈하지 않는다.
  if (MAX_VALENCE[tool] === undefined) {
    minimize(work);
    if (tool === 'bond' && puckerFlatRings(work)) minimize(work);
    if (!restoreCenters(work, centers)) return no('이렇게 이으면 분자 모양이 무너집니다. 다른 원자를 골라 주세요.');
  }
  mol.atoms = work.atoms;
  mol.bonds = work.bonds;
  return OK;
}

// ---- 비교와 진단 -------------------------------------------------------------

// 무거운 원자마다 수소 수와 이웃을 적은 그래프. 명시적 H(mol)와 생략된 H(SMILES)를 같은 꼴로 만든다.
function heavyGraph(mol, normalise) {
  const ids = mol.atoms.map((_, i) => i).filter((i) => !isH(mol, i));
  const hydrogens = ids.map((i) => hydrogensOf(mol, i).length);
  const work = { atoms: mol.atoms.map((a) => ({ ...a })), bonds: mol.bonds.map((b) => ({ ...b })) };
  normalise(work);
  const atoms = ids.map((i, k) => ({ el: mol.atoms[i].el, charge: atomCharge(mol.atoms[i]), h: hydrogens[k], links: new Map() }));
  const bonds = work.bonds.filter((b) => !isH(mol, b.i) && !isH(mol, b.j));
  for (const { i, j, order } of bonds) {
    const [a, b] = [ids.indexOf(i), ids.indexOf(j)];
    atoms[a].links.set(b, order);
    atoms[b].links.set(a, order);
  }
  return { atoms, orders: bonds.map((b) => b.order) };
}

function targetGraph(smiles, normalise) {
  const parsed = parseSmiles(smiles);
  const graph = heavyGraph(parsed, normalise);
  graph.atoms.forEach((a, i) => { a.h = implicitH(parsed, i); });
  return graph;
}

function isomorphic(a, b) {
  if (a.atoms.length !== b.atoms.length || a.orders.length !== b.orders.length) return false;
  const image = [];
  const fits = (x, y) => x.el === y.el && x.charge === y.charge && x.h === y.h && x.links.size === y.links.size;
  const extend = (k) => {
    if (k === a.atoms.length) return true;
    return b.atoms.some((candidate, c) => {
      if (image.includes(c) || !fits(a.atoms[k], candidate)) return false;
      if (![...a.atoms[k].links].every(([n, order]) => n >= k || candidate.links.get(image[n]) === order)) return false;
      image[k] = c;
      if (extend(k + 1)) return true;
      image.length = k;
      return false;
    });
  };
  return extend(0);
}

// 비교에는 원래 aromatize를 양쪽에 똑같이 쓴다. 락탐을 1.5차로 표시한 분자가 들어와도 같게 보이고,
// 원자별 H 수를 함께 비교하므로 서로 다른 분자가 합쳐지지는 않는다.
export const sameMolecule = (mol, smiles) => isomorphic(heavyGraph(mol, aromatize), targetGraph(smiles, aromatize));

const countBy = (list) => list.reduce((map, x) => map.set(x, (map.get(x) ?? 0) + 1), new Map());
const lackOrExcess = (subject, delta) => `${subject} ${Math.abs(delta)}개 ${delta < 0 ? '부족합니다' : '많습니다'}.`;

// 두 목록에서 개수가 다른 첫 항목. order가 앞선 항목부터 본다.
function firstDifference(now, goal, order) {
  const [a, b] = [countBy(now), countBy(goal)];
  const key = order.find((x) => (a.get(x) ?? 0) !== (b.get(x) ?? 0));
  return key === undefined ? null : { key, delta: (a.get(key) ?? 0) - (b.get(key) ?? 0), goal: b.get(key) ?? 0 };
}

const ELEMENT_ORDER = ['C', 'N', 'O', 'S', 'P', 'F', 'Cl', 'Br', 'I', 'B', 'Si'];
const BOND_NAME = { 3: '삼중결합', 2: '이중결합', 1.5: '방향족 결합', 1: '단일결합' };

function chargeDifference(now, goal) {
  const keys = (g) => g.atoms.filter((a) => a.charge).map((a) => `${a.charge > 0 ? '양' : '음'}${a.el}`);
  const all = ELEMENT_ORDER.flatMap((el) => [`양${el}`, `음${el}`]);
  const diff = firstDifference(keys(now), keys(goal), all);
  return diff && `전하가 다릅니다. ${lackOrExcess(`${diff.key[0]}전하를 띤 ${josa(NAME[diff.key.slice(1)], '이', '가')}`, diff.delta)}`;
}

function hydrogenDifference(now, goal) {
  const total = (g) => g.atoms.reduce((sum, a) => sum + a.h, 0);
  const delta = total(now) - total(goal);
  if (!delta) return null;
  const hint = delta > 0 ? '다중결합이나 고리가 더 필요한지 살펴보세요.' : '빈 자리나 필요 없는 다중결합·고리가 있는지 살펴보세요.';
  return `${lackOrExcess('수소가', delta)} ${hint}`;
}

// 목표에만 있는 이웃 관계 하나를 짚어 준다. 헤테로원자가 작용기를 정하므로 먼저 본다.
function linkDifference(now, goal) {
  const describe = (g, a) => {
    const around = countBy([...a.links.keys()].map((n) => g.atoms[n].el));
    if (a.h) around.set('H', a.h);
    const parts = [...ELEMENT_ORDER, 'H'].filter((el) => around.has(el)).map((el) => `${NAME[el]} ${around.get(el)}개`);
    return `${a.el}|${parts.join(', ')}`;
  };
  const keys = (g) => g.atoms.map((a) => describe(g, a));
  const order = [...new Set(keys(goal))].sort((a, b) => a.startsWith('C|') - b.startsWith('C|'));
  const missing = order.find((key) => (countBy(keys(now)).get(key) ?? 0) < countBy(keys(goal)).get(key));
  if (!missing) return '원자마다 이웃은 맞지만 놓인 위치가 다릅니다. 치환기나 다중결합 사이의 간격을 살펴보세요.';
  const [el, around] = missing.split('|');
  return `원자의 개수는 맞지만 연결 순서가 다릅니다. 목표에는 ${around}와 이어진 ${josa(NAME[el], '이', '가')} 더 있어야 합니다.`;
}

function stereoDifference(mol, goal) {
  const now = configurations(mol);
  for (const kind of ['rs', 'ez']) {
    if (allows(goal[kind], now[kind])) continue;
    if (!now[kind].length) return '연결은 맞지만 입체 배열이 정해지지 않았습니다.';
    return `연결은 맞지만 지금 배열은 ${sortedKey(now[kind])}입니다. 목표 배열은 ${goal[kind].replaceAll('|', ' 또는 ')}입니다.`;
  }
  return '';
}

// 첫 번째로 다른 점과 그 종류를 알려 준다. 목표와 같으면 null. 종류는 낮은 난이도 피드백에 쓴다.
export function difference(mol, goal) {
  const of = (kind, text) => (text ? { kind, text } : null);
  if (sameMolecule(mol, goal.smiles)) return of('stereo', stereoDifference(mol, goal));
  const now = heavyGraph(mol, markAromatic);
  const target = targetGraph(goal.smiles, markAromatic);
  const elements = firstDifference(now.atoms.map((a) => a.el), target.atoms.map((a) => a.el), ELEMENT_ORDER);
  if (elements) return of('element', lackOrExcess(josa(NAME[elements.key], '이', '가'), elements.delta));
  const orders = () => firstDifference(now.orders, target.orders, [3, 2, 1.5, 1]);
  return of('charge', chargeDifference(now, target)) ?? of('hydrogen', hydrogenDifference(now, target))
    ?? (orders() ? of('bond', lackOrExcess(josa(BOND_NAME[orders().key], '이', '가'), orders().delta))
      : of('link', linkDifference(now, target)));
}

// 첫 번째로 다른 점을 알려 준다. 목표와 같으면 빈 문자열.
export const diagnose = (mol, goal) => difference(mol, goal)?.text ?? '';
