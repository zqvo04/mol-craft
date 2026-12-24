import { SUPABASE } from './config.js';
import { createMenuSelect } from './menu-select.js';
import { minimize } from './uff.js';
import { assignRS } from './learning.js';

// 분자는 PubChem CID로 구분한다. 행 id는 Supabase에만 있고 동봉 카탈로그에는 없다.
const FAVORITES_KEY = 'mol-craft:catalog-favorite-cids';
const COMPARE_KEY = 'mol-craft:catalog-compare-cids';
const OLD_FAVORITES_KEY = 'mol-craft:catalog-favorites'; // 행 id로 저장하던 시절의 목록
const SUPPORTED_ELEMENTS = new Set(['H', 'C', 'N', 'O', 'F', 'S', 'P', 'Cl', 'Si', 'B', 'Br', 'I']);

export const CATEGORY_LABEL = {
  inorganic: '무기', organic: '유기', solvent: '용매', biochemical: '생화학', drug: '약물', polymer: '고분자 전구체',
};

export function normaliseRecord(row) {
  if ('commonName' in row) return row;
  return {
    id: row.id, slug: row.slug, name: row.name, commonName: row.common_name, pubchemCid: row.pubchem_cid,
    casNumber: row.cas_number, molecularFormula: row.molecular_formula, molecularWeight: row.molecular_weight,
    canonicalSmiles: row.canonical_smiles, isomericSmiles: row.isomeric_smiles, category: row.category,
    xlogp: row.xlogp, hBondDonorCount: row.h_bond_donor_count, hBondAcceptorCount: row.h_bond_acceptor_count,
    rotatableBondCount: row.rotatable_bond_count, exactMass: row.exact_mass,
    topologicalPolarSurfaceArea: row.topological_polar_surface_area, complexity: row.complexity, charge: row.charge,
    boilingPoint: row.boiling_point, meltingPoint: row.melting_point, density: row.density, solubility: row.solubility,
    appearance: row.appearance, source: row.source, sourceUrl: row.source_url,
  };
}

// 화학식을 원소별 개수로 센다. 원소 순서(NaCl = ClNa)·대소문자·괄호가 달라도 같은 화학식이면 같은 값이 된다.
// 대소문자를 무시하므로 비교할 레코드에 든 원소로만 읽는다. 읽을 수 없으면 null.
function elementCounts(text, elements) {
  const token = new RegExp(`(${elements.join('|')})(\\d*)|(\\()|\\)(\\d*)`, 'iy');
  const stack = [new Map()];
  while (token.lastIndex < text.length) {
    const m = token.exec(text);
    if (!m) return null;
    if (m[3]) { stack.push(new Map()); continue; }
    const group = m[1] ? new Map([[m[1].toLowerCase(), 1]]) : stack.pop();
    if (!stack.length) return null;
    const total = stack.at(-1);
    for (const [el, n] of group) total.set(el, (total.get(el) ?? 0) + n * Number(m[2] || m[4] || 1));
  }
  return stack.length === 1 ? [...stack[0]].sort().join() : null;
}
function sameFormula(query, formula) {
  const elements = [...new Set(formula.match(/[A-Z][a-z]?/g))].sort((a, b) => b.length - a.length);
  if (!query || !elements.length) return false;
  const counts = elementCounts(query, elements);
  return counts !== null && counts === elementCounts(formula, elements);
}

export function searchCatalog(records, { query = '', category = 'all', sort = 'relevance' } = {}) {
  const needle = query.trim().normalize('NFKC').toLowerCase();
  const formulaHit = (record) => sameFormula(needle, record.molecularFormula ?? '');
  const match = (record) => !needle || [record.name, record.commonName, record.molecularFormula, record.casNumber, record.canonicalSmiles]
    .filter(Boolean).some((value) => String(value).toLowerCase().includes(needle)) || formulaHit(record);
  const result = records.filter((record) => (category === 'all' || record.category === category) && match(record));
  return result.sort((a, b) => {
    if (sort === 'mass-asc') return Number(a.molecularWeight ?? Infinity) - Number(b.molecularWeight ?? Infinity);
    if (sort === 'mass-desc') return Number(b.molecularWeight ?? -Infinity) - Number(a.molecularWeight ?? -Infinity);
    if (sort === 'name') return (a.commonName ?? a.name).localeCompare(b.commonName ?? b.name);
    if (!needle) return (a.commonName ?? a.name).localeCompare(b.commonName ?? b.name);
    const score = (record) => {
      const values = [record.name, record.commonName, record.casNumber, record.molecularFormula].filter(Boolean).map((value) => String(value).toLowerCase());
      if (values.includes(needle) || formulaHit(record)) return 0;
      if (values.some((value) => value.startsWith(needle))) return 1;
      return 2;
    };
    return score(a) - score(b) || (a.commonName ?? a.name).localeCompare(b.commonName ?? b.name);
  });
}

