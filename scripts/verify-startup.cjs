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

  // external: 외부 요청에 답할 내용 { 주소 일부: 응답 }. 적지 않은 외부 요청은 모두 끊는다.
  const open = async ({ init, external = {}, serviceWorkers = 'block', block } = {}) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers });
    if (init) await context.addInitScript(init);
    await context.route(/^https:/, (route) => {
      const hit = Object.entries(external).find(([part]) => route.request().url().includes(part));
      return hit ? route.fulfill({ ...hit[1], headers: cors }) : route.abort();
    });
    if (block) await context.route(`**/${block}`, (route) => route.abort());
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

  const broken = { '미지원 원소': link([['Fe', 0, 0, 0]]), '없는 원자와의 결합': link([['C', 0, 0, 0]], [[0, 9, 1]]), '잘못된 좌표': link([['C', null, 'x', 0]]), '없는 단축 링크': '#g=abcdefghij' };
  for (const [name, hash] of Object.entries(broken)) {
    await scenario(`손상된 링크(${name})는 알리고 작업을 지킨다`, {}, async ({ page, go, text, errors }) => {
      await go(hash); // 첫 방문: 기본 분자의 '완성' 알림에 덮이지 않아야 한다.
      assert.match(await text('toast-text'), /공유 구조를 열 수 없습니다/);
      await go(link([['O', 0, 0, 0], ['O', 1.4, 0, 0]], [[0, 1, 1]]));
      await page.waitForTimeout(600); // 자동 저장(400 ms)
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
