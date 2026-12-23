import { STAGES, WORLDS } from './stages/index.js';
import {
  cipLabels, evaluate, hintsOf, loadStart, mirrorOverlay, orientAway, overlapCount,
  parseProgress, PROGRESS_KEY, readoutFor, readsFor, recordStage, resultFacts, starsFor,
} from './stage-engine.js';
import { applyOp } from './stage-chem.js';
import { isConquered, levelDots, renderMap, starText } from './stage-map.js';
import { atomName, badge, BODY, consoleHtml, heading, hintText, isMaterial, isRing, materialName, moveDot, READOUT, readsHtml } from './stage-view.js';
import { atomCharge, bondBetween, measure, neighbors, setDihedral } from './model.js';
import { minimize } from './uff.js';

const $ = (id) => document.getElementById(id);

export function initStages(host) {
  const [map, toolbar, card, nextButton] = ['stage-map', 'stage-toolbar', 'stage-result', 'stage-next'].map($);
  const screen = ['stage-header', 'stage-toolbar', 'stage-toolhint', 'stage-player'].map($);
  // mode는 도구 막대의 상태(view·place·select), tool은 조립 재료다.
  // { stage, index, mistakes, solved, failed, tried, tries, hints, mode, tool, picked, undo, origin, scene, found, visited, companion, angle, best }
  let run = null;

  let unsaved = null; // 저장이 막힌 브라우저에서도 창을 닫기 전까지는 진행이 이어지게 한다.
  const progress = () => {
    if (unsaved) return unsaved;
    try { return parseProgress(localStorage.getItem(PROGRESS_KEY)); } catch { return parseProgress(null); }
  };
  const save = (p) => {
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(p)); unsaved = null; } catch { unsaved = p; }
  };
  const step = () => run.stage.steps[run.index];
  const playing = () => run && step()?.kind === 'do' && !run.solved;
  const touchable = () => playing() && Boolean(step().tools || step().type === 'pick');

  function openMap(worldId) {
    renderMap(progress(), worldId);
    if (!map.open) map.showModal();
    (map.querySelector('[open] .stage-node.next') ?? map.querySelector('[open] summary')).focus();
  }

  function start(id) {
    map.close();
    if (!run) {
      for (const el of screen) el.hidden = false;
      host.begin({ onRender: sync, onClick, undo, arm: (el) => { if (touchable() && step().tools?.includes(el)) arm('place', el); }, erase });
    }
    run = { stage: STAGES.find((s) => s.id === id), index: -1, mistakes: 0 };
    const { level } = run.stage;
    $('stage-level').hidden = !level;
    if (level) {
      $('stage-level').textContent = levelDots(level);
      $('stage-level').setAttribute('aria-label', `난이도 ${level}/4`);
    }
    advance();
  }

  function leave() {
    const { world } = run.stage;
    run = null;
    for (const el of screen) el.hidden = true;
    host.end();
    openMap(world.id);
  }

  function advance() {
    run.index += 1;
    const tool = step()?.tools?.find(isMaterial);
    const mode = tool ? 'place' : step()?.tools || step()?.type === 'pick' ? 'select' : 'view';
    Object.assign(run, { solved: false, failed: false, tried: null, tries: 0, hints: 0, picked: [], undo: [], found: [], visited: [], companion: null, best: 0, mode, tool });
    clearCard();
    showTab('mission');
    if (!step()) { finish(); return; }
    const { steps } = run.stage;
    // 설명을 읽는 동안에도 곧 만질 분자를 보여 준다.
    if (step().kind !== 'quiz') setScene(steps.slice(run.index).find((s) => s.kind === 'do'));
    draw();
    if (step().mirror) spin(run.angle);
    paint();
  }

  function setScene(scene) {
    if (!scene || run.scene === scene) return;
    run.scene = scene;
    run.origin = scene.start ? loadStart(scene.start) : structuredClone(host.mol());
    if (scene.start) host.load(structuredClone(run.origin));
  }

  function draw() {
    const { stage, index } = run;
    const s = step();
    run.angle = s.torsion ? Math.round(measure(host.mol(), s.torsion.atoms)) : 60;
    $('stage-progress').value = index / stage.steps.length;
    $('stage-title').textContent = `${stage.id} ${stage.title}`;
    $('stage-body').innerHTML = BODY[s.kind](s, run.angle, stage.level);
    $('stage-reads').innerHTML = s.kind === 'do' ? readsHtml(readsFor(stage.steps, index)) : '';
    $('stage-console').innerHTML = consoleHtml(s.tools ?? []);
    $('stage-hint').hidden = !s.hint;
    $('stage-reset').hidden = !s.tools;
    nextButton.hidden = false;
    guide();
    $('stage-body').querySelector('h3').focus();
  }

  function paint() {
    host.decorate({ labels: step()?.labels, marks: run.picked, companion: run.companion });
    host.refresh();
  }

  // 앱의 render()가 끝날 때마다 불려 패널을 현재 분자에 맞춘다.
  function sync() {
    if (!run) return;
    hovered = ''; // 다시 그리면 강조가 지워진다.
    const s = step();
    syncToolbar();
    document.querySelector('[data-stage-tab="reads"]').disabled = s?.kind !== 'do';
    nextButton.disabled = s?.kind === 'quiz' && !run.solved;
    nextButton.textContent = s?.kind === 'read' && run.stage.steps[run.index + 1]?.kind === 'do' ? '조립하러 가기'
      : playing() ? (run.failed ? '고쳐 보기' : '결과 확인') : '계속';
    if (s?.kind !== 'do') return;
    const mol = host.mol();
    $('stage-work').inert = run.solved;
    const hints = hintsOf(s).length;
    $('stage-hint').disabled = run.solved || run.hints >= hints;
    $('stage-hint').textContent = hints > 1 ? `힌트 ${Math.min(run.hints + 1, hints)}/${hints}` : '힌트';
    $('stage-reset').disabled = run.solved;
    const readout = readoutFor(s, run.stage.level);
    if (readout) $('stage-readout').textContent = READOUT[readout](mol, run.picked);
    if (s.type === 'collect') $('stage-found').textContent = `찾은 분자 ${run.found.length}${run.stage.level >= 3 ? '' : ` / ${s.goal.items.length}`}${run.found.length ? ` — ${run.found.join(', ')}` : ''}`;
    if (s.torsion) {
      $('stage-angle').textContent = `${run.angle}°`.replace('-', '−');
      if (s.torsion.curve) moveDot(s.torsion.curve, run.angle);
    }
    if ($('stage-atoms')) listAtoms(mol);
  }

  function syncToolbar() {
    const { mode, tool, picked } = run;
    const { tools = [], type } = step() ?? {};
    toolbar.inert = !touchable();
    $('stage-undo').disabled = !run.undo.length;
    const press = (b, on) => { b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); };
    const usable = { view: type !== 'pick', place: tools.some(isMaterial), select: type === 'pick' || !tools.every(isMaterial) };
    for (const b of toolbar.querySelectorAll('[data-mode]')) {
      press(b, b.dataset.mode === mode);
      b.disabled = !usable[b.dataset.mode];
    }
    for (const b of toolbar.querySelectorAll('[data-tool]')) press(b, mode === 'place' && b.dataset.tool === tool);
    if (tool) $('stage-material').textContent = materialName(tool);

    $('stage-selection').hidden = !picked.length;
    if (!picked.length) return;
    const mol = host.mol();
    const [i, j] = picked;
    const pair = j !== undefined;
    const bond = pair && bondBetween(mol, i, j);
    const charge = atomCharge(mol.atoms[i]);
    $('stage-picked').textContent = pair ? `${atomName(mol, i)} · ${atomName(mol, j)}` : `${atomName(mol, i)}${charge ? ` · ${charge > 0 ? '+' : '−'}${Math.abs(charge)}` : ''} 선택`;
    const fits = { '-': !pair, '+': !pair, erase: !pair, bond: pair, flip: bond?.order === 2 };
    for (const b of $('stage-selection').querySelectorAll('[data-op]')) b.hidden = !tools.includes(b.dataset.op) || !fits[b.dataset.op];
    toolbar.querySelector('[data-op="bond"]').textContent = bond ? '차수 바꾸기' : '결합 만들기';
  }

  function listAtoms(mol) {
    const focused = document.activeElement?.dataset.atom;
    $('stage-atoms').innerHTML = mol.atoms.map((_, i) => {
      const around = `${atomName(mol, i)}, 이웃 ${neighbors(mol, i).map((n) => atomName(mol, n)).join(' ') || '없음'}`;
      return `<button type="button" data-atom="${i}"${run.mode === 'view' ? ' disabled' : ''} title="${around}" aria-label="${around}" aria-pressed="${run.picked.includes(i)}">${atomName(mol, i)}</button>`;
    }).join('');
    // 목록을 새로 그려도 키보드 위치를 잃지 않게 한다.
    if (focused) $('stage-atoms').children[Math.min(focused, mol.atoms.length - 1)].focus();
  }

  function note(html, refused = false) {
    $('stage-note').innerHTML = html;
    $('stage-note').classList.toggle('refused', refused);
  }
  const guide = () => note(hintText(run, step() ?? {}));

  // 도구를 바꾸면 남은 선택과 미리보기를 버린다. 다음 조작에 섞이지 않게 한다.
  function arm(mode, tool = run.tool) {
    Object.assign(run, { mode, tool, picked: [] });
    guide();
    paint();
  }

  function showTab(name) {
    for (const b of document.querySelectorAll('[data-stage-tab]')) {
      const on = b.dataset.stageTab === name;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
      $(`stage-${b.dataset.stageTab}`).hidden = !on;
    }
    document.querySelector('.stage-scroll').scrollTop = 0;
  }

  // ---- 조립 ------------------------------------------------------------------

  // atoms는 누른 원자 하나, 또는 결합을 바로 눌렀을 때의 두 원자다. add면 앞서 고른 원자를 남긴다.
  function tap(atoms, add) {
    if (!touchable() || !atoms.length || run.mode === 'view') return;
    if (run.mode === 'place') { operate(run.tool, atoms); return; }
    if (step().type === 'pick') { run.picked = atoms; revise(); paint(); return; }
    const [first] = run.picked;
    if (!add || atoms.length === 2) run.picked = atoms;
    else if (run.picked.includes(atoms[0])) run.picked = run.picked.filter((i) => i !== atoms[0]);
    else run.picked = first === undefined ? atoms : [first, atoms[0]];
    guide();
    paint();
  }

  function operate(tool, atoms) {
    const mol = host.mol();
    const before = structuredClone(mol);
    const { ok, reason } = applyOp(mol, tool, ...atoms);
    if (ok) {
      run.undo.push(before);
      if (step().relax) minimize(mol);
      // 이어서 차수나 전하를 더 바꿀 수 있게 선택을 남긴다. 수소가 떨어지면 번호가 밀리므로 무거운 원자의 순서로 다시 찾는다.
      const heavy = (m) => m.atoms.flatMap((a, i) => (a.el === 'H' ? [] : [i]));
      run.picked = tool === 'erase' ? [] : run.picked.map((i) => heavy(mol)[heavy(before).indexOf(i)]);
      revise();
      guide();
    } else note(reason, true);
    host.sound(ok);
    paint();
    if (ok) host.fit();
  }

  function erase() {
    if (touchable() && step().tools?.includes('erase') && run.picked.length === 1) operate('erase', run.picked);
  }

  // 앱의 되돌리기는 결합각 완성 알림과 재실행 버튼을 함께 띄우므로, 스테이지는 따로 복사본을 쌓는다.
  function undo() {
    if (!touchable() || !run.undo.length) return;
    restore(run.undo.pop(), true);
  }

  function reset() {
    // 바뀐 것이 없으면 되돌릴 것도 없다.
    if (JSON.stringify(host.mol()) !== JSON.stringify(run.origin)) run.undo.push(structuredClone(host.mol()));
    run.failed = false;
    clearCard();
    restore(structuredClone(run.origin));
  }

  function restore(mol, keepView = false) {
    run.picked = [];
    revise();
    host.load(mol, keepView);
    guide();
    paint();
  }

  function spin(angle) {
    run.angle = angle;
    run.visited.push(angle);
    const mol = host.mol();
    run.companion = mirrorOverlay(mol, step().mirror.center, step().mirror.axis, angle);
    const count = overlapCount(mol, run.companion);
    run.best = Math.max(run.best, count);
    $('stage-overlap').textContent = `${angle}° · 겹친 원자 ${count}/${mol.atoms.length} · 최고 ${run.best}`;
  }

  // ---- 결과 ------------------------------------------------------------------

  function check() {
    const s = step();
    const tried = JSON.stringify([host.mol(), run.angle, s.type === 'pick' && run.picked]);
    // 바꾸지 않고 다시 낸 것은 직전 제출과 같은 만큼만 알려 준다.
    const tries = Math.max(0, run.tries - (tried === run.tried ? 1 : 0));
    const result = evaluate(s, { mol: host.mol(), selection: run.picked, visited: run.visited, companion: run.companion, found: run.found, level: run.stage.level, tries });
    if (result.found) {
      run.found.push(result.found);
      run.tries = 0;
    }
    run.solved = result.ok;
    run.failed = !result.ok && !result.found;
    if (run.failed && !result.repeat) {
      // 바꾸지 않고 다시 낸 것은 새 실수가 아니다.
      if (tried !== run.tried) {
        run.mistakes += 1;
        run.tries += 1;
      }
      run.tried = tried;
    }
    if (s.type !== 'pick') run.picked = [];
    if (result.ok) showCard('ok', '해냈어요!', result.message, s, resultFacts(host.mol()));
    else if (result.found) showCard('ok', '하나 찾았어요!', result.message);
    else if (result.repeat) showCard('retry', '이미 찾은 분자예요', result.message);
    else showCard('retry', run.stage.level >= 2 ? '아직 달라요' : '아직 조금 달라요. 여기를 살펴보세요', result.message);
    host.sound(!run.failed);
    if (result.found && !result.ok) {
      run.undo = [];
      host.load(structuredClone(run.origin));
    }
    paint();
    card.scrollIntoView({ block: 'nearest' }); // 찾은 분자 목록이 길어져 카드가 밀린 뒤의 자리를 보여 준다.
  }

  function showCard(kind, title, message, graded, facts = []) {
    card.className = `stage-card ${kind}`;
    card.innerHTML = `<strong>${title}</strong><p>${message}</p>${graded ? `<p>${badge(graded)}</p>` : ''}${facts.length ? `<ul>${facts.map((f) => `<li>${f}</li>`).join('')}</ul>` : ''}`;
  }

  function clearCard() {
    card.className = '';
    card.innerHTML = '';
  }

  // 고치기 시작하면 다시 제출할 수 있다. 무엇이 달랐는지는 고치는 동안에도 흐리게 남겨 둔다.
  function revise() {
    if (!run.failed) return;
    run.failed = false;
    card.classList.add('past');
    card.querySelector('strong').textContent = '지난 결과';
  }

  function answer(index, button) {
    if (run.solved) return;
    const option = step().options[index];
    button.classList.add(option.ok ? 'right' : 'wrong');
    button.disabled = !option.ok;
    run.solved = Boolean(option.ok);
    if (!option.ok) run.mistakes += 1;
    showCard(option.ok ? 'ok' : 'retry', option.ok ? '맞았어요!' : '다시 생각해 볼까요?', option.why);
    host.sound(run.solved);
    sync();
    card.scrollIntoView({ block: 'nearest' });
    if (run.solved) nextButton.focus();
    else $('stage-body').querySelector('h3').focus({ preventScroll: true });
  }

  function finish() {
    const { stage } = run;
    const stars = starsFor(run.mistakes);
    const after = recordStage(progress(), stage.id, stars);
    save(after);
    const conquered = stage.boss && isConquered(WORLDS.find((w) => w.id === stage.world.id), after);
    const next = STAGES[STAGES.indexOf(stage) + 1];
    $('stage-progress').value = 1;
    $('stage-body').innerHTML = `<div class="stage-clear"><p class="stage-stars" role="img" aria-label="별 ${stars}개">${starText(stars)}</p>
      ${heading(conquered ? '월드 정복!' : '스테이지 클리어!')}${conquered ? `<p>‘${stage.world.title}’ 월드를 모두 깼어요.</p>` : ''}<p><b>해낸 것</b><br>${stage.goal}</p>
      ${stars < 3 ? '<p class="stage-muted">힌트와 틀린 제출 없이 풀면 별 3개를 받습니다.</p>' : ''}
      ${next ? `<button type="button" class="primary" data-go="${next.id}">다음 스테이지: ${next.title}</button>` : '<p>준비된 스테이지를 모두 깼어요.</p>'}
      <button type="button" data-go="${stage.id}">다시 풀기</button></div>`;
    for (const id of ['stage-hint', 'stage-reset', 'stage-next']) $(id).hidden = true;
    $('stage-body').querySelector('h3').focus();
    guide();
    host.sound(true);
    paint();
  }

  // ---- 입력 ------------------------------------------------------------------

  let pressed = null; // { x, y, moved } — moved는 누른 채로 가장 멀리 간 거리(되돌아와도 줄지 않는다)
  $('viewer').addEventListener('pointerdown', (ev) => { pressed = { x: ev.clientX, y: ev.clientY, moved: 0 }; });
  document.addEventListener('pointermove', (ev) => {
    if (pressed && ev.buttons) pressed.moved = Math.max(pressed.moved, Math.hypot(ev.clientX - pressed.x, ev.clientY - pressed.y));
  });
  function onClick(ev) {
    // 5px 넘게 끌었으면 분자를 돌린 것이므로 조립하지 않는다.
    if (!pressed || pressed.moved > 5 || !touchable()) return;
    tap(pointed(ev), ev.shiftKey);
  }
  const pointed = (ev) => (run.mode === 'view' ? [] : host.pick(ev, run.mode === 'select' && step().type !== 'pick'));
  let hovered = '';
  function hover(atoms) {
    if (!touchable() || String(atoms) === hovered) return;
    hovered = String(atoms);
    host.preview(atoms, run.mode === 'place' && !isRing(run.tool) ? run.tool : undefined);
  }
  $('viewer').addEventListener('pointermove', (ev) => { if (!ev.buttons && touchable()) hover(pointed(ev)); });
  $('viewer').addEventListener('pointerleave', () => hover([]));

  $('stage-open').addEventListener('click', () => openMap());
  $('stage-map-close').addEventListener('click', () => map.close());
  $('stage-worlds').addEventListener('click', (ev) => {
    const node = ev.target.closest('[data-stage]');
    if (node) start(node.dataset.stage);
  });
  $('stage-leave').addEventListener('click', leave);
  // 테마는 기본 화면의 버튼(theme.js)이 맡는다. 이 버튼은 대신 누르고 상태를 따라 적는다.
  const syncTheme = () => $('stage-theme').setAttribute('aria-pressed', $('theme-toggle').getAttribute('aria-pressed'));
  $('stage-theme').addEventListener('click', () => $('theme-toggle').click());
  document.addEventListener('mol-craft-theme-change', syncTheme);
  syncTheme();
  $('stage-player').addEventListener('click', (ev) => {
    const tab = ev.target.closest('[data-stage-tab]')?.dataset.stageTab;
    if (tab) showTab(tab);
    else if ($('stage-mission').hidden && ev.target.closest('.stage-actions')) showTab('mission'); // 힌트와 결과는 미션 탭에 나타난다.
  }, true);
  toolbar.addEventListener('click', (ev) => {
    const { mode, tool, op } = ev.target.closest('button')?.dataset ?? {};
    if (mode) arm(mode);
    if (tool) arm('place', tool);
    if (op) operate(op, run.picked);
  });
  $('stage-undo').addEventListener('click', undo);
  $('stage-reset').addEventListener('click', reset);
  $('stage-hint').addEventListener('click', () => {
    run.mistakes += 1;
    run.hints += 1;
    $('stage-hint-text').hidden = false;
    $('stage-hint-text').textContent = hintsOf(step()).slice(0, run.hints).map((h) => `힌트: ${h}`).join('\n');
    $('stage-hint-text').scrollIntoView({ block: 'nearest' });
    sync();
  });
  // 두 번 누르거나 Enter를 누르고 있어도 한 단계만 나아간다. 아니면 결과 카드를 못 보고 지나친다.
  nextButton.addEventListener('keydown', (ev) => { if (ev.repeat) ev.preventDefault(); });
  nextButton.addEventListener('click', (ev) => {
    if (ev.detail > 1) return;
    if (!playing()) advance();
    else if (run.failed) { revise(); sync(); } else check();
  });
  $('stage-body').addEventListener('input', (ev) => {
    if (!playing()) return;
    if (ev.target.id === 'stage-torsion') {
      run.angle = Number(ev.target.value);
      setDihedral(host.mol(), step().torsion.atoms, run.angle);
    } else spin(Number(ev.target.value));
    revise();
    paint();
  });
  const hoverListed = (ev) => { const b = ev.target.closest('[data-atom]'); if (b) hover([Number(b.dataset.atom)]); };
  $('stage-body').addEventListener('focusin', hoverListed);
  $('stage-body').addEventListener('pointerover', hoverListed);
  $('stage-body').addEventListener('click', (ev) => {
    const { option, atom, away, go } = ev.target.closest('button')?.dataset ?? {};
    if (option) answer(Number(option), ev.target.closest('button'));
    if (atom) tap([Number(atom)], true);
    if (away !== undefined) {
      const lowest = cipLabels(host.mol()).find((l) => l.text === '4');
      if (lowest) host.reorient(orientAway(host.mol(), lowest.center, lowest.atom));
      else note('서로 다른 원자단 네 개가 붙은 입체중심을 먼저 만드세요.', true);
    }
    if (go) start(go);
  });
}