export function parseSdf(sdf) {
  const lines = String(sdf).replace(/\r/g, '').split('\n');
  if (lines.length < 5) return null;
  const counts = lines[3] ?? '';
  const atomCount = Number.parseInt(counts.slice(0, 3), 10);
  const bondCount = Number.parseInt(counts.slice(3, 6), 10);
  if (!Number.isInteger(atomCount) || !Number.isInteger(bondCount) || atomCount < 1) return null;
  const atoms = [];
  for (let index = 0; index < atomCount; index++) {
    const line = lines[4 + index] ?? '';
    const x = Number(line.slice(0, 10)); const y = Number(line.slice(10, 20)); const z = Number(line.slice(20, 30));
    const el = line.slice(31, 34).trim();
    if (![x, y, z].every(Number.isFinite) || !el) return null;
    const atom = { el, pos: [x, y, z] };
    // V2000 원자 블록의 전하 코드(1=+3 … 3=+1, 5=−1 … 7=−3). 'M  CHG' 줄이 있으면 아래에서 덮어쓴다.
    const code = Number.parseInt(line.slice(36, 39), 10);
    if (code >= 1 && code <= 7 && code !== 4) atom.charge = 4 - code;
    atoms.push(atom);
  }
  const bonds = [];
  for (let index = 0; index < bondCount; index++) {
    const line = lines[4 + atomCount + index] ?? '';
    const i = Number.parseInt(line.slice(0, 3), 10) - 1;
    const j = Number.parseInt(line.slice(3, 6), 10) - 1;
    const rawOrder = Number.parseInt(line.slice(6, 9), 10);
    if (!Number.isInteger(i) || !Number.isInteger(j) || i < 0 || j < 0 || i >= atomCount || j >= atomCount) return null;
    const bond = { i: Math.min(i, j), j: Math.max(i, j), order: rawOrder === 4 ? 1.5 : Math.max(1, Math.min(3, rawOrder || 1)) };
    // 쐐기(1)/해시(6) 표시는 2D 좌표에서 3D를 만들 때 입체배치를 지키는 데 쓴다. 좁은 쪽 = 첫 원자.
    const stereo = Number.parseInt(line.slice(9, 12), 10);
    if (stereo === 1 || stereo === 6) bond.wedge = { from: i, to: j, up: stereo === 1 };
    bonds.push(bond);
  }
  // 'M  CHG  n aaa vvv …' — 존재하면 원자 블록 전하 코드 전체를 대체한다(V2000 규약).
  const chargeLines = lines.slice(4 + atomCount + bondCount).filter((line) => line.startsWith('M  CHG'));
  if (chargeLines.length) atoms.forEach((atom) => { delete atom.charge; });
  for (const line of chargeLines) {
    const fields = line.slice(6).trim().split(/\s+/).map(Number);
    for (let k = 1; k + 1 < fields.length; k += 2) {
      const atom = atoms[fields[k] - 1];
      if (atom && Number.isInteger(fields[k + 1]) && fields[k + 1] !== 0) atom.charge = fields[k + 1];
    }
  }
  return { atoms, bonds };
}

