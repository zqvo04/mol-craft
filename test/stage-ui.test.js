import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { BODY, consoleHtml, hintText } from '../src/stage-view.js';
import { levelDots } from '../src/stage-map.js';
import { parseProgress } from '../src/stage-engine.js';

const root = new URL('..', import.meta.url);
const source = (relative) => readFile(new URL(relative, root), 'utf8');

test('스테이지 화면이 쓰는 고정 id가 마크업에 모두 있다', async () => {
  const [html, ui, map] = await Promise.all([source('index.html'), source('src/stage-ui.js'), source('src/stage-map.js')]);
  const fixed = ['stage-open', 'stage-map', 'stage-map-close', 'stage-total', 'stage-worlds', 'stage-player',
    'stage-header', 'stage-toolbar', 'stage-toolhint', 'stage-selection', 'stage-note', 'stage-reads',
    'stage-title', 'stage-leave', 'stage-progress', 'stage-body', 'stage-result', 'stage-hint', 'stage-undo', 'stage-reset', 'stage-next'];
  for (const id of fixed) {
    assert.match(html, new RegExp(`id="${id}"`), id);
    assert.ok(`${ui}${map}`.includes(`'${id}'`), id);
  }
  assert.match(html, /href="src\/stages\.css"/);
  // 엔진의 안내 문장이 이 두 버튼 이름으로 부른다.
  assert.match(html, /id="stage-undo"[^>]* aria-label="되돌리기"/);
  assert.match(html, /id="stage-reset"[^>]*>처음부터</);
});

test('도구 막대는 단계에 허용된 재료만 보이고 안내는 상태를 따른다', () => {
  const html = consoleHtml(['benzene', 'C', 'O', 'bond', 'erase']);
  assert.deepEqual([...html.matchAll(/data-tool="([^"]+)"/g)].map((m) => m[1]), ['C', 'O', 'benzene']);
  assert.equal(consoleHtml(['bond', '+', 'erase']), '');
  assert.doesNotMatch(consoleHtml(['C']), /구조 단위/);
  assert.match(hintText({ mode: 'place', tool: 'O' }, { tools: ['O'] }), /조립.*O/);
  assert.match(hintText({ mode: 'select' }, { tools: ['bond'] }), /선택 바/);
  assert.match(hintText({ mode: 'view' }, { kind: 'quiz' }), /도구를 쓰지 않습니다/);
});

test('문제와 힌트는 없어진 도구 이름을 부르지 않는다', async () => {
  for (const file of await readdir(new URL('src/stages/', root))) {
    assert.doesNotMatch(await source(`src/stages/${file}`), /(결합|뒤집기|지우기|\+|−\)?) 도구|지우기로/, file);
  }
});

test('조립은 데스크톱 전용이라 모바일 헤더 규칙이 진입 버튼을 숨긴다', async () => {
  const [html, css] = await Promise.all([source('index.html'), source('src/stages.css')]);
  assert.match(html, /\.header-group > :not\(strong\)[^{]*\{ display: none; \}/);
  assert.doesNotMatch(html, /:not\(#stage-open\)/);
  assert.doesNotMatch(css, /#stage-open[^}]*display:/);
});

test('스테이지는 자유 조립 저장본을 덮어쓰지 않고 편집 단축키를 막는다', async () => {
  const app = await source('src/app.js');
  assert.match(app, /clearTimeout\(saveTimer\);\s*if \(stageSession\) return;/);
  // 카메라 키 다음, Escape를 비롯한 편집 단축키보다 앞에서 막아야 한다.
  const keys = app.slice(app.indexOf("document.addEventListener('keydown', (ev) => {\n  if (['INPUT'"));
  const [camera, guard, escape] = ['CAMERA_KEYS.has(k)', 'if (stageSession) {', "ev.key === 'Escape'"].map((s) => keys.indexOf(s));
  assert.ok(camera > 0 && camera < guard && guard < escape);
  // 공유 링크를 받는 동안 들어오면 자리표시 분자가 저장본을 덮어쓴다.
  assert.match(await source('index.html'), /id="stage-open"[^>]* disabled/);
  assert.match(app, /restoreOnLoad\(\)\.finally\(\(\) => \{ \$\('stage-open'\)\.disabled = false; \}\)/);
  assert.match(app, /viewerEl\.addEventListener\('click', \(ev\) => \{\s*if \(stageSession\) \{[^}]*return; \}/);
});

test('오프라인 셸이 스테이지 코드와 모든 월드 파일을 포함한다', async () => {
  const [worker, worlds] = await Promise.all([source('service-worker.js'), readdir(new URL('src/stages/', root))]);
  const files = ['stage-chem.js', 'stage-engine.js', 'stage-ui.js', 'stage-map.js', 'stage-view.js', 'stages.css', ...worlds.map((f) => `stages/${f}`)];
  for (const file of files) assert.ok(worker.includes(`'./src/${file}'`), file);
  assert.match(worker, /mol-craft-shell-v7/);
});

test('난이도 점은 네 칸 가운데 단계만큼 채운다', () => {
  assert.deepEqual([1, 2, 3, 4].map(levelDots), ['●○○○', '●●○○', '●●●○', '●●●●']);
});

test('3단계부터 읽기값은 분자식만 남고 4단계에서는 자리도 없다', () => {
  const step = { type: 'build', text: '만들기', tools: ['C'], readout: 'domains' };
  for (const level of [undefined, 3]) assert.match(BODY.do(step, 60, level), /id="stage-readout"/);
  assert.doesNotMatch(BODY.do(step, 60, 4), /stage-readout/);
});

test('재작성한 스테이지의 예전 별 기록은 그대로다', () => {
  assert.deepEqual(parseProgress('{"v":1,"stages":{"3-6":3}}'), { v: 1, stages: { '3-6': 3 } });
});
