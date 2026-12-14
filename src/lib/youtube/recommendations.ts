import type { OnboardingPreferences, SingleAnswer, SkippedAnswer } from '../onboarding/types';

export type VideoTopic = { label: string; query: string; reason: string };

const interests: Record<string, [string, string]> = {
  flowers: ['Flowers', 'flowers'],
  keychains: ['Keychains', 'keychain projects'],
  bags: ['Bags', 'bag patterns'],
  clothes: ['Clothes', 'wearable patterns'],
  amigurumi: ['Amigurumi & plushies', 'amigurumi plushies'],
  'home-decor': ['Home decor', 'home decor projects'],
  accessories: ['Accessories', 'accessory projects'],
  gifts: ['Gifts', 'gift ideas'],
};

const goals: Record<string, [string, string]> = {
  'learn-stitches': ['Basic stitches', 'basic stitches'],
  'finish-first-project': ['First project', 'first project step by step'],
  'make-gifts': ['Handmade gifts', 'small gift projects'],
  'improve-techniques': ['Better technique', 'techniques for neater stitches'],
  'create-patterns': ['Design a pattern', 'how to design your own pattern'],
  'sell-products': ['Projects to sell', 'market prep product ideas'],
};

const hurdles: Record<string, [string, string]> = {
  'written-patterns': ['Read a pattern', 'how to read written patterns and abbreviations'],
  'learning-stitches': ['Learn new stitches', 'stitches step by step'],
  counting: ['Count stitches', 'how to count stitches and rounds'],
  'fixing-mistakes': ['Fix a mistake', 'how to fix common mistakes'],
  'choosing-materials': ['Yarn & hooks', 'how to choose yarn and hook sizes'],
  'not-started': ['Get started', 'how to get started'],
};

function answer(value?: SingleAnswer | SkippedAnswer) {
  return value && !('skipped' in value) ? value.value : '';
}

export function dashboardVideoTopics(preferences: OnboardingPreferences | null, profileLevel?: string | null) {
  const answers = preferences?.answers;
  const savedLevel = answer(answers?.experience_level) || profileLevel;
  const startingOut = answer(answers?.crochet_duration) === 'not-started' || answer(answers?.completed_projects) === 'none';
  const level = savedLevel === 'beginner' || (!savedLevel && startingOut) ? 'beginner'
    : savedLevel === 'intermediate' || savedLevel === 'advanced' ? savedLevel : '';
  const time = answer(answers?.session_time);
  const quickSession = time === '10-20';
  const style = answer(answers?.learning_style);
  const styleQuery = style === 'written' ? ' with written pattern' : style === 'steps' ? ' step by step' : '';
  const topics: VideoTopic[] = [];
  const goalId = answer(answers?.primary_goal);
  const goal = Object.hasOwn(goals, goalId) ? goals[goalId] : undefined;
  if (goal) topics.push({ label: goal[0], query: goal[1], reason: 'Based on your crochet goal.' });

  const interestAnswer = answers?.interests;
  if (interestAnswer && !('skipped' in interestAnswer) && Array.isArray(interestAnswer.values)) {
    for (const id of interestAnswer.values) {
      if (!Object.hasOwn(interests, id)) continue;
      const [label, topic] = interests[id];
      const short = quickSession ? 'quick ' : '';
      const levelPrefix = level ? level + ' ' : '';
      topics.push({ label, query: short + levelPrefix + topic + styleQuery, reason: 'Based on your interests and learning preferences.' });
    }
  }

  const hurdleId = answer(answers?.biggest_hurdle);
  const hurdle = Object.hasOwn(hurdles, hurdleId) ? hurdles[hurdleId] : undefined;
  if (hurdle) {
    // Keep help for the hurdle visible even if many interests were selected.
    topics.splice(goal ? 1 : Math.min(1, topics.length), 0, {
      label: hurdle[0], query: hurdle[1], reason: 'Based on what you said you’d like help with.',
    });
  }
  if (!topics.length && level) {
    const label = level === 'beginner' ? 'First stitches' : level === 'intermediate' ? 'Build your skills' : 'Try a challenge';
    const query = level === 'beginner' ? 'basic stitches for beginners'
      : level === 'intermediate' ? 'intermediate stitches and techniques' : 'advanced stitches and techniques';
    topics.push({ label, query: query + styleQuery, reason: 'Based on your crochet experience.' });
  }
  const personalised = topics.length > 0;
  if (!personalised) topics.push({ label: 'Starter ideas', query: 'granny square', reason: 'Choose your interests to get recommendations that fit you.' });
  return {
    topics: topics.filter((topic, index) => topics.findIndex((item) => item.query === topic.query) === index).slice(0, 6),
    personalised,
    videosFirst: style === 'video' || style === 'combination',
  };
}
