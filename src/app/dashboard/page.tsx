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

  const preferences = profile?.onboarding_preferences ?? null;
  const { topics, personalised } = dashboardVideoTopics(preferences, profile?.experience_level);

  return (
    <div className="w-full flex flex-col gap-8 pb-12">
      {/* ── Welcome & Search Section ── */}
      <section className="flex flex-col gap-4">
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

    </div>
  );
}
