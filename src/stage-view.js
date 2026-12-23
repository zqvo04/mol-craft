import { SOURCES } from './stage-sources.js';
import { CURVES } from './stages/index.js';
import { cluesFor, readoutFor } from './stage-engine.js';
import { josa, NAME } from './stage-chem.js';
import { electronDomains, geometryName, IDEAL_ANGLES } from './snap.js';
import { axialEquatorialLabels, stereochemicalAssignments } from './learning.js';
import { measure, neighbors } from './model.js';

// 플레이어 패널에 들어갈 문구와 마크업. 진행 상태는 stage-ui.js가 갖는다.

const GRADE = { rule: '정답 규칙', model: '정성 모델', fact: '문헌값' };
const MISSION = { build: '조립', transform: '변환', collect: '수집', riddle: '추리', pick: '찾기', torsion: '회전', mirror: '겹치기' };
const RING = { benzene: '벤젠', cyclohexane: '사이클로헥세인' };
export const isRing = (tool) => Boolean(RING[tool]);
export const isMaterial = (tool) => isRing(tool) || Boolean(NAME[tool]);
export const materialName = (tool) => (isRing(tool) ? `${RING[tool]} 고리` : `${tool} 원자`);

// 도구 막대 아래 한 줄. 기본 화면의 안내 문구를 따르되, 좁은 화면에서도 한 줄에 들어가게 짧게 적는다.
export function hintText({ mode, tool }, step) {
  if (!step.tools && step.type !== 'pick') return '<b>탐색</b> — 드래그·휠로 분자를 관찰합니다. 이 단계에서는 도구를 쓰지 않습니다.';
  if (step.type === 'pick') return '<b>선택</b> — 3D 분자에서 원자를 누르세요. 다른 원자를 누르면 선택이 바뀝니다.';
  if (mode === 'view') return '<b>탐색</b> — 드래그·휠로 분자를 관찰합니다. 구조는 바뀌지 않습니다.';
  if (mode === 'select') return '<b>선택</b> — 원자나 결합을 누르고 위 선택 바에서 편집합니다. 두 번째 원자는 Shift+클릭.';
  if (isRing(tool)) return `<b>구조 단위</b> — 원자나 수소를 누르면 그 자리에 <b>${materialName(tool)}</b>가 붙습니다.`;
  if (tool === 'H') return '<b>조립</b> — 원자를 조준하면 붙을 자리가 보입니다. 빈 자리에 <b>H</b>가 붙습니다.';
  return `<b>조립</b> — 원자를 조준하면 붙을 자리가 보입니다. 수소를 누르면 <b>${tool}</b>로 바뀝니다.`;
}

export function consoleHtml(tools) {
  const group = (id, label, list, button) => (list.length ? `<div id="${id}" role="group" aria-label="${label}">${list.map(button).join('')}</div>` : '');
  const elements = tools.filter((t) => NAME[t]);
  const units = tools.filter(isRing);
  if (!elements.length && !units.length) return '';
  return `<span class="console-label">조립 재료</span><span id="stage-material" aria-live="polite"></span>
    ${group('stage-elements', '원소', elements, (t) => `<button type="button" data-tool="${t}" title="${NAME[t]}">${t}</button>`)}
    ${units.length ? '<span class="console-label">구조 단위</span>' : ''}${group('stage-units', '구조 단위', units, (t) => `<button type="button" data-tool="${t}">${RING[t]}</button>`)}`;
}

// 지금 만든 구조를 한 줄로 되비춰 준다. 답을 대신 말하지 않도록 ring* 항목은 axial/equatorial을 밝히지 않는다.
export const READOUT = {
  domains: (mol) => {
    const [bonds, domains] = [neighbors(mol, 0).length, electronDomains(mol, 0)];
    return `${josa(NAME[mol.atoms[0].el], '과', '와')} 이어진 원자 ${bonds}개 · 펼칠 방향 ${domains}개(이상각 ${Math.round(IDEAL_ANGLES[domains][0] * 10) / 10}°)`;
  },
  bond: (mol) => {
    const heavy = mol.bonds.filter((b) => mol.atoms[b.i].el !== 'H' && mol.atoms[b.j].el !== 'H');
    if (!heavy.length) return '아직 수소가 아닌 원자끼리의 결합이 없습니다';
    const { i, j, order } = heavy.reduce((a, b) => (b.order > a.order ? b : a));
    return `${mol.atoms[i].el}–${mol.atoms[j].el} 결합 차수 ${order} · 길이 ${measure(mol, [i, j]).toFixed(2)} Å · ${geometryName(mol, i)}`;
  },
  formula: (mol) => `현재 ${cluesFor({ clues: ['formula'] }, mol)[0]}`,
  rs: (mol) => `현재 배열: ${stereochemicalAssignments(mol).rs.map((a) => a.configuration).join(', ') || '입체중심이 아직 없습니다'}`,
  ez: (mol) => `현재 배치: ${stereochemicalAssignments(mol).ez.map((a) => a.configuration).join(', ') || 'E/Z가 아직 정해지지 않았습니다'}`,
  ringPick: (mol, [atom]) => (atom === undefined ? '고리에 붙은 수소를 하나 누르세요' : `고른 원자: ${atomName(mol, atom)} (${atomName(mol, neighbors(mol, atom)[0])}에 붙음)`),
  ringMethyl: (mol) => {
    const site = axialEquatorialLabels(mol).find((x) => mol.atoms[x.substituent].el === 'C');
    return site ? `CH₃가 ${atomName(mol, neighbors(mol, site.substituent).find((n) => site.ring.includes(n)))}에 붙어 있습니다` : '고리의 수소 하나를 CH₃로 바꾸세요';
  },
  spectrum: (mol) => cluesFor({}, mol).join(' · '),
};

