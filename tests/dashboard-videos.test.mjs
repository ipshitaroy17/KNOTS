import assert from 'node:assert/strict';
import test from 'node:test';
import { dashboardVideoTopics } from '../src/lib/youtube/recommendations.ts';

const single = (value) => ({ value, label: 'Unused saved label' });
const prefs = (answers) => ({ version: 1, current_step: 8, answers, updated_at: '' });
const interests = (...values) => ({ values, labels: values.map(() => 'Unused saved label') });

test('beginner flower videos reflect interests and a short session', () => {
  const result = dashboardVideoTopics(prefs({
    experience_level: single('beginner'), interests: interests('flowers'),
    session_time: single('10-20'), learning_style: single('video'),
  }), 'advanced');
  assert.equal(result.personalised, true);
  assert.equal(result.videosFirst, true);
  assert.deepEqual(result.topics.map(({ label, query }) => [label, query]), [['Flowers', 'quick beginner flowers']]);
});

test('switching interests, skill and learning style produces different recommendations', () => {
  const result = dashboardVideoTopics(prefs({
    experience_level: single('advanced'), interests: interests('amigurumi', 'bags'),
    learning_style: single('written'),
  }));
  assert.equal(result.videosFirst, false);
  assert.deepEqual(result.topics.map(({ query }) => query), [
    'advanced amigurumi plushies with written pattern', 'advanced bag patterns with written pattern',
  ]);
});

test('an explicit skip takes priority over stale fields in a legacy merged answer', () => {
  const result = dashboardVideoTopics(prefs({
    experience_level: single('intermediate'),
    interests: { ...interests('flowers'), skipped: true },
    learning_style: { ...single('written'), skipped: true },
  }));
  assert.deepEqual(result.topics.map(({ query }) => query), ['intermediate stitches and techniques']);
});

test('goals and hurdles appear even when many interests were selected', () => {
  const result = dashboardVideoTopics(prefs({
    primary_goal: single('finish-first-project'), biggest_hurdle: single('counting'),
    interests: interests('bags', 'bags', 'flowers', 'clothes', 'keychains', 'home-decor', 'gifts'),
  }));
  assert.deepEqual(result.topics.slice(0, 2).map(({ label }) => label), ['First project', 'Count stitches']);
  assert.equal(result.topics.length, 6);
  assert.equal(result.topics.filter(({ label }) => label === 'Bags').length, 1);
});

test('missing, skipped and unknown values do not create misleading personalisation', () => {
  assert.equal(dashboardVideoTopics(null).personalised, false);
  const result = dashboardVideoTopics(prefs({
    interests: interests('unknown', 'constructor'), primary_goal: single('toString'),
    biggest_hurdle: { skipped: true }, learning_style: { skipped: true },
  }));
  assert.equal(result.personalised, false);
  assert.equal(result.topics[0].query, 'granny square');
  assert.equal(dashboardVideoTopics(null, 'intermediate').topics[0].query, 'intermediate stitches and techniques');
});
