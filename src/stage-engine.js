import { addAtom, bondBetween, createMolecule, measure, neighbors, totalCharge } from './model.js';
import { add, cross, distance, dot, rotateAround, scale, sub, unit } from './geom.js';
import { formula, implicitH } from './snap.js';
import { loadPreset } from './presets.js';
import {
  amideSites, assignRS, axialEquatorialLabels, degreeOfUnsaturation, identifyFunctionalGroups, predictedIrBands, protonNmrSignals,
} from './learning.js';
import { NAME, diagnose, difference, fromSmiles, josa, parseSmiles, sameMolecule, setStereo, stereoMatches } from './stage-chem.js';

// 학습 스테이지의 순수 로직: 시작 분자·목표 판정·단서·채점·추천·진행 저장. DOM과 3Dmol을 모른다.

export function loadStart({ atom, smiles, preset, rs, ez }) {
  if (preset) return loadPreset(preset);
  if (atom) {
    const mol = createMolecule();
    addAtom(mol, atom, [0, 0, 0]);
    return mol;
  }
  const mol = fromSmiles(smiles);
  return rs || ez ? setStereo(mol, { rs, ez }) : mol;
}

// ---- 목표 판정 ---------------------------------------------------------------

const matches = (mol, target) => sameMolecule(mol, target.smiles) && stereoMatches(mol, target);
const angleGap = (a, b) => Math.abs((((a - b) % 360) + 540) % 360 - 180);

// 원자 목록을 '탄소 2개, 수소 1개'처럼 센다.
function countNames(mol, atoms) {
  const els = atoms.map((i) => mol.atoms[i].el);
  return Object.keys(NAME).filter((el) => el !== 'H').concat('H').filter((el) => els.includes(el))
    .map((el) => `${NAME[el]} ${els.filter((x) => x === el).length}개`).join(', ');
}

// 수소를 고르면 그 수소가 붙은 원자를 고른 것으로 본다.
const heavyOf = (mol, i) => (mol.atoms[i].el === 'H' ? neighbors(mol, i)[0] : i);

function pickProblem({ atoms }, { mol, selection }) {
  if (selection.length !== 1) return usage('원자를 하나만 고른 뒤 결과를 확인하세요.');
  const heavy = heavyOf(mol, selection[0]);
  if (atoms.includes(heavy)) return '';
  return `고른 곳은 ${countNames(mol, neighbors(mol, heavy))}와 이어진 ${NAME[mol.atoms[heavy].el]}입니다. 미션이 말하는 조건에 맞는지 다시 살펴보세요.`;
}

// 슬라이더 범위(−180°~180°) 안에서 목표와 같은 배치인 각도. gauche처럼 ±가 모두 정답이면
// mirror: true, 에테인처럼 돌릴 때마다 되풀이되면 period(도)를 준다. 180°와 −180°는 같은 배치다.
function equivalentAngles({ target, mirror, period = 360 }) {
  const angles = new Set();
  for (const start of mirror ? [target, -target] : [target]) {
    for (let t = start - 360; t <= 360; t += period) if (Math.abs(t) <= 180) angles.add(t);
  }
  return [...angles];
}

const degrees = (value) => `${Math.round(value)}°`.replace('-', '−');

function dihedralProblem(goal, { mol }) {
  const { atoms, tol } = goal;
  const now = measure(mol, atoms);
  const targets = equivalentAngles(goal);
  if (targets.some((t) => angleGap(now, t) <= tol)) return '';
  // 슬라이더가 −180°에서 180°까지라서 한 바퀴 넘겨 재지 않고 숫자 차이로 방향을 알려 준다.
  const nearest = targets.reduce((a, b) => (Math.abs(b - now) < Math.abs(a - now) ? b : a));
  return `지금 이면각은 ${degrees(now)}입니다. 각도를 ${degrees(Math.abs(nearest - now))}쯤 ${nearest > now ? '늘려' : '줄여'} ${degrees(nearest)} 근처로 맞춰 보세요.`;
}

function overlapProblem({ min }, { mol, companion }) {
  if (!companion) return usage('거울상을 돌려 원래 분자에 겹쳐 본 뒤 결과를 확인하세요.');
  const count = overlapCount(mol, companion);
  return count >= min ? '' : `지금은 원자 ${mol.atoms.length}개 가운데 ${count}개만 겹칩니다. ${min}개가 겹치는 각도를 찾아보세요.`;
}

function sweepProblem({ angles }, { visited }) {
  const left = angles.filter((t) => !visited.some((v) => angleGap(v, t) <= 15));
  return left.length ? `아직 확인하지 않은 각도가 있습니다. ${left.map((t) => `${t}°`).join(', ')} 근처까지 돌려 보세요.` : '';
}

