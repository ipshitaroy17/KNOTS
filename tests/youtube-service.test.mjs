import assert from 'node:assert/strict';
import { once } from 'node:events';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { createYouTubeServer } from '../services/youtube/server.mjs';

const hook = registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('@/')) return next(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    return next(specifier, context);
  },
});
const { GET } = await import('../src/app/api/videos/search/route.ts');
hook.deregister();

test('Next proxies only the validated query and Render enforces service authorization over HTTP', async t => {
  const token = 'fixture-service-token';
  const environmentNames = ['YOUTUBE_SEARCH_SERVICE_TOKEN', 'YOUTUBE_SEARCH_SERVICE_URL', 'YOUTUBE_DATA_API_KEY'];
  const original = environmentNames.map(name => [name, process.env[name]]);
  t.after(() => {
    for (const [name, value] of original) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  process.env.YOUTUBE_SEARCH_SERVICE_TOKEN = token;
  process.env.YOUTUBE_DATA_API_KEY = 'fixture-google-key';

  const service = createYouTubeServer().listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => service.close(resolve)));
  await once(service, 'listening');
  const origin = `http://127.0.0.1:${service.address().port}`;
  process.env.YOUTUBE_SEARCH_SERVICE_URL = origin;
  const networkFetch = globalThis.fetch;
  const upstream = t.mock.method(globalThis, 'fetch', async (input, options) => {
    const url = new URL(input);
    if (url.origin === origin) return networkFetch(input, options);
    assert.equal(url.hostname, 'www.googleapis.com');
    assert.equal(url.searchParams.get('q'), 'service daisy crochet tutorial');
    assert.equal(url.searchParams.get('pageToken'), 'PAGE_1');
    assert.deepEqual(Object.keys(options.headers), ['x-goog-api-key']);
    assert.equal(options.headers['x-goog-api-key'], 'fixture-google-key');
    return Response.json({ items: [{ id: { videoId: 'h1iXqDpZNo4' }, snippet: { title: 'Daisy', channelTitle: 'Maker' } }] });
  });

  assert.deepEqual(await (await networkFetch(`${origin}/healthz`)).json(), { ok: true });
  assert.equal((await networkFetch(`${origin}/search?q=lily`)).status, 401);
  assert.equal((await networkFetch(`${origin}/search?q=lily`, { headers: { Authorization: 'Bearer wrong' } })).status, 401);
  assert.equal((await networkFetch(`${origin}/search?q=x`, { headers: { Authorization: `Bearer ${token}` } })).status, 400);
  assert.equal((await networkFetch(`${origin}/search`, { method: 'POST' })).status, 405);
  assert.equal((await networkFetch(`${origin}/auth/session`)).status, 404);

  const response = await GET(new Request('https://knots.test/api/videos/search?q=Service+Daisy&page=PAGE_1&uid=ignored', {
    headers: { Cookie: '__session=fixture-cookie', Authorization: 'Bearer browser-token', Origin: 'https://knots.test' },
  }));
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(await response.json(), { videos: [{ id: 'h1iXqDpZNo4', title: 'Daisy', channel: 'Maker', chapters: [] }], source: 'youtube', nextPageToken: null });
  const [bridgeUrl, bridgeOptions] = upstream.mock.calls[0].arguments;
  assert.equal(bridgeUrl.href, `${origin}/search?q=service+daisy&page=PAGE_1`);
  assert.deepEqual(bridgeOptions.headers, { Authorization: `Bearer ${token}` });
  assert.equal(bridgeOptions.redirect, 'error');

  process.env.YOUTUBE_SEARCH_SERVICE_TOKEN = 'mismatched';
  const fallback = await (await GET(new Request('https://knots.test/api/videos/search?q=lily'))).json();
  assert.equal(fallback.reason, 'unavailable');
  assert.equal(fallback.videos.length, 2);
  assert.equal(upstream.mock.callCount(), 3);
  delete process.env.YOUTUBE_DATA_API_KEY;
  assert.equal((await networkFetch(`${origin}/healthz`)).status, 503);
});
