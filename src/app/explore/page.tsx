import { connection } from 'next/server';
import ExploreFilters from '@/components/catalogue/ExploreFilters';
import VideoDiscovery from '@/components/tutorial/VideoDiscovery';
import { sanitizeCategoryFilter, sanitizeDifficultyFilter } from '@/lib/catalogue/categories';
import { discoverVideoQuery } from '@/lib/catalogue/discover-search';

export const instant = false;

interface ExplorePageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function ExplorePage({ searchParams }: ExplorePageProps) {
  await connection();
  const resolvedParams = await searchParams;

  const rawSearch = typeof resolvedParams.q === 'string' ? resolvedParams.q : undefined;
  const rawCategory = typeof resolvedParams.category === 'string' ? resolvedParams.category : undefined;
  const rawDifficulty = typeof resolvedParams.difficulty === 'string' ? resolvedParams.difficulty : undefined;

  const category = sanitizeCategoryFilter(rawCategory);
  const difficulty = sanitizeDifficultyFilter(rawDifficulty);
  const videoQuery = discoverVideoQuery(rawSearch, category, difficulty);

  return (
    <div className="w-full">
      {/* ── Page Header ── */}
      <div className="mb-6">
        <h1 className="dsp text-3xl sm:text-5xl text-ink leading-tight mt-1">
          Discover crochet videos
        </h1>
      </div>

      {/* ── Filter Controls ── */}
      <ExploreFilters />

      <VideoDiscovery key={videoQuery} query={videoQuery} />
    </div>
  );
}
