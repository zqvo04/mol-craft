// 화면 계약 검사: 스테이지와 기본 화면의 배치 일치, 스테이지 버튼 위치, 잠금 없는 지도, 글자 크기, 대비, 동작 줄이기.
// 실행: NODE_PATH=$(npm root -g) node scripts/verify-ui.cjs [스크린샷 폴더]
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..', process.env.SITE ?? '.');
const shots = process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const file = path.join(root, new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html'));
  fs.readFile(file, (error, data) => {
    res.writeHead(error ? 404 : 200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  });
});

// 보이는 글자마다 [대비, 크기]를 잰다. 반투명 면은 조상 순서대로 겹쳐 실제 바탕색을 구한다.
const readText = (scope) => {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const over = (colors) => {
    ctx.clearRect(0, 0, 1, 1);
    for (const c of colors) { ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); }
    return [...ctx.getImageData(0, 0, 1, 1).data];
  };
  const lum = (c) => c.slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const base = getComputedStyle(document.documentElement).backgroundColor;
  return [...document.querySelectorAll(scope)].flatMap((top) => [top, ...top.querySelectorAll('*')]).filter((el) =>
    el.checkVisibility({ visibilityProperty: true }) && !el.closest(':disabled, svg') && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((el) => {
    const layers = [];
    // body의 바탕색은 배경 그림에 가려 보이지 않으므로 뺀다.
    for (let e = el; e && e !== document.body; e = e.parentElement) layers.unshift(getComputedStyle(e).backgroundColor);
    const back = [base, ...layers];
    const [a, b] = [lum(over(back)), lum(over([...back, getComputedStyle(el).color]))].sort((x, y) => y - x);
    return { at: `${el.id || el.className || el.tagName}: ${el.textContent.trim().slice(0, 18)}`, ratio: +((a + 0.05) / (b + 0.05)).toFixed(2), size: parseFloat(getComputedStyle(el).fontSize) };
  });
};