const getStoredIds = (key) => {
  try { return new Set(JSON.parse(localStorage.getItem(key) ?? '[]')); } catch { return new Set(); }
};
const persistIds = (key, ids) => {
  try { localStorage.setItem(key, JSON.stringify([...ids])); } catch { /* 저장 불가여도 이번 방문에는 적용 */ }
};
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const label = (record) => record.commonName || record.name;
const mass = (record) => record.molecularWeight ? `${Number(record.molecularWeight).toLocaleString('en-US', { maximumFractionDigits: 3 })} g/mol` : '—';
export const STRUCTURE_IMAGE_STATES = Object.freeze(['loading', 'ready', 'retrying', 'fallback', 'unavailable']);
export const structureUrl = (record, format = 'PNG') => record.pubchemCid ? `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${record.pubchemCid}/${format}?image_size=large` : '';
export const structureFallbackText = (record) => record.molecularFormula || label(record) || '구조식 미제공';
const structureImageMarkup = (record, { detail = false } = {}) => {
  const url = structureUrl(record);
  const name = escapeHtml(label(record));
  const fallback = escapeHtml(structureFallbackText(record));
  const className = detail ? 'catalog-structure-image' : 'catalog-card-image';
  if (!url) return `<span class="structure-image ${className}" data-structure-image data-state="unavailable" role="img" aria-label="${name} 2D 구조식 미제공"><span class="structure-image-fallback">${fallback}</span><small>구조식 미제공</small></span>`;
  return `<span class="structure-image ${className}" data-structure-image data-state="loading" data-structure-url="${escapeHtml(url)}" data-fallback="${fallback}" data-attempts="0"><span class="structure-image-skeleton" aria-hidden="true"></span><img src="${escapeHtml(url)}" alt="${name} 구조식" loading="lazy"></span>`;
};
const sourceHeaders = () => ({ apikey: SUPABASE.key, Authorization: `Bearer ${SUPABASE.key}` });

async function loadCatalogData() {
  if (SUPABASE.url && SUPABASE.key) {
    try {
      const response = await fetch(`${SUPABASE.url}/rest/v1/molecule_catalog?select=*&order=name.asc`, { headers: sourceHeaders(), signal: AbortSignal.timeout(8000) });
      if (response.ok) {
        const rows = await response.json();
        if (rows.length >= 300) return { records: rows.map(normaliseRecord), source: 'Supabase' };
      }
    } catch { /* 배포 초기화·오프라인에서는 저장소 동봉 카탈로그로 폴백한다. */ }
  }
  const response = await fetch(new URL('./molecules.catalog.json', import.meta.url));
  if (!response.ok) throw new Error('catalogue unavailable');
  return { records: await response.json(), source: 'local catalogue' };
}

// PubChem에 3D 레코드가 없거나(염·일부 생체분자) 서버가 바빠 2D로 떨어지면 좌표가 평면이라
// sp³ 중심이 모두 '각도 편차'로 찍혔다. 2D를 Å 단위로 키우고, 쐐기/해시 끝 원자를 앞/뒤로 띄워
// 입체배치를 보존한 뒤 UFF로 최적화한다. 나머지 원자는 평면 안장점에 갇히지 않게 z를 조금 흔든다.
export function liftFlatStructure(molecule, { minimizeImpl = minimize } = {}) {
  const { atoms, bonds } = molecule;
  const heavyBonds = bonds.filter((b) => atoms[b.i].el !== 'H' && atoms[b.j].el !== 'H');
  const lengths = (heavyBonds.length ? heavyBonds : bonds).map((b) => Math.hypot(
    atoms[b.i].pos[0] - atoms[b.j].pos[0], atoms[b.i].pos[1] - atoms[b.j].pos[1],
  )).sort((a, b) => a - b);
  const factor = lengths.length && lengths[lengths.length >> 1] > 0 ? 1.5 / lengths[lengths.length >> 1] : 1;
  const flat = atoms.map((atom) => [atom.pos[0] * factor, atom.pos[1] * factor]);
  const wedgeCenters = new Set(bonds.filter((b) => b.wedge).map((b) => b.wedge.from));
  const embed = (offset) => {
    atoms.forEach((atom, index) => { atom.pos = [...flat[index], 0.05 * Math.sin(index * 12.9898)]; });
    for (const b of bonds) {
      if (b.wedge) atoms[b.wedge.to].pos[2] = atoms[b.wedge.from].pos[2] + (b.wedge.up ? offset : -offset);
    }
  };
  embed(0.8);
  const intended = new Map([...wedgeCenters].map((c) => [c, assignRS(molecule, c)?.configuration]).filter(([, v]) => v));
  // 평면에 가까운 시작점에서는 최적화가 중심을 반대편으로 밀어 R/S가 뒤집힐 수 있다 → 검사 후 더 크게 띄워 재시도.
  for (const offset of [0.8, 1.4, 2.0]) {
    if (offset !== 0.8) embed(offset);
    minimizeImpl(molecule, { maxSteps: 300 });
    if ([...intended].every(([c, config]) => assignRS(molecule, c)?.configuration === config)) break;
  }
  // 쐐기가 없는 입체중심은 PubChem 레코드에서 입체가 미지정이다 — 흔든 z가 정한 임의의 R/S를 보여주면 안 된다.
  atoms.forEach((atom, index) => {
    if (!wedgeCenters.has(index) && assignRS(molecule, index)) atom.stereoUnspecified = true;
  });
  return molecule;
}

