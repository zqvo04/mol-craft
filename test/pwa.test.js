import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('..', import.meta.url);
const source = (relative) => readFile(new URL(relative, root), 'utf8');

test('설치형 모바일 웹의 매니페스트·오프라인 화면·서비스 워커 계약이 존재한다', async () => {
  const [manifest, worker, offline, html] = await Promise.all([
    source('manifest.webmanifest'), source('service-worker.js'), source('offline.html'), source('index.html'),
  ]);
  const data = JSON.parse(manifest);
  assert.equal(data.display, 'standalone');
  assert.equal(data.lang, 'ko');
  assert.ok(data.icons.some((icon) => icon.src === 'icons/mol-craft-icon.svg'));
  assert.match(worker, /const APP_SHELL/);
  assert.match(worker, /offline\.html/);
  assert.match(worker, /self\.addEventListener\('fetch'/);
  assert.match(offline, /다시 시도/);
  assert.match(html, /rel="manifest" href="manifest\.webmanifest"/);
});

test('첫 화면에 필요한 파일이 모두 사전 캐시에 있다', async () => {
  const [html, worker] = await Promise.all([source('index.html'), source('service-worker.js')]);
  const shell = new Set([...worker.matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]));
  const needed = new Set(['src/molecules.catalog.json']);
  for (const [, file] of html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="([^"]+)"/g)) needed.add(file);
  for (const file of needed) { // 순회 중 추가한 파일도 이어서 읽는다.
    if (!file.startsWith('src/') || !file.endsWith('.js')) continue;
    for (const [, dep] of (await source(file)).matchAll(/\bfrom '(\.[^']+)'/g)) {
      needed.add(new URL(dep, `http://x/${file}`).pathname.slice(1));
    }
  }
  assert.deepEqual([...needed].filter((file) => !shell.has(file)), []);
  await Promise.all([...shell].map((file) => readFile(new URL(file, root)))); // 하나라도 없으면 설치 전체가 실패한다.
});

test('콘텐츠 보안 정책이 같은 출처의 스크립트만 허용하고 인라인 스크립트가 없다', async () => {
  const html = await source('index.html');
  const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1] ?? '';
  assert.match(csp, /script-src 'self';/);
  assert.match(csp, /object-src 'none'/);
  const { SUPABASE } = await import('../src/config.js');
  assert.ok(csp.includes(SUPABASE.url), 'config.js의 서버 주소가 connect-src에 있어야 한다');
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/);
  assert.doesNotMatch(html, /\son\w+="/);
});

test('서비스 워커는 HTTP 캐시에 남은 옛 모듈을 새 배포와 섞지 않는다', async () => {
  const handlers = {};
  const requests = [];
  const cache = { addAll: async (list) => { requests.push(...list); }, put: async () => {} };
  const self = { addEventListener: (type, run) => { handlers[type] = run; }, skipWaiting() {}, location: { origin: 'https://site.test' } };
  class Request { constructor(url, init) { Object.assign(this, { url, ...init }); } }
  const fetch = async (request, init) => { requests.push({ url: request.url, ...init }); return { ok: false }; };
  new Function('self', 'caches', 'fetch', 'Request', await source('service-worker.js'))(self, { open: async () => cache, match: async () => null }, fetch, Request);
  let done;
  handlers.install({ waitUntil: (p) => { done = p; } });
  await done;
  for (const [url, mode] of [['https://site.test/src/app.js', 'cors'], ['https://site.test/', 'navigate']]) {
    handlers.fetch({ request: { url, mode, method: 'GET' }, respondWith: (p) => { done = p; } });
    await done;
  }
  assert.ok(requests.length > 40);
  assert.deepEqual(requests.filter((r) => r.cache !== 'no-cache'), []);
});
