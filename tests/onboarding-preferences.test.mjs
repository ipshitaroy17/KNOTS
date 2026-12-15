import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

const state = {
  fail: false,
  user: { uid: 'test-learner' },
  revalidated: [],
  writes: [],
  profile: { onboarding_preferences: { answers: {} } },
};
globalThis.onboardingFixture = state;
const stub = source => ({ url: 'data:text/javascript,' + encodeURIComponent(source), shortCircuit: true });
const hooks = registerHooks({
  resolve(specifier, context, next) {
    const mocks = {
      'next/cache': 'export const revalidatePath = path => globalThis.onboardingFixture.revalidated.push(path);',
      '@/lib/firebase/admin': 'export const getOptionalFirebaseAdminApp = () => ({});',
      '@/lib/firebase/session': 'export const getCurrentFirebaseUser = async () => globalThis.onboardingFixture.user; export const getOrCreateFirebaseUserProfile = async () => globalThis.onboardingFixture.profile;',
      'firebase-admin/firestore': `export const getFirestore = () => ({
        collection: name => ({ doc: id => ({ update: async fields => {
          const state = globalThis.onboardingFixture;
          if (state.fail) throw new Error('Write failed');
          state.writes.push({ name, id, fields });
        } }) })
      });`,
    };
    if (mocks[specifier]) return stub(mocks[specifier]);
    if (specifier.startsWith('@/')) return next(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    return next(specifier, context);
  },
});
const { completeOnboardingAction, saveOnboardingStepAction } = await import('../src/app/onboarding/actions.ts');
hooks.deregister();

test('completion replaces the preference map and saves canonical choices and explicit clears', async () => {
  const answers = {
    experience_level: { value: 'intermediate', label: 'Old label' },
    learning_style: { skipped: true, value: 'video', label: 'Old style' },
    interests: { values: ['bags'], labels: ['Old interest'] },
  };
  assert.deepEqual(await completeOnboardingAction({ answers }), { success: true });
  const [{ name, id, fields }] = state.writes;
  assert.equal(name, 'users');
  assert.equal(id, 'test-learner');
  assert.equal(fields.experience_level, 'intermediate');
  assert.deepEqual(fields.onboarding_preferences.answers.learning_style, { skipped: true });
  assert.deepEqual(fields.onboarding_preferences.answers.interests, { values: ['bags'], labels: ['Bags'] });
  assert.deepEqual(state.revalidated, ['/dashboard', '/settings', '/onboarding']);

  assert.deepEqual(await completeOnboardingAction({ answers: {
    ...answers, learning_style: { value: 'written' }, interests: { skipped: true },
  } }), { success: true });
  assert.deepEqual(state.writes[1].fields.onboarding_preferences.answers.interests, { skipped: true });
  assert.deepEqual(state.writes[1].fields.onboarding_preferences.answers.learning_style,
    { value: 'written', label: 'Reading written instructions' });
});

test('per-step onboarding replaces its answer and failed writes never report success', async () => {
  assert.equal((await saveOnboardingStepAction({ step: 4, skipped: true })).success, true);
  assert.deepEqual(state.writes.at(-1).fields['onboarding_preferences.answers.interests'], { skipped: true });
  const before = state.revalidated.length;
  state.fail = true;
  assert.equal((await saveOnboardingStepAction({ step: 4, answer: ['flowers'] })).success, false);
  assert.equal((await completeOnboardingAction({ answers: { experience_level: { value: 'beginner' } } })).success, false);
  assert.equal(state.revalidated.length, before);
});