async function getSdfMolecule(record, onStatus = () => {}) {
  if (!record.pubchemCid) return null;
  for (const type of ['3d', '2d']) {
    try {
      const response = await fetch(`https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${record.pubchemCid}/record/SDF/?record_type=${type}`);
      const molecule = response.ok ? parseSdf(await response.text()) : null;
      if (molecule && type === '2d') {
        if (!molecule.atoms.every((atom) => SUPPORTED_ELEMENTS.has(atom.el))) return molecule; // 아래에서 지원 원소 안내
        onStatus('2D 구조식에서 3D 생성 중…');
        // shortcut: 최적화는 메인 스레드에서 돈다(100원자 이상은 수 초). 느려지면 Web Worker로 옮긴다.
        await new Promise((resolve) => setTimeout(resolve, 30)); // 상태 문구가 먼저 그려지게 한 프레임 양보
        return Object.assign(liftFlatStructure(molecule), { generated3d: true });
      }
      if (molecule) return molecule;
    } catch { /* 다음 형식을 시도한다. */ }
  }
  return null;
}

export function initCatalog() {
  const openButton = document.getElementById('catalog-open');
  const dialog = document.getElementById('catalog-dialog');
  if (!openButton || !dialog) return;
  const closeButton = document.getElementById('catalog-close');
  const results = document.getElementById('catalog-results');
  const detail = document.getElementById('catalog-detail');
  const status = document.getElementById('catalog-status');
  const count = document.getElementById('catalog-count');
  const query = document.getElementById('catalog-query');
  const category = document.getElementById('catalog-category');
  const sort = document.getElementById('catalog-sort');
  const compareButton = document.getElementById('catalog-compare');
  const compareBadge = document.getElementById('catalog-compare-count');
  let records = [];
  let favourites = getStoredIds(FAVORITES_KEY);
  let compare = getStoredIds(COMPARE_KEY);
  let selected = null;
  let loaded = false;
  let page = 1;
  const pageSize = 24;
  createMenuSelect(category);
  createMenuSelect(sort);

  const setImageFallback = (host) => {
    host.dataset.state = 'fallback';
    host.innerHTML = `<span class="structure-image-fallback">${escapeHtml(host.dataset.fallback ?? '구조식')}</span><small>분자식으로 표시</small>`;
  };
  const bindStructureImageStates = (host) => {
    host.addEventListener('load', (event) => {
      const image = event.target;
      if (!(image instanceof HTMLImageElement)) return;
      const frame = image.closest('[data-structure-image]');
      if (frame) frame.dataset.state = 'ready';
    }, true);
    host.addEventListener('error', (event) => {
      const image = event.target;
      if (!(image instanceof HTMLImageElement)) return;
      const frame = image.closest('[data-structure-image]');
      if (!frame || frame.dataset.state === 'fallback') return;
      const attempts = Number(frame.dataset.attempts ?? '0');
      if (attempts < 1 && frame.dataset.structureUrl) {
        frame.dataset.attempts = String(attempts + 1);
        frame.dataset.state = 'retrying';
        const retryUrl = new URL(frame.dataset.structureUrl);
        retryUrl.searchParams.set('retry', String(Date.now()));
        image.src = retryUrl.toString();
        return;
      }
      setImageFallback(frame);
    }, true);
  };
  bindStructureImageStates(results);
  bindStructureImageStates(detail);

  const updateCompare = () => {
    compareBadge.textContent = String(compare.size);
    compareButton.disabled = compare.size < 2;
    compareButton.textContent = `비교 (${compare.size}/3)`;
  };
  const toggleFavourite = (id) => { favourites.has(id) ? favourites.delete(id) : favourites.add(id); persistIds(FAVORITES_KEY, favourites); render(); };
  const toggleCompare = (id) => {
    if (compare.has(id)) compare.delete(id);
    else if (compare.size >= 3) { window.alert('분자 비교는 최대 3개까지 선택할 수 있습니다.'); return; }
    else compare.add(id);
    persistIds(COMPARE_KEY, compare); updateCompare(); render();
  };
  const filtered = () => searchCatalog(records, { query: query.value, category: category.value, sort: sort.value });
  const renderCards = () => {
    const all = filtered();
    const totalPages = Math.max(1, Math.ceil(all.length / pageSize));
    page = Math.min(page, totalPages);
    const list = all.slice((page - 1) * pageSize, page * pageSize);
    count.textContent = `${all.length}개 · ${page}/${totalPages}쪽`;
    results.innerHTML = all.length ? `${list.map((record) => `<article class="catalog-card" data-id="${record.pubchemCid}">
      <button class="catalog-favourite ${favourites.has(record.pubchemCid) ? 'saved' : ''}" data-favourite="${record.pubchemCid}" aria-label="${escapeHtml(label(record))} 즐겨찾기">♥</button>
      <button class="catalog-card-main" data-detail="${record.pubchemCid}">${structureImageMarkup(record)}<span class="catalog-category ${record.category}">${CATEGORY_LABEL[record.category] ?? record.category}</span><strong>${escapeHtml(label(record))}</strong><code>${escapeHtml(record.molecularFormula ?? '—')}</code><small>${mass(record)}</small></button>
      <button class="catalog-compare ${compare.has(record.pubchemCid) ? 'selected' : ''}" data-compare="${record.pubchemCid}">${compare.has(record.pubchemCid) ? '비교 선택됨' : '+ 비교'}</button>
    </article>`).join('')}<nav class="catalog-pagination" aria-label="분자 검색 결과 페이지"><button data-page="${page - 1}" ${page === 1 ? 'disabled' : ''}>이전</button><span>${page} / ${totalPages}</span><button data-page="${page + 1}" ${page === totalPages ? 'disabled' : ''}>다음</button></nav>` : '<p class="catalog-empty">검색 조건에 맞는 분자가 없습니다.</p>';
  };
  const renderDetail = () => {
    const currentResults = filtered();
    const record = currentResults.find((item) => item.pubchemCid === selected) ?? currentResults[0];
    if (!record) { selected = null; detail.innerHTML = '<p class="catalog-empty">현재 검색 결과에서 분자를 선택하세요.</p>'; return; }
    selected = record.pubchemCid;
    detail.innerHTML = `<div class="catalog-detail-head"><span class="catalog-category ${record.category}">${CATEGORY_LABEL[record.category] ?? record.category}</span><button class="catalog-favourite ${favourites.has(record.pubchemCid) ? 'saved' : ''}" data-favourite="${record.pubchemCid}">♥ 저장</button></div><h2>${escapeHtml(label(record))}</h2><p class="catalog-iupac">${escapeHtml(record.name)}</p>${structureImageMarkup(record, { detail: true })}<div class="catalog-formula">${escapeHtml(record.molecularFormula ?? '—')}</div><dl class="catalog-properties"><div><dt>분자량</dt><dd>${mass(record)}</dd></div><div><dt>CAS</dt><dd>${escapeHtml(record.casNumber ?? '—')}</dd></div><div><dt>XlogP</dt><dd>${escapeHtml(record.xlogp ?? '—')}</dd></div><div><dt>극성 표면적</dt><dd>${record.topologicalPolarSurfaceArea ? `${escapeHtml(record.topologicalPolarSurfaceArea)} Å²` : '—'}</dd></div>${(record.boilingPoint ?? '') !== '' ? `<div><dt>끓는점</dt><dd>${escapeHtml(record.boilingPoint)}</dd></div>` : ''}${(record.meltingPoint ?? '') !== '' ? `<div><dt>녹는점</dt><dd>${escapeHtml(record.meltingPoint)}</dd></div>` : ''}${(record.density ?? '') !== '' ? `<div><dt>밀도</dt><dd>${escapeHtml(record.density)}</dd></div>` : ''}${(record.solubility ?? '') !== '' ? `<div><dt>용해도</dt><dd>${escapeHtml(record.solubility)}</dd></div>` : ''}</dl><p class="catalog-smiles-label">Connectivity SMILES</p><code class="catalog-smiles">${escapeHtml(record.canonicalSmiles ?? '—')}</code><div class="catalog-detail-actions"><button data-compare="${record.pubchemCid}" class="${compare.has(record.pubchemCid) ? 'selected' : ''}">${compare.has(record.pubchemCid) ? '비교에서 제거' : '비교에 추가'}</button><button data-load="${record.pubchemCid}">조립 도구로 불러오기</button></div><a href="${escapeHtml(record.sourceUrl)}" target="_blank" rel="noreferrer">PubChem 원본 레코드 ↗</a>`;
  };
  const render = () => { renderCards(); renderDetail(); updateCompare(); };
  // 옛 목록의 행 id는 Supabase 응답이 있어야 CID로 바꿀 수 있다. 동봉 카탈로그로 열린 날에는 그대로 둔다.
  const migrateFavourites = () => {
    const old = getStoredIds(OLD_FAVORITES_KEY);
    const moved = records.filter((record) => record.id !== undefined && old.has(record.id));
    if (!moved.length) return;
    moved.forEach((record) => favourites.add(record.pubchemCid));
    persistIds(FAVORITES_KEY, favourites);
    try { localStorage.removeItem(OLD_FAVORITES_KEY); } catch { /* 다음 방문에 다시 옮겨도 결과는 같다 */ }
  };
  const load = async () => {
    if (loaded) return;
    status.textContent = '카탈로그를 불러오는 중…';
    try { const data = await loadCatalogData(); records = data.records; status.textContent = `${data.source} · ${records.length}종`; loaded = true; migrateFavourites(); render(); }
    catch { status.textContent = '카탈로그를 불러오지 못했습니다.'; }
  };
  const showCompare = () => {
    const picked = records.filter((record) => compare.has(record.pubchemCid));
    detail.innerHTML = `<div class="catalog-detail-head"><span class="catalog-category">비교</span><button data-clear-compare>선택 해제</button></div><h2>분자 비교</h2><div class="catalog-comparison">${['분자식', '분자량', 'XlogP', '끓는점', '녹는점', '밀도', '용해도'].map((property) => `<div class="catalog-comparison-row"><strong>${property}</strong>${picked.map((record) => `<span><b>${escapeHtml(label(record))}</b>${escapeHtml(property === '분자식' ? record.molecularFormula : property === '분자량' ? mass(record) : property === 'XlogP' ? record.xlogp : property === '끓는점' ? record.boilingPoint : property === '녹는점' ? record.meltingPoint : property === '밀도' ? record.density : record.solubility) || '—'}</span>`).join('')}</div>`).join('')}</div>`;
  };
  openButton.addEventListener('click', async () => { dialog.showModal(); await load(); });
  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  [query, category, sort].forEach((input) => input.addEventListener(input === query ? 'input' : 'change', () => { page = 1; render(); }));
  results.addEventListener('click', (event) => {
    const pageButton = event.target.closest('[data-page]');
    if (pageButton) { page = Number(pageButton.dataset.page); render(); return; }
    const id = Number(event.target.closest('[data-id], [data-detail], [data-favourite], [data-compare]')?.dataset.id ?? event.target.closest('[data-detail]')?.dataset.detail ?? event.target.closest('[data-favourite]')?.dataset.favourite ?? event.target.closest('[data-compare]')?.dataset.compare);
    if (!id) return;
    if (event.target.closest('[data-favourite]')) toggleFavourite(id); else if (event.target.closest('[data-compare]')) toggleCompare(id); else { selected = id; renderDetail(); }
  });
  detail.addEventListener('click', async (event) => {
    const target = event.target.closest('[data-favourite], [data-compare], [data-load], [data-clear-compare]');
    if (!target) return;
    if (target.dataset.clearCompare !== undefined) { compare.clear(); persistIds(COMPARE_KEY, compare); render(); return; }
    const id = Number(target.dataset.favourite ?? target.dataset.compare ?? target.dataset.load);
    if (target.dataset.favourite !== undefined) toggleFavourite(id);
    else if (target.dataset.compare !== undefined) toggleCompare(id);
    else if (target.dataset.load !== undefined) {
      target.disabled = true; target.textContent = '구조 불러오는 중…';
      const molecule = await getSdfMolecule(records.find((record) => record.pubchemCid === id), (text) => { target.textContent = text; });
      if (!molecule) { window.alert('PubChem 구조 데이터를 불러오지 못했습니다.'); }
      else if (!molecule.atoms.every((atom) => SUPPORTED_ELEMENTS.has(atom.el))) { window.alert('이 분자는 현재 조립 도구가 지원하지 않는 원소를 포함합니다. 카탈로그 상세·비교는 계속 이용할 수 있습니다.'); }
      else { document.dispatchEvent(new CustomEvent('mol-craft-catalog-load', { detail: { molecule, name: label(records.find((record) => record.pubchemCid === id)) } })); dialog.close(); }
      target.disabled = false; target.textContent = '조립 도구로 불러오기';
    }
  });
  compareButton.addEventListener('click', showCompare);
  updateCompare();
}