const SITE = {
  axial: 'axial 자리입니다. axial은 고리 평면에 거의 수직으로 섭니다',
  equatorial: 'equatorial 자리입니다. equatorial은 고리 바깥쪽으로 비스듬히 뻗습니다',
};

const usage = (text) => ({ usage: text });

const RING_OPENED = '6원 탄소 고리가 끊어졌습니다. ‘되돌리기’나 ‘처음부터’로 고리를 되살려 보세요.';

function pickRingProblem({ kind }, { mol, selection, level }) {
  if (selection.length !== 1) return usage('고리에 붙은 수소를 하나만 고른 뒤 결과를 확인하세요.');
  const labels = axialEquatorialLabels(mol);
  if (!labels.length) return usage(RING_OPENED);
  const site = labels.find((l) => l.substituent === selection[0]);
  if (!site) return usage('고른 원자는 고리를 이루는 탄소입니다. 그 탄소에 붙은 수소를 고르세요.');
  if (site.kind === kind) return '';
  // 2지선다라서 3단계부터는 찾는 자리를 말하면 답이 된다.
  return `고른 자리는 ${SITE[site.kind]}.${level >= 3 ? '' : ` 찾는 것은 ${kind} 자리입니다.`}`;
}

// smiles가 있으면 치환기 원자 수 대신 분자 전체의 구조를 비교한다.
function ringSubstituentProblem({ element, kind, smiles }, { mol }) {
  const labels = axialEquatorialLabels(mol);
  if (!labels.length) return usage(RING_OPENED);
  const sites = labels.filter((l) => mol.atoms[l.substituent].el !== 'H');
  if (!sites.length) return usage(`고리에 아직 ${josa(NAME[element], '이', '가')} 붙지 않았습니다. 고리의 수소 하나를 바꿔 보세요.`);
  if (smiles) {
    if (!sameMolecule(mol, smiles)) return diagnose(mol, { smiles });
  } else if (mol.atoms.filter((a) => a.el !== 'H').length > sites[0].ring.length + 1) {
    return `붙인 원자가 너무 많습니다. ${NAME[element]} 하나만 남기세요.`;
  }
  const { el } = mol.atoms[sites[0].substituent];
  if (el !== element) return `지금 고리에 붙은 것은 ${NAME[el]}입니다. ${josa(NAME[element], '을', '를')} 붙이세요.`;
  return sites[0].kind === kind ? '' : `지금 붙인 곳은 ${SITE[sites[0].kind]}. 되돌린 뒤 ${kind} 자리의 수소를 바꿔 보세요.`;
}

// 통과하면 빈 문자열, 아니면 무엇이 다른지 적은 문장. 무엇을 해야 하는지 알려 주는 사용법 문장은
// usage로 감싸 어느 난이도에서나 그대로 보여 준다.
const PROBLEM = {
  build: (goal, { mol }) => diagnose(mol, goal),
  pick: pickProblem,
  dihedral: dihedralProblem,
  overlap: overlapProblem,
  sweep: sweepProblem,
  pickRing: pickRingProblem,
  ringSubstituent: ringSubstituentProblem,
};

// wrong의 항목은 잘못 만든 분자(smiles)이거나, 찾기 미션에서 잘못 고른 원자(atoms)다.
const knownMistake = (step, { mol, selection }) => step.wrong?.find((w) => (w.atoms
  ? selection.length === 1 && w.atoms.includes(heavyOf(mol, selection[0])) : matches(mol, w)))?.say;

// 난이도 단계와 이미 낸 서로 다른 오답 수로 틀렸을 때 얼마나 알려 줄지 정한다.
// full: 지금처럼, say: 종류와 준비된 설명, kind: 종류만, none: 맞지 않는다고만.
function reveal({ level, tries = 0 }) {
  if (level === 4) return 'none';
  if (level === 2) return tries ? 'full' : 'kind';
  if (level === 3) return tries ? 'say' : 'kind';
  return 'full';
}

const KIND_TEXT = {
  element: '원소의 종류나 개수가 다릅니다.',
  charge: '전하가 다릅니다.',
  hydrogen: '수소의 수가 다릅니다.',
  bond: '결합의 종류가 다릅니다.',
  link: '원자가 이어진 순서가 다릅니다.',
  stereo: '연결은 맞지만 입체 배열이 다릅니다.',
};

