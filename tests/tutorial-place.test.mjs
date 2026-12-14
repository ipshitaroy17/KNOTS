import assert from 'node:assert/strict';
import test from 'node:test';
import { parseTutorialPlace, resolveTutorialPlace } from '../src/lib/tutorials/continuation.ts';

const base = { slug: 'practice-square', tutorialKey: 'main', stepId: 'second', finished: false };
const steps = [
  { id: 'third', stepNumber: 8 },
  { id: 'first', stepNumber: 1 },
  { id: 'second', stepNumber: 3 },
];

test('resolves the actual saved step, including non-consecutive step numbers', () => {
  assert.deepEqual(resolveTutorialPlace(base, steps), {
    step: 2, total: 3, finished: false,
    href: '/projects/practice-square/tutorials/main?view=guided&step=2',
  });
});

test('a changed or deleted tutorial does not show fake progress', () => {
  assert.equal(resolveTutorialPlace(base, steps.filter(step => step.id !== base.stepId)), null);
  assert.equal(resolveTutorialPlace(base, []), null);
});

test('only an explicitly finished final step counts as finished', () => {
  assert.equal(resolveTutorialPlace({ ...base, stepId: 'third' }, steps).finished, false);
  assert.equal(resolveTutorialPlace({ ...base, finished: true }, steps).finished, false);
  assert.equal(resolveTutorialPlace({ ...base, stepId: 'third', finished: true }, steps).finished, true);
});

test('invalid routes and malformed save requests are rejected, and a client UID is not used', () => {
  assert.equal(parseTutorialPlace(null), null);
  assert.equal(parseTutorialPlace({ ...base, slug: 'outside/path' }), null);
  assert.equal(parseTutorialPlace({ ...base, finished: 'true' }), null);
  assert.deepEqual(parseTutorialPlace({ ...base, uid: 'other-user' }), base);
});

test('saving and resuming uses the authenticated UID, not one supplied by the browser', async () => {
  const { registerHooks } = await import('node:module');
  const records = new Map();
  let uid = 'learner-a';
  let published = true;
  const refreshed = [];
  function ref(path = '') {
    const nested = (name) => ref(`${path}/${name}`);
    return {
      doc: nested,
      collection: nested,
      set: async (value) => { records.set(path, value); },
      get: async () => ({ data: () => records.get(path) }),
    };
  }
  globalThis.tutorialPlaceTest = { ref, steps, refreshed, uid: () => uid, published: () => published };
  const stub = (source) => ({ url: 'data:text/javascript,' + encodeURIComponent(source), shortCircuit: true });
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === 'firebase-admin/firestore') return stub(`export const getFirestore = () => globalThis.tutorialPlaceTest.ref(); export const FieldValue = { serverTimestamp: () => 'timestamp' };`);
      if (specifier === '@/lib/firebase/admin') return stub('export const getOptionalFirebaseAdminApp = () => ({});');
      if (specifier === '@/lib/firebase/session') return stub('export const getCurrentFirebaseUser = async () => { const uid=globalThis.tutorialPlaceTest.uid(); return uid ? {uid} : null; };');
      if (specifier === 'next/cache') return stub('export const revalidatePath = (path) => globalThis.tutorialPlaceTest.refreshed.push(path);');
      if (specifier === './queries' && context.parentURL?.endsWith('/saved-place.ts')) return stub('export const getVerifiedTutorial = async () => globalThis.tutorialPlaceTest.published() ? { title: "Practice square", steps: globalThis.tutorialPlaceTest.steps } : null;');
      if (specifier.startsWith('@/')) return nextResolve(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
      if (specifier === './continuation') return nextResolve(specifier + '.ts', context);
      return nextResolve(specifier, context);
    },
  });

  try {
    const { saveTutorialPlace } = await import('../src/app/projects/tutorial-place-actions.ts');
    const { readSavedTutorialPlace } = await import('../src/lib/tutorials/saved-place.ts');
    assert.equal((await saveTutorialPlace({ ...base, uid: 'learner-b' })).ok, true);
    assert.deepEqual([...records.keys()], ['/users/learner-a/tutorial_state/latest']);
    assert.deepEqual(refreshed, ['/dashboard']);
    assert.equal((await readSavedTutorialPlace('learner-a')).step, 2);
    assert.equal(await readSavedTutorialPlace('learner-b'), null);
    assert.equal((await saveTutorialPlace({ ...base, finished: true })).ok, false);
    assert.equal((await saveTutorialPlace({ ...base, stepId: 'third', finished: true })).ok, true);
    assert.equal((await readSavedTutorialPlace('learner-a')).finished, true);
    published = false;
    assert.equal(await readSavedTutorialPlace('learner-a'), null);
    assert.equal((await saveTutorialPlace(base)).ok, false);
    uid = '';
    assert.equal((await saveTutorialPlace(base)).ok, false);
  } finally {
    hooks.deregister();
    delete globalThis.tutorialPlaceTest;
  }
});