export const atomName = (mol, i) => `${mol.atoms[i].el}${i}`;

const CURVE_NAME = { ethane: '에테인', butane: '뷰테인', ethylene: '에틸렌' };
const energyAt = (key, k) => CURVES[key][Math.abs(k)];
const curveY = (key, e) => 84 - (e / Math.max(...CURVES[key])) * 74;
function curveHtml({ curve, compare }) {
  // 비교 곡선도 같은 세로 눈금으로 그려야 언덕의 높이를 견줄 수 있다.
  const path = (key) => Array.from({ length: 25 }, (_, i) => `${i ? 'L' : 'M'}${i * 12.5} ${curveY(curve, energyAt(key, i - 12)).toFixed(1)}`).join('');
  return `<figure class="stage-curve"><svg viewBox="-8 0 316 94" role="img" aria-label="이면각에 따른 ${CURVE_NAME[curve]}의 상대 에너지 곡선">
    ${compare ? `<path class="compare" d="${path(compare)}"/>` : ''}<path d="${path(curve)}"/><circle id="stage-dot" r="6"/></svg>
    <div class="ticks"><span>−180°</span><span>0°</span><span>180°</span></div>
    <figcaption>상대 에너지(근사 모형) · ${compare ? `실선 ${CURVE_NAME[curve]}, 점선 ${CURVE_NAME[compare]}` : CURVE_NAME[curve]}</figcaption></figure>`;
}
export function moveDot(curve, deg) {
  const x = (deg + 180) / 15;
  const k = Math.min(23, Math.floor(x));
  document.getElementById('stage-dot').setAttribute('cx', x * 12.5);
  document.getElementById('stage-dot').setAttribute('cy', curveY(curve, energyAt(curve, k - 12) * (1 - (x - k)) + energyAt(curve, k - 11) * (x - k)));
}

export const heading = (text) => `<h3 tabindex="-1">${text}</h3>`;
export const badge = ({ grade, source = [] }) => `<span class="stage-grade">${GRADE[grade]}</span>${source.length ? ` <small class="stage-source">출처: ${source.map((key) => {
  const [label, url] = SOURCES[key];
  return `<a href="${url}" target="_blank" rel="noopener">${label}</a>`;
}).join(', ')}</small>` : ''}`;
const readCard = (s) => `<p>${s.body}</p><p>${badge(s)}</p>`;
export const readsHtml = (reads) => reads.map((r) => `<div class="learning-card"><b>${r.title}</b>${readCard(r)}</div>`).join('');
export const BODY = {
  read: (s) => `<p class="stage-kind">설명</p>${heading(s.title)}${readCard(s)}`,
  quiz: (s) => `<p class="stage-kind">확인 문제</p>${heading(s.q)}<div class="stage-options">${s.options.map((o, i) => `<button type="button" data-option="${i}">${o.t}</button>`).join('')}</div>`,
  do: (s, angle, level) => `<p class="stage-kind">미션 · ${MISSION[s.type]}</p>${heading(s.text)}
    ${s.clues ? `<ul class="stage-clues" aria-label="단서">${cluesFor(s).map((c) => `<li>${c}</li>`).join('')}</ul>` : ''}
    <div id="stage-work">
      ${s.torsion ? `${s.torsion.curve ? curveHtml(s.torsion) : ''}<label><span>이면각 <output id="stage-angle"></output></span><input id="stage-torsion" type="range" min="-180" max="180" step="5" value="${angle}"></label>` : ''}
      ${s.mirror ? `<label><span>거울상 돌리기 <output id="stage-overlap"></output></span><input id="stage-mirror" type="range" min="0" max="360" step="5" value="${angle}"></label>` : ''}
      ${s.labels ? '<button type="button" data-away>4순위를 뒤로 보내고 보기</button>' : ''}
      ${readoutFor(s, level) ? '<p id="stage-readout"></p>' : ''}
      ${s.type === 'collect' ? '<p id="stage-found"></p>' : ''}
      ${s.tools || s.type === 'pick' ? '<details><summary>목록에서 고르기</summary><div id="stage-atoms" class="stage-chips"></div></details>' : ''}
    </div>
    <p id="stage-hint-text" class="stage-hint" role="status" hidden></p>`,
};