function wrongMessage(step, ctx, problem) {
  const mode = reveal(ctx);
  const build = step.goal.check === 'build';
  if (mode === 'none') {
    return build ? '아직 목표와 다릅니다. 문제의 조건을 처음부터 하나씩 맞춰 보세요.' : '아직 조건에 맞지 않습니다.';
  }
  const vague = build ? KIND_TEXT[difference(ctx.mol, step.goal).kind] : '아직 조건에 맞지 않습니다.';
  if (mode === 'kind') return vague;
  return knownMistake(step, ctx) ?? (build && mode === 'say' ? vague : problem);
}

function collect(step, ctx) {
  const { mol, found } = ctx;
  const { items } = step.goal;
  const hit = items.find((item) => matches(mol, item));
  // 3단계부터는 몇 개가 남았는지 알려 주지 않는다.
  const hideLeft = ctx.level >= 3;
  if (hit && found.includes(hit.name)) {
    const left = hideLeft ? '' : ` 남은 ${items.length - found.length}개를 찾아보세요.`;
    return { ok: false, repeat: true, message: `이미 찾은 분자입니다(${hit.name}).${left}` };
  }
  if (hit) {
    const count = found.length + 1;
    const ok = count === items.length;
    const more = hideLeft ? `새로 찾았습니다: ${hit.name}. 아직 더 있습니다.`
      : `새로 찾았습니다: ${hit.name} (${count}/${items.length}). 남은 ${items.length - count}개도 찾아보세요.`;
    return { ok, found: hit.name, message: ok ? step.feedback : more };
  }
  const mode = reveal(ctx);
  if (mode === 'none') return { ok: false, message: '찾는 분자가 아닙니다. 문제의 조건을 다시 보세요.' };
  const known = mode !== 'kind' && knownMistake(step, ctx);
  if (known) return { ok: false, message: known };
  const [now, goals] = [formulaText(mol), [...new Set(items.map((item) => targetFormula(item.smiles)))]];
  if (mode !== 'full') return { ok: false, message: goals.includes(now) ? '찾는 분자가 아닙니다.' : '분자식이 조건과 다릅니다.' };
  if (!goals.includes(now)) return { ok: false, message: `지금 분자식은 ${now}입니다. 찾는 분자의 분자식은 ${goals.join(' 또는 ')}입니다.` };
  const left = items.find((item) => !found.includes(item.name));
  return { ok: false, message: `분자식은 맞지만 이번에 찾는 분자가 아닙니다. ${diagnose(mol, left)}` };
}

// ok는 단계를 마쳤는지다. collect는 새로 찾으면 found, 이미 찾은 것이면 repeat를 함께 돌려주므로
// 실수는 !ok && !found && !repeat일 때만 센다.
export function evaluate(step, ctx) {
  if (step.goal.check === 'collect') return collect(step, ctx);
  const problem = PROBLEM[step.goal.check](step.goal, ctx);
  if (!problem) return { ok: true, message: step.feedback };
  return { ok: false, message: problem.usage ? knownMistake(step, ctx) ?? problem.usage : wrongMessage(step, ctx, problem) };
}

export const hintsOf = (step) => [step.hint ?? []].flat();

// 3단계는 분자식만, 4단계는 현재 구조 읽기값을 숨긴다.
export function readoutFor(step, level) {
  if (level === 4) return undefined;
  if (level === 3) return step.tools ? 'formula' : undefined;
  return step.readout;
}

// 미션에서 다시 볼 설명: 앞 미션이 끝난 뒤 읽은 카드 전부. 미션이 잇따르면 앞 미션의 설명을 그대로 쓴다.
export function readsFor(steps, index) {
  const last = steps.slice(0, index).findLastIndex((s) => s.kind === 'read');
  const from = steps.slice(0, last).findLastIndex((s) => s.kind !== 'read') + 1;
  return steps.slice(from, last + 1);
}

// ---- 단서와 결과 ---------------------------------------------------------------

const CHARGE_SIGN = { 1: '⁺', '-1': '⁻' };

function formulaText(mol) {
  // Hill 표기는 암모니아를 H3N으로 적으므로 교과서처럼 NH₃로 바꾼다.
  const text = formula(mol).replace(/^(H\d*)N$/, 'N$1').replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[d]);
  return text + (CHARGE_SIGN[totalCharge(mol)] ?? '');
}

function targetFormula(smiles) {
  const graph = parseSmiles(smiles);
  const hydrogens = graph.atoms.reduce((sum, _, i) => sum + implicitH(graph, i), 0);
  return formulaText({ atoms: [...graph.atoms, ...Array(hydrogens).fill({ el: 'H' })] });
}

const SPLITTING = { s: '단일선', d: '이중선', t: '삼중선', q: '사중선', quint: '오중선', sext: '육중선', sept: '칠중선', '넓은 s(교환)': '넓은 단일선(교환)' };

