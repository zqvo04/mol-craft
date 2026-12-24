// 손상된 링크·차단된 저장소·없는 WebGL·받지 못한 파일·멈춘 서버·오프라인에서도 앱이 동작하거나 이유를 알리는지 확인한다.
// 사용: NODE_PATH=$(npm root -g) node scripts/verify-startup.cjs   (전역 playwright 필요, 외부 서버에는 접속하지 않는다)
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { existsSync, readFileSync, statSync } = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const repo = path.resolve(__dirname, '..');
const root = path.resolve(process.env.SITE ?? repo); // 배포 묶음을 검사할 때는 SITE=_site
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/json' };
const server = createServer((req, res) => {
  const url = req.url.split('?')[0];
  const file = path.join(root, url === '/' ? 'index.html' : url);
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});

const link = (atoms, bonds = []) => `#s=${Buffer.from(JSON.stringify({ a: atoms, b: bonds })).toString('base64url')}`;
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
const html = '<img src=x onerror="window.__injected = true">';

(async () => {
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });

  // external: 외부 요청에 답할 내용 { 주소 일부: 응답 }. 적지 않은 외부 요청은 모두 끊고, 'hang'이면 답을 주지 않는다.
  const open = async ({ init, external = {}, serviceWorkers = 'block', block } = {}) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers });
    if (init) await context.addInitScript(init);
    await context.route(/^https:/, (route) => {
      const hit = Object.entries(external).find(([part]) => route.request().url().includes(part));
      if (hit?.[1] === 'hang') return undefined;
      return hit ? route.fulfill({ ...hit[1], headers: cors }) : route.abort();
    });
    if (block) await context.route(`**/${block}`, (route) => route.abort());
    // 모듈 안의 state는 전역이 아니므로 검증용으로만 노출한다.
    await context.route('**/src/app.js', (route) => (block === 'src/app.js' ? route.abort()
      : route.fulfill({ contentType: 'text/javascript', body: `${readFileSync(path.join(root, 'src/app.js'), 'utf8')}\nwindow.__state = state;` })));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error' && !message.text().includes('ERR_FAILED')) errors.push(message.text()); });
    const go = async (hash = '') => {
      await page.goto('about:blank'); // 해시만 바뀌면 문서를 다시 읽지 않는다.
      await page.goto(base + hash);
      await page.waitForFunction(() => document.documentElement.dataset.ready !== undefined || document.getElementById('start-error'));
    };
    const text = (id) => page.evaluate((k) => document.getElementById(k)?.textContent ?? '', id);
    return { page, errors, go, text, close: () => context.close() };
  };
  const scenario = async (name, options, run) => {
    const app = await open(options);
    try { await run(app); console.log(`통과: ${name}`); }
    catch (error) { process.exitCode = 1; console.error(`실패: ${name}\n${error.message}`); }
    await app.close();
  };
  const useCatalog = async ({ page, text }) => {
    await page.click('#catalog-open');
    const card = page.locator('.catalog-card').nth(3);
    await card.locator('[data-detail]').click();
    assert.equal(await page.textContent('#catalog-detail h2'), await card.locator('strong').textContent());
    return text('catalog-status');
  };

  await scenario('정상 시작', {}, async ({ go, text, errors }) => {
    await go();
    assert.equal(await text('start-error'), '');
    assert.deepEqual(errors, []);
  });

  await scenario('링크와 저장본에 든 HTML을 실행하지 않는다', {}, async ({ page, go, errors }) => {
    const hash = link([['C', 0, 0, 0, 0, html, 0]]);
    const injected = async () => { await page.waitForTimeout(300); return page.evaluate(() => window.__injected ?? false); };
    await go(hash);
    assert.equal(await injected(), false);
    await page.evaluate((value) => localStorage.setItem('molcraft:last', value), hash.slice(3));
    await go();
    assert.equal(await injected(), false);
    assert.deepEqual(errors, []);
    await page.evaluate((value) => document.body.insertAdjacentHTML('beforeend', value), html);
    assert.equal(await injected(), false, '검증을 지나치더라도 콘텐츠 보안 정책이 막아야 한다');
  });

  const mine = link([['O', 0, 0, 0], ['O', 1.4, 0, 0]], [[0, 1, 1]]).slice(3);
  const broken = { '미지원 원소': link([['Fe', 0, 0, 0]]), '없는 원자와의 결합': link([['C', 0, 0, 0]], [[0, 9, 1]]), '잘못된 좌표': link([['C', null, 'x', 0]]), '없는 단축 링크': '#g=abcdefghij' };
  for (const [name, hash] of Object.entries(broken)) {
    await scenario(`손상된 링크(${name})는 알리고 작업을 지킨다`, {}, async ({ page, go, text, errors }) => {
      await go(hash); // 첫 방문: 기본 분자의 '완성' 알림에 덮이지 않아야 한다.
      assert.match(await text('toast-text'), /공유 구조를 열 수 없습니다/);
      await page.waitForTimeout(600); // 자동 저장(400 ms)이 끝난 뒤 내 작업을 넣는다.
      await page.evaluate((value) => localStorage.setItem('molcraft:last', value), mine);
      await go(hash);
      assert.match(await text('learning-overview'), /^2개 원자/);
      assert.deepEqual(errors, []);
    });
  }

  const row = { payload: link([['N', 0, 0, 0]]).slice(3), title: '' };
  await scenario('단축 링크', { external: { 'rpc/get_shared': { json: [row] } } }, async ({ go, text }) => {
    await go('#g=abcdefghij');
    assert.match(await text('learning-overview'), /^1개 원자/);
  });

  const nitrogen = link([['N', 0, 0, 0]]);
  const saved = (page) => page.evaluate(() => localStorage.getItem('molcraft:last'));
  const atoms = async ({ text }) => Number.parseInt(await text('learning-overview'), 10);
  const visitWithWork = async ({ page, go }, hash) => {
    await go();
    await page.waitForTimeout(600); // 첫 방문의 자동 저장(400 ms)이 끝난 뒤 내 작업을 넣는다.
    await page.evaluate((value) => localStorage.setItem('molcraft:last', value), mine);
    await go(hash);
    await page.waitForTimeout(600);
  };

  await scenario('공유 링크를 열어 보기만 하면 저장된 내 작업이 남고, 되돌리기로 돌아간다', {}, async (app) => {
    const { page, go } = app;
    await visitWithWork(app, nitrogen);
    assert.equal(await atoms(app), 1);
    assert.equal(await saved(page), mine);
    await page.click('#undo');
    assert.equal(await atoms(app), 2);
    await go();
    assert.equal(await atoms(app), 2);
  });

  await scenario('공유 링크로 연 구조를 편집하고 새로고침해도 편집이 남는다', {}, async (app) => {
    const { page } = app;
    await visitWithWork(app, nitrogen);
    await page.evaluate(() => document.getElementById('fill-h').click());
    await page.waitForTimeout(600);
    await page.reload();
    await page.waitForFunction(() => document.documentElement.dataset.ready !== undefined);
    assert.equal(await atoms(app), 4);
  });

  await scenario('열린 탭에 붙여 넣은 공유 링크도 열리고, 스테이지 중에는 나간 뒤에 열린다', {}, async (app) => {
    const { page, go, errors } = app;
    await go();
    const before = await atoms(app);
    const paste = (hash) => page.evaluate((value) => { location.hash = value; }, hash);
    await paste(nitrogen);
    await page.waitForFunction(() => window.__state.mol.atoms.length === 1);
    await page.click('#undo');
    assert.equal(await atoms(app), before);
    await page.click('#stage-open');
    await page.click('[data-stage="1-1"]');
    const stage = await page.evaluate(() => JSON.stringify(window.__state.mol));
    await paste(nitrogen);
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => JSON.stringify(window.__state.mol)), stage);
    await page.evaluate(() => document.getElementById('stage-leave').click());
    await page.waitForFunction(() => window.__state.mol.atoms.length === 1 && window.__state.mol.atoms[0].el === 'N');
    await paste(broken['미지원 원소']);
    await page.waitForFunction(() => /공유 구조를 열 수 없습니다/.test(document.getElementById('toast-text').textContent));
    assert.equal(await atoms(app), 1);
    assert.deepEqual(errors, []);
  });

  await scenario('예제 변경·구조 최적화·이면각 회전을 되돌리고, 리플레이는 다른 분자를 건드리지 않는다', {}, async (app) => {
    const { page, go, errors } = app;
    await go();
    const mol = () => page.evaluate(() => JSON.stringify(window.__state.mol.atoms.map((a) => [a.el, ...a.pos.map((v) => v.toFixed(2))])));
    const pick = (key) => page.evaluate((value) => { const s = document.getElementById('preset'); s.value = value; s.dispatchEvent(new Event('change')); }, key);
    const slide = (id, value) => page.evaluate(([k, v]) => { const s = document.getElementById(k); s.value = v; s.dispatchEvent(new Event('input')); }, [id, value]);
    const undoTo = async (expected) => { await page.click('#undo'); assert.equal(await mol(), expected); };
    const start = await mol();
    await pick('ethane');
    const ethane = await mol();
    await undoTo(start);
    await pick('ethane');

    const chain = await page.evaluate(() => {
      const { bonds, atoms } = window.__state.mol;
      const h = (c) => bonds.flatMap((b) => (b.i === c ? [b.j] : b.j === c ? [b.i] : [])).find((i) => atoms[i].el === 'H');
      return (window.__state.selection = [h(0), 0, 1, h(1)]);
    });
    assert.equal(chain.length, 4);
    const steps = await page.evaluate(() => window.__state.undoStack.length);
    for (const angle of [10, 40, 90]) await slide('dihedral', angle);
    assert.notEqual(await mol(), ethane);
    assert.equal(await page.evaluate(() => window.__state.undoStack.length), steps + 1, '한 번 끄는 동안 한 단계만 쌓인다');
    await undoTo(ethane);

    await page.evaluate(() => { window.__state.mol.atoms[2].pos[0] += 0.4; });
    const bent = await mol();
    await page.evaluate(() => document.getElementById('minimize').click());
    assert.notEqual(await mol(), bent);
    assert.equal(await page.isEnabled('#replay'), true);
    await slide('replay', 0);
    await undoTo(bent);
    assert.equal(await page.isEnabled('#replay'), false);

    await page.evaluate(() => document.getElementById('minimize').click());
    await pick('water');
    const water = await mol();
    assert.equal(await page.isEnabled('#replay'), false);
    await slide('replay', 0);
    assert.equal(await mol(), water);
    assert.deepEqual(errors, []);
  });

  await scenario('클립보드가 막히면 링크를 직접 복사할 수 있게 보여 준다', {
    init: () => Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new DOMException('denied', 'NotAllowedError')) } }),
  }, async ({ page, go, errors }) => {
    await go();
    for (const id of ['share', 'share-short']) {
      const shown = page.waitForEvent('dialog', { timeout: 5000 });
      await page.evaluate((k) => { document.getElementById(k).click(); }, id);
      const dialog = await shown;
      assert.match(dialog.defaultValue(), /^http.*#s=z/);
      await dialog.dismiss();
    }
    assert.deepEqual(errors, []);
  });

  await scenario('수소 채우기는 더한 수와 뗀 수를 알리고 화면을 맞춘다', {}, async (app) => {
    const { page, go, text } = app;
    const ammonium = [['N', 0, 0, 0], ['H', 0.6, 0.6, 0.6], ['H', -0.6, -0.6, 0.6], ['H', -0.6, 0.6, -0.6], ['H', 0.6, -0.6, -0.6]];
    const bonds = [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1]];
    const fill = () => page.evaluate(() => document.getElementById('fill-h').click());
    await go(link(ammonium, bonds));
    await fill();
    assert.equal(await text('toast-text'), '수소 1개 제거');
    assert.equal(await atoms(app), 4);
    const steps = () => page.evaluate(() => [window.__state.undoStack.length, window.__state.undoLabels.length]);
    const before = await steps();
    await fill();
    assert.equal(await text('toast-text'), '채울 빈 자리가 없습니다');
    assert.deepEqual(await steps(), before);
    await go(link([...ammonium, ['C', 8, 0, 0], ['H', 9, 0, 0], ['H', 8, 1, 0], ['H', 8, 0, 1]], [...bonds, [5, 6, 1], [5, 7, 1], [5, 8, 1]]));
    await fill();
    assert.equal(await text('toast-text'), '수소 1개 추가 · 1개 제거');
    await page.click('#undo');
    assert.equal(await atoms(app), 9);
  });

  await scenario('서버가 답을 주지 않아도 앱과 카탈로그가 열린다', { external: { 'supabase.co': 'hang' } }, async ({ page, text }) => {
    await page.goto(`${base}#g=abcdefghij`);
    await page.click('#catalog-open'); // 단축 링크와 카탈로그가 함께 기다린다.
    await page.waitForFunction(() => document.documentElement.dataset.ready !== undefined && document.querySelector('.catalog-card'), null, { timeout: 15_000 });
    assert.match(await text('catalog-status'), /^local catalogue/);
    assert.match(await text('toast-text'), /공유 구조를 열 수 없습니다/);
    assert.equal(await page.isEnabled('#stage-open'), true);
  });

  await scenario('저장소가 막혀도 쓸 수 있다', {
    init: () => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } }),
  }, async (app) => {
    const { page, go, errors } = app;
    await go();
    await page.click('#theme-toggle');
    await page.click('#level-toggle');
    await useCatalog(app);
    await page.locator('[data-favourite]').first().click();
    await page.click('#catalog-close');
    await page.click('#stage-open');
    await page.click('[data-stage="1-1"]');
    assert.ok(await page.isVisible('#stage-player'));
    assert.deepEqual(errors, []);
  });

  await scenario('WebGL이 없으면 이유를 알린다', {
    init: () => { for (const Canvas of [HTMLCanvasElement, OffscreenCanvas]) Canvas.prototype.getContext = () => null; },
  }, async ({ go, text }) => {
    await go();
    assert.match(await text('start-error'), /WebGL/);
  });

  for (const block of ['vendor/3Dmol-3.0.0.min.js', 'src/app.js', 'src/uff.js']) {
    await scenario(`${block}를 받지 못하면 알린다`, { block }, async ({ go, text }) => {
      await go();
      assert.match(await text('start-error'), /시작하지 못했습니다/);
    });
  }

  const catalog = JSON.parse(readFileSync(path.join(root, 'src/molecules.catalog.json'), 'utf8'));
  const sdf = readFileSync(path.join(repo, 'test/fixtures/aspirin-pubchem3d.sdf'), 'utf8');
  await scenario('카탈로그 서버가 멈춰도 동봉 카탈로그를 쓴다', { external: { 'record/SDF': { body: sdf } } }, async (app) => {
    const { page, go, text, errors } = app;
    await go();
    assert.match(await useCatalog(app), /^local catalogue/);
    const cards = page.locator('.catalog-card');
    await cards.nth(3).locator('[data-favourite]').click();
    assert.equal(await page.locator('.catalog-card .saved').count(), 1);
    for (const k of [0, 1]) await cards.nth(k).locator('[data-compare]').click();
    await page.click('#catalog-compare');
    assert.equal(await page.locator('.catalog-comparison-row').first().locator('span').count(), 2);
    await cards.nth(2).locator('[data-detail]').click();
    await page.click('[data-load]');
    await page.waitForFunction(() => document.getElementById('learning-overview').textContent.startsWith('21개 원자'));
    assert.equal(await text('start-error'), '');
    assert.deepEqual(errors, []);
  });

  const rows = catalog.map((r, k) => ({ id: k + 1, name: r.name, common_name: r.commonName, pubchem_cid: r.pubchemCid, molecular_formula: r.molecularFormula, category: r.category, source_url: r.sourceUrl }));
  await scenario('행 번호로 저장한 옛 즐겨찾기를 옮긴다', { external: { molecule_catalog: { json: rows } } }, async (app) => {
    const { page, go } = app;
    await go();
    await page.evaluate(() => localStorage.setItem('mol-craft:catalog-favorites', '[1,3]'));
    await go();
    assert.match(await useCatalog(app), /^Supabase/);
    const stored = await page.evaluate(() => ['mol-craft:catalog-favorite-cids', 'mol-craft:catalog-favorites'].map((key) => localStorage.getItem(key)));
    assert.deepEqual(stored, [JSON.stringify([catalog[0].pubchemCid, catalog[2].pubchemCid]), null]);
  });

  // 서버를 끄므로 마지막에 둔다.
  await scenario('한 번 방문한 뒤에는 오프라인에서도 열린다', { serviceWorkers: 'allow' }, async (app) => {
    const { page, go, text } = app;
    await go();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    server.closeAllConnections();
    server.close();
    await page.reload();
    await page.waitForFunction(() => document.documentElement.dataset.ready !== undefined || document.getElementById('start-error'));
    assert.equal(await text('start-error'), '');
    await useCatalog(app);
    await page.click('#catalog-close');
    await page.click('#stage-open');
    await page.click('[data-stage="1-1"]');
    assert.ok(await page.isVisible('#stage-player'));
    await page.goto(`${base}about.html`);
    assert.match(await page.textContent('h1'), /개인정보 안내/);
  });

  await browser.close();
  server.close();
})().catch((error) => { console.error(error); process.exit(1); });