(async () => {
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const open = async (options, run) => {
    const t0 = Date.now();
    const context = await browser.newContext({ viewport: { width: 1440, height: 850 }, serviceWorkers: 'block', ...options });
    await context.route(/^https:/, (route) => route.abort()); // 외부 서버 없이 동봉 카탈로그로 확인한다.
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(url);
    await page.waitForFunction(() => !document.getElementById('stage-open').disabled);
    await run(page);
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`${JSON.stringify(options)} 통과 (${((Date.now() - t0) / 1000).toFixed(1)}초)`);
  };
  // 끝이 있는 움직임이 모두 끝난 뒤에 잰다.
  const settle = (page) => page.waitForFunction(() => document.getAnimations().every((a) => a.effect.getComputedTiming().endTime === Infinity || a.playState !== 'running'));
  const shot = (page, name) => shots && page.screenshot({ path: path.join(shots, `${name}.png`) });
  const readable = async (page, scope, name) => {
    const texts = await page.evaluate(readText, scope);
    assert.ok(texts.length, name);
    assert.deepEqual(texts.filter((t) => t.ratio < 4.5), [], `${name}: 대비 4.5 미만`);
    return texts;
  };

  const headers = [1024, 1440].map((width) => open({ viewport: { width, height: 850 } }, async (page) => {
    for (const mode of ['기초', '심화']) {
      if (mode === '심화') await page.click('#level-toggle');
      const { button, header } = await page.evaluate(() => Object.fromEntries([['button', 'stage-open'], ['header', 'app-header']].map(([k, id]) => [k, document.getElementById(id).getBoundingClientRect().toJSON()])));
      assert.ok(header.right - button.right < 24 && button.top - header.top < 16, `${width}px ${mode}: 스테이지 버튼은 첫 줄 오른쪽 끝에 있어야 한다`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px ${mode}: 가로 넘침`);
      await shot(page, `header-${width}-${mode}`);
    }
  }));

  // 스테이지는 기본 화면과 같은 자리·같은 크기로 겹쳐 놓인다. 단계가 바뀌어도 뷰어는 움직이지 않는다.
  const BASE = ['#app-header', '#toolbar', '#toolhint', '#viewer', 'body > aside'];
  const STAGE = ['#stage-header', '#stage-toolbar', '#stage-toolhint', '#viewer', '#stage-player'];
  const layouts = [1024, 1440].map((width) => open({ viewport: { width, height: 850 } }, async (page) => {
    const boxes = (ids) => page.evaluate((all) => all.map((id) => { const r = document.querySelector(id)?.getBoundingClientRect(); return r ? [r.x, r.y, r.width, r.height] : id; }), ids);
    const same = (now, want, at) => now.forEach((box, i) => assert.ok(Array.isArray(box) && box.every((v, k) => Math.abs(v - want[i][k]) <= 1), `${width}px ${at}: ${STAGE[i]} ${box} ≠ ${want[i]}`));
    const base = await boxes(BASE);
    await page.click('#stage-open');
    await page.click('[data-stage="1-3"]');
    const next = () => page.click('#stage-next');
    const steps = [['설명', next], ['조립 1', async () => {
      await page.evaluate(() => { for (const atom of [0, 1]) document.querySelector(`#stage-atoms [data-atom="${atom}"]`).click(); });
      same(await boxes(STAGE), base, '원자 둘 선택');
      await page.click('[data-op="bond"]'); await next(); await next();
    }], ['조립 2', async () => {
      await page.evaluate(() => { for (const atom of [0, 1]) document.querySelector(`#stage-atoms [data-atom="${atom}"]`).click(); });
      await page.click('[data-op="bond"]'); await page.click('[data-op="bond"]'); await next(); await next();
    }], ['확인 문제', async () => { await page.click('[data-option="0"]'); await next(); }], ['끝', () => {}]];
    for (const [at, run] of steps) { same(await boxes(STAGE), base, at); await run(); }
    await page.click('#stage-leave');
    await page.click('#stage-map-close');
    same(await boxes(BASE), base, '나간 뒤');
    assert.equal(await page.isVisible('#stage-header'), false);
  }));

  const themes = ['light', 'dark'].map((colorScheme) => open({ colorScheme }, async (page) => {
    await page.click('#level-toggle');
    await settle(page);
    await readable(page, '#app-header, #toolbar, #toolhint, #stability', `${colorScheme} 도구`);
    for (const tab of ['analysis', 'learning']) {
      await page.click(`[data-inspector-tab="${tab}"]`);
      await settle(page);
      const texts = await readable(page, 'aside', `${colorScheme} ${tab}`);
      assert.deepEqual(texts.filter((t) => t.size < 13), [], `${tab}: 13px 미만 글자`);
      if (tab === 'learning') assert.deepEqual((await page.$$eval('.learning-card p', (all) => all.map((p) => getComputedStyle(p).fontSize))).filter((s) => parseFloat(s) < 14), [], '학습 노트 본문은 14px 이상');
      assert.ok(await page.evaluate(() => { const a = document.querySelector('aside'); return a.scrollWidth <= a.clientWidth; }), `${tab}: 가로 넘침`);
      await shot(page, `${tab}-${colorScheme}`);
    }
    await page.click('#catalog-open');
    await page.click('.catalog-card-main');
    await settle(page);
    await readable(page, '#catalog-dialog', `${colorScheme} 카탈로그`);
    assert.equal(await page.$$eval('.catalog-card', (all) => all.filter((el) => el.scrollHeight > el.clientHeight + 1).length), 0, '카탈로그 카드 내용이 잘리지 않아야 한다');
    await shot(page, `catalog-${colorScheme}`);
    await page.click('#catalog-close');
    await page.click('#stage-open');
    await settle(page);
    assert.equal(await page.$$eval('.stage-node:not(:disabled)', (all) => all.length), 75, '진행 기록이 없어도 모든 스테이지가 열려 있어야 한다');
    assert.equal(await page.$$eval('.stage-node.next', (all) => all.length), 1);
    await readable(page, '#stage-map', `${colorScheme} 지도`);
    await shot(page, `map-${colorScheme}`);
    await page.click('.stage-world:nth-child(5) summary');
    await page.click('[data-stage="5-3"]');
    await settle(page);
    assert.match(await page.textContent('#stage-title'), /^5-3 /, '중간 스테이지부터 시작할 수 있어야 한다');
    const stageText = async (name) => {
      await settle(page);
      const texts = await readable(page, '#stage-header, #stage-toolbar, #stage-toolhint, #stage-player', `${colorScheme} 스테이지 ${name}`);
      assert.deepEqual(texts.filter((t) => t.size < 13), [], `스테이지 ${name}: 13px 미만 글자`);
      await shot(page, `stage-${colorScheme}-${name}`);
    };
    await stageText('설명');
    await page.click('#stage-next');
    await stageText('조립');
    await page.click('[data-stage-tab="reads"]');
    await stageText('설명 탭');
    await page.click('[data-stage-tab="mission"]');
    await page.click('#stage-body summary');
    await page.click('[data-mode="select"]');
    await page.click('#stage-atoms [data-atom="0"]');
    await stageText('선택');
    await page.click('#stage-next');
    await stageText('결과');
    await page.click('#stage-leave');
    // 닫히는 동안 바로 다시 눌러도 정상 상태로 끝난다.
    for (let i = 0; i < 4; i++) { await page.click('#stage-map-close'); await page.click('#stage-open'); }
    await settle(page);
    assert.deepEqual(await page.$eval('#stage-map', (el) => [el.open, getComputedStyle(el).opacity]), [true, '1']);
    await page.click('#stage-map-close');
    await settle(page);
    assert.equal(await page.isVisible('#stage-map'), false);
  }));

  const calm = open({ reducedMotion: 'reduce' }, async (page) => {
    await page.click('[data-inspector-tab="learning"]');
    await page.click('#stage-open');
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0, '동작 줄이기에서는 움직임이 없어야 한다');
    await page.click('.stage-node.next');
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  });

  const phone = open({ viewport: { width: 390, height: 844 } }, async (page) => {
    const shown = await page.$$eval('.header-group > *', (all) => all.filter((el) => el.checkVisibility()).map((el) => el.id || el.tagName));
    assert.deepEqual(shown, ['STRONG', 'mobile-status', 'level-toggle', 'mobile-more', 'theme-toggle']);
    const middles = await page.$$eval('#mobile-more, #level-toggle, #theme-toggle', (all) => all.map((el) => { const r = el.getBoundingClientRect(); return Math.round(r.top + r.height / 2); }));
    assert.equal(new Set(middles).size, 1, '모바일 헤더 버튼은 한 줄로 맞아야 한다');
    await shot(page, 'phone');
    await page.click('#mobile-inspector-toggle');
    await page.click('[data-inspector-tab="learning"]');
    await settle(page);
    await shot(page, 'phone-learning');
  });

  const results = await Promise.allSettled([...headers, ...layouts, ...themes, calm, phone]);
  await browser.close();
  server.close();
  const failed = results.filter((r) => r.status === 'rejected');
  for (const { reason } of failed) console.error(reason.message);
  if (failed.length) process.exitCode = 1;
  else console.log(`화면 검사 ${results.length}개 통과`);
})();
