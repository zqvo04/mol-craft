import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const root = new URL('..', import.meta.url);
const source = (relative) => readFile(new URL(relative, root), 'utf8');

test('스테이지 화면이 쓰는 고정 id가 마크업에 모두 있다', async () => {
  const [html, ui, map] = await Promise.all([source('index.html'), source('src/stage-ui.js'), source('src/stage-map.js')]);
  const fixed = ['stage-open', 'stage-map', 'stage-map-close', 'stage-total', 'stage-worlds', 'stage-player',
    'stage-title', 'stage-leave', 'stage-progress', 'stage-body', 'stage-result', 'stage-hint', 'stage-undo', 'stage-reset', 'stage-next'];
  for (const id of fixed) {
    assert.match(html, new RegExp(`id="${id}"`), id);
    assert.ok(`${ui}${map}`.includes(`'${id}'`), id);
  }
  assert.match(html, /href="src\/stages\.css"/);
  // 엔진의 안내 문장이 이 두 버튼 이름으로 부른다.
  assert.match(html, /id="stage-undo"[^>]*>되돌리기</);
  assert.match(html, /id="stage-reset"[^>]*>처음부터</);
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
