import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === './categories' && context.parentURL?.endsWith('discover-search.ts')) return next('./categories.ts', context);
    return next(specifier, context);
  },
});
const { discoverVideoQuery, matchesCatalogueSearch } = await import('../src/lib/catalogue/discover-search.ts');
const { matchStarterVideos } = await import('../src/lib/youtube/discovery.ts');
const { isPlaybackPause, parsePlaybackEvent, preferVideoResume, shouldCheckpoint, shouldWriteVideoCheckpoint } = await import('../src/lib/youtube/playback.ts');
hooks.deregister();

test('Discover category and difficulty affect video search with and without typed text', () => {
  assert.equal(discoverVideoQuery('', 'flowers'), 'flowers');
  assert.equal(discoverVideoQuery('lily', 'flowers', 'beginner'), 'lily flowers beginner');
  assert.equal(discoverVideoQuery('flower bouquet', 'flowers'), 'flower bouquet');
  assert.equal(discoverVideoQuery('A'.repeat(80), 'amigurumi', 'easy').length, 80);
  assert.equal(discoverVideoQuery('', 'unknown', 'all'), '');
  assert.equal(matchStarterVideos('lily flowers beginner').length, 2);
  assert.equal(matchStarterVideos('bags').length, 0);
  const project = { title: 'Sweet Blossom Crochet Flower', description: null, category: 'flowers', skills: [] };
  assert.equal(matchesCatalogueSearch(project, 'crochet flowers pattern'), true);
  assert.equal(matchesCatalogueSearch(project, 'tulip'), false);
});

const checkpoint = { id: 'h1iXqDpZNo4', seconds: 42, duration: 90, finished: false, observedAt: 200 };
test('resume history stores only the personal bookmark fields and bounds playback offsets', () => {
  assert.deepEqual(parsePlaybackEvent({ ...checkpoint, seconds: 1000, uid: 'second-user', title: 'A title' }),
    { id: checkpoint.id, seconds: 90, finished: false, observedAt: 200 });
  assert.equal(parsePlaybackEvent({ ...checkpoint, id: 'not-a-valid/path' }), null);
  assert.equal(parsePlaybackEvent({ ...checkpoint, seconds: -1 }), null);
});
test('watch checkpoints skip duplicates and reject out-of-order writes, but save finish and rewind', () => {
  assert.equal(shouldCheckpoint(undefined, checkpoint), true);
  assert.equal(shouldCheckpoint(checkpoint, { ...checkpoint, seconds: 43 }), false);
  assert.equal(shouldCheckpoint(checkpoint, { ...checkpoint, seconds: 43 }, 'pause'), true);
  assert.equal(shouldCheckpoint(checkpoint, { ...checkpoint, seconds: 3 }), true);
  assert.equal(shouldWriteVideoCheckpoint(checkpoint, { ...checkpoint, observedAt: 199, seconds: 2 }), false);
  assert.equal(shouldWriteVideoCheckpoint(checkpoint, { ...checkpoint, observedAt: 201, finished: true }), true);
  assert.equal(shouldWriteVideoCheckpoint(checkpoint, { ...checkpoint, observedAt: 201, seconds: 43 }), true);
});
test('pause help requires active playback and excludes initial load, buffering, jumps, and the final frame', () => {
  const sample = { seconds: 43, duration: 90, finished: false };
  assert.equal(isPlaybackPause(1, sample, checkpoint), true);
  assert.equal(isPlaybackPause(-1, sample, undefined), false);
  assert.equal(isPlaybackPause(3, sample, checkpoint), false);
  assert.equal(isPlaybackPause(2, sample, checkpoint), false);
  assert.equal(isPlaybackPause(1, { ...sample, seconds: 72 }, checkpoint), false);
  assert.equal(isPlaybackPause(1, { ...sample, seconds: 89 }, { ...checkpoint, seconds: 88 }), false);
});
test('dashboard chooses the most recent unfinished activity and never overwrites a newer guided step', () => {
  assert.equal(preferVideoResume(checkpoint, null), true);
  assert.equal(preferVideoResume(checkpoint, { finished: false, updatedAt: 299 }), false);
  assert.equal(preferVideoResume(checkpoint, { finished: false, updatedAt: 199 }), true);
  assert.equal(preferVideoResume({ ...checkpoint, finished: true }, null), false);
});

test('history API accepts a same-origin signed-in learner, ignores supplied UID, and rejects other writes', async () => {
  let session = null;
  const writes = [];
  globalThis.knotsWatchTest = { writes, session: () => session };
  const stub = source => ({ url: 'data:text/javascript,' + encodeURIComponent(source), shortCircuit: true });
  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (specifier === '@/lib/firebase/session') return stub('export const getCurrentFirebaseUser=async()=>globalThis.knotsWatchTest.session();');
      if (specifier === '@/lib/youtube/history') return stub('export const writeVideoHistory=async(...args)=>{globalThis.knotsWatchTest.writes.push(args);return true;};');
      if (specifier === 'next/cache') return stub('export const revalidatePath=()=>{};');
      if (specifier.startsWith('@/')) return next(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
      return next(specifier, context);
    },
  });
  try {
    const { POST } = await import('../src/app/api/videos/history/route.ts');
    const request = (body, origin = 'https://knots.test') => new Request('https://knots.test/api/videos/history', {
      method: 'POST', body: JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', 'Origin': origin, 'Host': 'knots.test' },
    });
    const video = { ...checkpoint, observedAt: Date.now(), uid: 'wrong-learner' };
    assert.equal((await POST(request(video))).status, 401);
    session = { uid: 'right-learner' };
    assert.equal((await POST(request(video, 'https://another.test'))).status, 403);
    assert.equal((await POST(request({ ...video, id: '../bad' }))).status, 400);
    assert.equal((await POST(request(video))).status, 204);
    assert.deepEqual(writes, [['right-learner', { id: video.id, seconds: 42, finished: false, observedAt: video.observedAt }]]);
  } finally {
    hook.deregister();
    delete globalThis.knotsWatchTest;
  }
});
