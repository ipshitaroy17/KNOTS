import {
  getCurrentFirebaseUser,
  getOrCreateFirebaseUserProfile,
} from '@/lib/firebase/session';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import Link from 'next/link';
import ContinueTutorial from '@/components/dashboard/ContinueTutorial';
import DashboardVideos from '@/components/dashboard/DashboardVideos';
import { dashboardVideoTopics } from '@/lib/youtube/recommendations';

export const instant = false;

export default async function DashboardPage() {
  await connection();
  const user = await getCurrentFirebaseUser();

  if (!user) {
    redirect('/login?redirect=/dashboard');
  }

  const profile = await getOrCreateFirebaseUserProfile(user.uid, {
    displayName: typeof user.name === 'string' ? user.name : null,
    email: user.email ?? null,
  });

  if (profile && !profile.onboarding_completed) {
    redirect('/onboarding');
  }

  const displayName =
    profile?.display_name ||
    (typeof user.name === 'string' ? user.name : null) ||
    user.email?.split('@')[0] ||
    'Crochet Learner';

  const memberSince = user.auth_time
    ? new Date(user.auth_time * 1000).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      })
    : null;

  const preferences = profile?.onboarding_preferences ?? null;
  const answers = preferences?.answers || {};
  const { topics, personalised } = dashboardVideoTopics(preferences, profile?.experience_level);

  // 1. Experience Level
  let experienceLabel = 'Not specified';
  if (answers.experience_level && !('skipped' in answers.experience_level)) {
    experienceLabel = answers.experience_level.label;
  } else if (profile?.experience_level === 'beginner') experienceLabel = 'Complete beginner';
  else if (profile?.experience_level === 'intermediate') experienceLabel = 'Intermediate';
  else if (profile?.experience_level === 'advanced') experienceLabel = 'Experienced';

  // 2. Interests
  let interestsLabel = 'Not specified';
  if (answers.interests) {
    if ('skipped' in answers.interests) {
      interestsLabel = 'Skipped for now';
    } else {
      const multi = answers.interests;
      interestsLabel = multi.labels && multi.labels.length > 0 ? multi.labels.join(', ') : 'None selected';
    }
  }

  // 3. Preferred Learning Mode
  let learningModeLabel = 'Not specified';
  if (answers.learning_style) {
    if ('skipped' in answers.learning_style) {
      learningModeLabel = 'Skipped for now';
    } else {
      const single = answers.learning_style;
      learningModeLabel = single.label || 'Not specified';
    }
  }

  return (
    <div className="w-full flex flex-col gap-8 pb-12">
      {/* ── Welcome & Search Section ── */}
      <section className="flex flex-col gap-4">
        <span className="tag bg-butter text-xs self-start">Welcome back</span>
        <h1 className="dsp text-3xl sm:text-5xl text-ink leading-tight">
          Welcome, {displayName}!
        </h1>
        <form action="/explore" method="GET" className="relative w-full">
          <input
            name="q"
            className="in"
            type="search"
            placeholder="Search flowers, bunnies, bags..."
            aria-label="Search projects"
          />
        </form>
        <div className="flex gap-2.5 flex-wrap">
          {[
            ['Flowers', 'bg-pink', 'flowers'],
            ['Keychains', 'bg-butter', 'keychains'],
            ['Bags', 'bg-lilac', 'bags'],
            ['Amigurumi', 'bg-sage', 'amigurumi'],
            ['Home decor', 'bg-butter', 'home-decor'],
          ].map(([label, bg, cat]) => (
            <Link
              key={label}
              href={`/explore?category=${cat}`}
              className={`tb text-xs ${bg}`}
            >
              {label}
            </Link>
          ))}
        </div>
      </section>

      <ContinueTutorial userId={user.uid} />

      <DashboardVideos topics={topics} personalised={personalised} />

      {/* ── Your Learning Preferences Card ── */}
      <section className="c bg-card p-6 sm:p-8 flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display font-bold text-2xl text-ink">
            Your learning preferences
          </h2>
          <Link
            href="/onboarding?edit=true"
            className="tb text-xs self-start sm:self-auto bg-card"
          >
            Edit preferences
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="c bg-sage p-4 flex flex-col gap-1">
            <p className="font-display font-bold text-xs uppercase text-ink/70">
              Skill level
            </p>
            <p className="font-display font-bold text-lg text-ink">
              {experienceLabel}
            </p>
          </div>

          <div className="c bg-butter p-4 flex flex-col gap-1">
            <p className="font-display font-bold text-xs uppercase text-ink/70">
              Learning style
            </p>
            <p className="font-display font-bold text-lg text-ink">
              {learningModeLabel}
            </p>
          </div>

          <div className="c bg-lilac p-4 flex flex-col gap-1">
            <p className="font-display font-bold text-xs uppercase text-ink/70">
              Interested in
            </p>
            <p className="font-display font-bold text-base text-ink line-clamp-2">
              {interestsLabel}
            </p>
          </div>
        </div>
      </section>

      {/* ── Account Details Card ── */}
      <section className="c bg-card p-6 sm:p-8 flex flex-col gap-6">
        <h2 className="font-display font-bold text-2xl text-ink">
          Account details
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="c bg-card p-4 flex flex-col gap-1">
            <p className="font-display font-bold text-xs uppercase text-ink/70">
              Display name
            </p>
            <p className="font-display font-bold text-lg text-ink">
              {displayName}
            </p>
          </div>

          <div className="c bg-card p-4 flex flex-col gap-1">
            <p className="font-display font-bold text-xs uppercase text-ink/70">
              Member since
            </p>
            <p className="font-display font-bold text-lg text-ink">
              {memberSince || 'Recently joined'}
            </p>
          </div>

          <div className="c bg-sage p-4 flex flex-col gap-1">
            <p className="font-display font-bold text-xs uppercase text-ink/70">
              Account status
            </p>
            <p className="font-display font-bold text-lg text-ink">
              Active Member
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
