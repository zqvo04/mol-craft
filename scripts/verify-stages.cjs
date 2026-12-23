// 학습 스테이지를 실제 브라우저에서 끝까지 푼다. 정답 조작은 test/solutions에서 읽으므로 월드가 늘어도 고칠 필요가 없다.
// 사용: node scripts/verify-stages.cjs [월드ID…] [--shots 폴더]   예) node scripts/verify-stages.cjs w1 w2
// 전역 설치된 playwright가 필요하다(저장소 의존성이 아니다). CI는 월드를 나눠 돌린다.
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { existsSync, mkdirSync, readdirSync, readFileSync, statSync } = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const flag = args.indexOf('--shots');
const shots = flag === -1 ? null : args.splice(flag, 2)[1];
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };
const load = async (file) => import(pathToFileURL(path.join(root, file)));

const server = createServer((req, res) => {
  const url = req.url.split('?')[0];
  const file = path.join(root, url === '/' ? 'index.html' : url);
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});

(async () => {
  const { WORLDS, STAGES } = await load('src/stages/index.js');
  const { hintsOf, readoutFor, readsFor, starsFor } = await load('src/stage-engine.js');
  const { levelDots, starText } = await load('src/stage-map.js');
  const solutions = {};
  for (const file of readdirSync(path.join(root, 'test/solutions'))) Object.assign(solutions, (await load(`test/solutions/${file}`)).default);
  const worlds = args.length ? args : WORLDS.map((w) => w.id);
  for (const id of worlds) assert.ok(WORLDS.some((w) => w.id === id), `없는 월드: ${id}`);
  if (shots) mkdirSync(shots, { recursive: true });

  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' })).newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    // 모듈 안의 viewer/state는 전역이 아니므로 검증용으로만 노출한다.
    await page.route('**/src/app.js', (route) => route.fulfill({ contentType: 'text/javascript', body: `${readFileSync(path.join(root, 'src/app.js'), 'utf8')}\nwindow.__probe = { state, viewer, shapes: new Set() };
for (const name of ['addSphere', 'addCylinder']) { const add = viewer[name].bind(viewer); viewer[name] = (spec) => { const s = add(spec); __probe.shapes.add(s); s.spec = spec; return s; }; }
const remove = viewer.removeShape.bind(viewer); viewer.removeShape = (s) => { __probe.shapes.delete(s); remove(s); };` }));
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => window.__probe && localStorage.getItem('molcraft:last'));
    const before = await page.evaluate(() => localStorage.getItem('molcraft:last'));

    const shot = async (name) => { if (shots) await page.screenshot({ path: path.join(shots, `${name}.png`) }); };
    const card = () => page.textContent('#stage-result');
    const aim = async (atom) => {
      const [x, y] = await page.evaluate((i) => {
        const { viewer, state } = window.__probe;
        const at = () => state.mol.atoms.map(({ pos: [px, py, pz] }) => viewer.modelToScreen({ x: px, y: py, z: pz }));
        // 다른 원자에 가려져 있으면 학습자처럼 분자를 돌려 드러낸 뒤 누른다.
        const hidden = () => at().some((s, k) => k !== i && Math.hypot(s.x - at()[i].x, s.y - at()[i].y) < 30);
        for (let turn = 0; turn < 24 && hidden(); turn++) { viewer.rotate(20, turn % 2 ? 'x' : 'y'); viewer.render(); }
        return [at()[i].x - scrollX, at()[i].y - scrollY];
      }, atom);
      await page.mouse.move(x - 3, y);
      await page.mouse.move(x, y);
    };
    const click = async (atom, shift = false) => {
      await aim(atom);
      if (shift) await page.keyboard.down('Shift');
      await page.mouse.down();
      await page.mouse.up();
      if (shift) await page.keyboard.up('Shift');
    };
    const pickInList = (atom) => page.evaluate((i) => document.querySelector(`#stage-atoms [data-atom="${i}"]`).click(), atom);
    const slide = (id, value) => page.evaluate(([target, v]) => {
      const input = document.getElementById(target);
      input.value = v;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, [id, value]);

    // 도구 막대의 조작: 남은 선택, 단축키, 미리보기가 다음 조작이나 기본 화면으로 새지 않는다.
    {
      const mol = () => page.evaluate(() => { const { atoms, bonds } = window.__probe.state.mol; return { els: atoms.map((a) => a.el).join(''), orders: bonds.map((b) => b.order).join('') }; });
      const pair = async () => { await page.click('[data-mode="select"]'); await click(0); await click(1, true); };
      const shapes = () => page.evaluate(() => [...window.__probe.shapes].map((s) => s.spec));
      await page.click('#stage-open');
      await page.click('.stage-world:nth-child(7) summary');
      await page.click('[data-stage="7-6"]');
      await page.click('#stage-next');
      const start = await mol();
      await pair();
      assert.equal(await page.textContent('#stage-picked'), 'C0 · C1');
      await page.click('[data-mode="place"]');
      assert.equal(await page.isVisible('#stage-selection'), false, '조립으로 바꾸면 선택이 남지 않아야 한다');
      await click(2);
      assert.equal((await mol()).els.replace(/[^O]/g, ''), 'O', '한 번 누르면 원자 하나만 붙어야 한다');
      assert.equal((await mol()).orders.replaceAll('1', ''), '2', '앞서 고른 두 원자의 결합은 그대로여야 한다');
      await page.click('#stage-undo');
      assert.deepEqual(await mol(), start);
      await pair();
      await page.click('[data-op="bond"]');
      assert.match((await mol()).orders, /3/);
      assert.equal(await page.textContent('#stage-picked'), 'C0 · C1', '이어서 더 바꿀 수 있게 선택이 남아야 한다');
      await page.click('#stage-undo');
      assert.deepEqual(await mol(), start);
      assert.equal(await page.isVisible('#stage-selection'), false, '되돌리면 선택이 남지 않아야 한다');
      await page.keyboard.press('1');
      assert.equal(await page.getAttribute('[data-mode="select"]', 'aria-pressed'), 'true', '이 단계에 없는 원소의 숫자키는 듣지 않아야 한다');
      await page.keyboard.press('4');
      assert.equal(await page.getAttribute('[data-tool="O"]', 'aria-pressed'), 'true');
      await page.click('[data-mode="select"]');
      await click(0);
      await page.keyboard.press('Delete');
      assert.equal((await mol()).els.replace(/H/g, ''), 'C');
      await page.click('#stage-undo');
      await page.click('[data-mode="place"]');
      await aim(2);
      const preview = await shapes();
      assert.equal(preview.length, 2, '붙을 자리의 원자와 결합이 보여야 한다');
      await shot('preview');
      await click(2);
      const { x, y, z } = preview[0].center;
      assert.ok(await page.evaluate((at) => window.__probe.state.mol.atoms.some((a) => a.el === 'O' && a.pos.every((v, k) => Math.abs(v - at[k]) < 1e-6)), [x, y, z]), '미리 본 자리에 그대로 붙어야 한다');
      await page.click('#stage-undo');
      await aim(2);
      assert.equal((await shapes()).length, 2);
      await page.keyboard.press('4');
      assert.deepEqual(await shapes(), [], '재료를 바꾸면 미리보기를 지운다');
      await aim(3);
      assert.equal((await shapes()).length, 2);
      await page.evaluate(() => document.getElementById('stage-leave').click()); // 포인터를 옮기지 않아 미리보기가 뜬 채로 나간다.
      assert.deepEqual(await shapes(), [], '나가면 스테이지 도형이 남지 않아야 한다');
      await page.click('#stage-map-close');
    }

    for (const id of worlds) {
      const t0 = Date.now();
      const world = WORLDS.find((w) => w.id === id);
      // 앞 월드를 모두 깬 상태에서 시작해 이 월드만 따로 돌릴 수 있게 한다.
      const cleared = STAGES.slice(0, STAGES.findIndex((s) => s.world.id === id)).map((s) => [s.id, 1]);
      await page.evaluate((stages) => localStorage.setItem('molcraft:progress', JSON.stringify({ v: 1, stages })), Object.fromEntries(cleared));
      await page.click('#stage-open');
      await shot(`${id}-map`);
      const free = () => page.evaluate(() => { const { mol, selection, tool } = window.__probe.state; return JSON.stringify([mol, selection, tool]); });
      const untouched = await free();
      await page.keyboard.press('Control+a');
      await page.keyboard.press('2');
      assert.equal(await free(), untouched, '지도가 열려 있으면 자유 조립 단축키가 듣지 않아야 한다');
      let recovered = false; // 월드의 첫 조립 단계에서 한 번, 실패한 뒤 되살리는 길을 확인한다.

      for (const [index, stage] of world.stages.entries()) {
        const label = stage.level ? `난이도 ${stage.level}/4` : '';
        if (!index) assert.equal((await page.getAttribute(`[data-stage="${stage.id}"]`, 'aria-label')).includes('난이도'), Boolean(stage.level), `${stage.id}: 지도의 난이도`);
        await page.click(`${index ? '#stage-body [data-go' : '[data-stage'}="${stage.id}"]`);
        assert.equal(await page.isVisible('#stage-level'), Boolean(stage.level), `${stage.id}: 헤더의 난이도`);
        if (stage.level) assert.deepEqual([await page.textContent('#stage-level'), await page.getAttribute('#stage-level', 'aria-label')], [levelDots(stage.level), label], stage.id);
        let failedHere = false;
        let mistakes = 0;
        let clicked = false; // 스테이지의 첫 원자 조작은 진짜 마우스로, 나머지는 목록 버튼으로 한다.
        const press = async (atom, shift) => { if (clicked) await pickInList(atom); else await click(atom, shift); };
        const perform = async (ops) => {
          for (const [tool, ...rest] of ops) {
            if (tool === 'torsion') await slide('stage-torsion', rest[0]);
            else if (tool === 'mirror') for (const angle of rest) await slide('stage-mirror', angle);
            else {
              const edit = ['bond', 'flip', 'erase', '+', '-'].includes(tool); // 고른 뒤 선택 바에서 누르는 도구
              if (tool !== 'pick') await page.click(edit ? '[data-mode="select"]' : `[data-tool="${tool}"]`);
              for (const [n, atom] of rest.entries()) await press(atom, n > 0);
              if (edit) await page.click(`[data-op="${tool}"]`);
              clicked = true;
            }
          }
        };
        for (const [k, step] of stage.steps.entries()) {
          const at = `${stage.id}/${k}`;
          await shot(`${stage.id}-${k}-${step.kind}`);
          if (step.kind === 'quiz') await page.click(`[data-option="${step.options.findIndex((o) => o.ok)}"]`);
          if (step.kind === 'do') {
            assert.equal(Boolean(await page.$('#stage-readout')), Boolean(readoutFor(step, stage.level)), `${at}: 읽기값`);
            if (step.type === 'collect') assert.match(await page.textContent('#stage-found'), stage.level >= 3 ? /^찾은 분자 0$/ : /^찾은 분자 0 \/ \d+$/, at);
            // 힌트는 누를 때마다 하나씩 보태고 하나에 실수 1회다(아래 별로 확인한다).
            const hints = hintsOf(step);
            if (hints.length > 1) {
              for (const [n, hint] of hints.entries()) {
                assert.equal(await page.textContent('#stage-hint'), `힌트 ${n + 1}/${hints.length}`, at);
                await page.click('#stage-hint');
                const text = await page.textContent('#stage-hint-text');
                assert.ok(text.includes(hints[0]) && text.includes(hint), `${at}: 힌트 ${n + 1} — ${text}`);
              }
              assert.ok(await page.isDisabled('#stage-hint'), `${at}: 남은 힌트가 없으면 누를 수 없다`);
              mistakes += hints.length;
            }
            assert.deepEqual(await page.$$eval('#stage-reads .learning-card > b', (all) => all.map((x) => x.textContent)), readsFor(stage.steps, k).map((r) => r.title), `${at}: 설명 탭`);
            const runs = step.type === 'collect' ? solutions[at] : [solutions[at]];
            if (!recovered && step.tools) {
              recovered = failedHere = true;
              mistakes += 1;
              const atoms = () => page.evaluate(() => JSON.stringify(window.__probe.state.mol));
              const origin = await atoms();
              await page.click('#stage-next');
              assert.ok(await page.isVisible('#stage-result.retry'), `${at}: 빈 제출은 실패 카드를 띄워야 한다`);
              assert.equal(await page.textContent('#stage-next'), '고쳐 보기', at);
              await shot(`${stage.id}-${k}-fail`);
              const first = await card();
              // 같은 분자를 다시 내도 안내만 되풀이하고 실수로 세지 않는다(세면 아래 별이 하나 줄어든다).
              for (let again = 0; again < 2; again++) {
                await page.click('#stage-next');
                await page.focus('#stage-next');
                await page.keyboard.down('Enter');
                await page.keyboard.down('Enter'); // 누르고 있으면 repeat 이벤트가 이어진다.
                await page.keyboard.up('Enter');
                assert.equal(await page.textContent('#stage-next'), '고쳐 보기', `${at}: 누르고 있는 Enter는 한 번만 듣는다`);
                assert.equal((await card()).replace('지난 결과', ''), first.replace('지난 결과', ''), `${at}: 같은 오답에는 더 알려 주지 않는다`);
              }
              await page.click('#stage-reset');
              assert.equal(await page.textContent('#stage-next'), '결과 확인', `${at}: 처음부터 뒤에는 다시 제출할 수 있어야 한다`);
              assert.equal(await card(), '', at);
              assert.ok(await page.isDisabled('#stage-undo'), `${at}: 바뀐 것이 없으면 되돌릴 것도 없어야 한다`);
              await perform(runs[0].slice(0, 1));
              const edited = await atoms();
              assert.notEqual(edited, origin, at);
              await page.click('#stage-reset');
              assert.equal(await atoms(), origin, `${at}: 처음부터`);
              await page.click('#stage-undo');
              assert.equal(await atoms(), edited, `${at}: 처음부터를 되돌리기`);
              await page.click('#stage-undo');
              assert.equal(await atoms(), origin, `${at}: 되돌리기`);
            }
            for (const [n, ops] of runs.entries()) {
              await perform(ops);
              await page[failedHere ? 'dblclick' : 'click']('#stage-next'); // 두 번 눌러도 결과 카드를 건너뛰지 않는다.
              if (n < runs.length - 1) {
                assert.match(await card(), /새로 찾았습니다/, `${at} ${n + 1}번째 분자`);
                const count = stage.level >= 3 ? `${n + 1}` : `${n + 1} / ${step.goal.items.length}`;
                assert.ok((await page.textContent('#stage-found')).startsWith(`찾은 분자 ${count} — `), `${at}: 찾은 수`);
              }
              if (n < runs.length - 1) await shot(`${stage.id}-${k}-found${n + 1}`);
            }
            assert.ok((await card()).includes(step.feedback), `${at}: 목표에 도달하지 못했다 — ${await card()}`);
            assert.ok(await page.evaluate(() => document.getElementById('stage-result').getBoundingClientRect().bottom <= document.querySelector('.stage-scroll').getBoundingClientRect().bottom + 1), `${at}: 결과 카드의 끝이 가려진다`);
            await shot(`${stage.id}-${k}-ok`);
          }
          assert.equal(await page.isDisabled('#stage-next'), false, at);
          const toMission = !index && step.kind === 'read' && stage.steps[k + 1].kind === 'do';
          // 조립 단계에서는 버튼이 오른쪽으로 좁아지므로 두 번째 클릭도 같은 버튼에 닿는 오른쪽 끝을 누른다.
          if (toMission) await page.dblclick('#stage-next', { position: { x: (await page.locator('#stage-next').boundingBox()).width - 30, y: 20 } });
          else await page.click('#stage-next');
          if (toMission) assert.equal(await card(), '', `${at}: 두 번 눌러도 손대지 않은 분자를 제출하지 않는다`);
        }
        assert.ok((await page.textContent('.stage-clear')).includes(starText(starsFor(mistakes))), `${stage.id}: 별 — 실수 ${mistakes}회`);
        if (stage.boss) assert.match(await page.textContent('.stage-clear'), /월드 정복/);
        await shot(`${stage.id}-clear`);
      }
      await page.click('#stage-leave');
      await page.click('#stage-map-close');
      await page.waitForTimeout(600); // 자동 저장(400 ms)이 끝난 뒤에 비교한다.
      assert.equal(await page.evaluate(() => localStorage.getItem('molcraft:last')), before, '자유 조립 분자가 그대로 돌아와야 한다');
      assert.deepEqual(errors, []);
      console.log(`${id} ${world.title}: ${world.stages.length}개 스테이지 통과 (${((Date.now() - t0) / 1000).toFixed(1)}초)`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.isVisible('#stage-open'), false, '좁은 화면에서는 진입 버튼이 보이지 않아야 한다');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