const CLUES = {
  formula: (mol) => [`분자식 ${formulaText(mol)}`],
  // 띠의 이름은 작용기를 그대로 말해 주므로 위치와 모양만 보인다.
  ir: (mol) => {
    const bands = predictedIrBands(mol);
    return bands.length ? bands.map((b) => `IR ${b.range} · ${b.character}`) : ['IR에 O–H, N–H, C=O, C≡N 띠가 없음'];
  },
  nmr: (mol) => {
    const { signals } = protonNmrSignals(mol);
    return [`¹H NMR 신호 ${signals.length}개: ${signals.map((s) => `${s.integral}H ${SPLITTING[s.multiplicity] ?? s.multiplicity}`).join(', ')}`];
  },
};

// extraClues는 계산할 수 없는 단서(화학적 이동, 카복실산의 O–H 띠)를 콘텐츠가 직접 적은 것이다.
export function cluesFor(step, mol = fromSmiles(step.goal.smiles)) {
  return (step.clues ?? Object.keys(CLUES)).flatMap((key) => CLUES[key](mol)).concat(step.extraClues ?? []);
}

// identifyFunctionalGroups는 나이트릴·아마이드·암모늄의 질소도 '아민성'이라 부른다.
// 피드백이 틀린 이름을 가르치지 않도록 단일결합뿐인 중성 질소가 있을 때만 남긴다.
function groupNames(mol) {
  const amides = new Set(amideSites(mol).map((site) => site.nitrogen));
  const amine = mol.atoms.some((a, i) => a.el === 'N' && !a.charge && !amides.has(i)
    && mol.bonds.every((b) => (b.i !== i && b.j !== i) || b.order === 1));
  return identifyFunctionalGroups(mol).filter((g) => g.key !== 'amine' || amine).map((g) => g.label);
}

// 가장 눈여겨볼 원자(다중결합이 있는 곳, 다음으로 가지가 많은 곳)의 결합각.
function centralAngle(mol) {
  const heavyFirst = (i) => neighbors(mol, i).sort((a, b) => (mol.atoms[a].el === 'H') - (mol.atoms[b].el === 'H'));
  const rank = (i) => {
    const around = heavyFirst(i);
    return Math.max(...around.map((n) => bondBetween(mol, i, n).order)) * 10 + around.filter((n) => mol.atoms[n].el !== 'H').length;
  };
  const centers = mol.atoms.map((_, i) => i).filter((i) => neighbors(mol, i).length >= 2);
  if (!centers.length) return null;
  const center = centers.reduce((a, b) => (rank(b) > rank(a) ? b : a));
  const [a, b] = heavyFirst(center);
  return `모형에서 잰 ${mol.atoms[a].el}–${mol.atoms[center].el}–${mol.atoms[b].el} 결합각 ${Math.round(measure(mol, [a, center, b]))}°`;
}

export function resultFacts(mol) {
  const unsaturation = degreeOfUnsaturation(mol);
  const groups = groupNames(mol);
  return [
    `분자식 ${formulaText(mol)}`,
    unsaturation.valid && unsaturation.counts.C && `불포화도 ${unsaturation.value}(고리와 π 결합의 수)`,
    groups.length && `작용기 ${groups.join(', ')}`,
    centralAngle(mol),
  ].filter(Boolean);
}

// ---- 거울상과 입체 표시 ----------------------------------------------------------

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

// ---- 별·진행·추천 ---------------------------------------------------------------

export const starsFor = (mistakes) => (mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1);

export const PROGRESS_KEY = 'molcraft:progress';
export const emptyProgress = () => ({ v: 1, stages: {} });

export function parseProgress(raw) {
  try {
    const data = JSON.parse(raw);
    if (data?.v !== 1) return emptyProgress();
    return { v: 1, stages: Object.fromEntries(Object.entries(data.stages ?? {}).filter(([, stars]) => [1, 2, 3].includes(stars))) };
  } catch { return emptyProgress(); }
}

// 다시 풀어도 최고 기록만 남긴다.
export const recordStage = (progress, id, stars) => ({
  ...progress,
  stages: { ...progress.stages, [id]: Math.max(stars, progress.stages[id] ?? 0) },
});

// 추천: 가장 최근에 처음 깬 스테이지 뒤의 안 깬 스테이지, 없으면 맨 앞의 안 깬 스테이지.
// 기록의 키 순서가 처음 깬 순서다(다시 깨도 자리가 바뀌지 않는다).
export function nextStage(stages, progress) {
  const last = Object.keys(progress.stages).at(-1);
  const open = (s) => !progress.stages[s.id];
  return stages.slice(stages.findIndex((s) => s.id === last) + 1).find(open) ?? stages.find(open) ?? null;
}
