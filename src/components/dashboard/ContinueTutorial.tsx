import Link from 'next/link';
import ContinueVideo from './ContinueVideo';
import { readLatestActiveVideo } from '@/lib/youtube/history';
import { preferVideoResume } from '@/lib/youtube/playback';
import { readSavedTutorialPlace } from '@/lib/tutorials/saved-place';

export default async function ContinueTutorial({ userId }: { userId: string }) {
  const [place, video] = await Promise.all([readSavedTutorialPlace(userId), readLatestActiveVideo(userId)]);
  const resumeVideo = video ? <ContinueVideo video={video} /> : null;
  if (resumeVideo && !place) return resumeVideo;

  const resumeTutorial = (
    <section aria-labelledby="continue-tutorial" className="c bg-lilac p-5 sm:p-7">
      <span className="tag bg-card text-xs">
        {place ? place.finished ? 'Tutorial finished' : 'Continue where you left off' : 'Your next make'}
      </span>
      <h2 id="continue-tutorial" className="mt-2 font-display font-bold text-2xl sm:text-3xl text-ink">
        {place?.title ?? 'Ready to start a project?'}
      </h2>
      {place && !place.finished ? (
        <>
          <p className="mt-2 text-sm font-medium text-ink/80">Guided tutorial · Step {place.step} of {place.total}</p>
          <div className="pl mt-2 w-full max-w-md" role="progressbar" aria-label="Guided tutorial position"
            aria-valuemin={0} aria-valuemax={place.total} aria-valuenow={place.step}
            aria-valuetext={`Step ${place.step} of ${place.total}`}>
            <b style={{ width: `${place.step / place.total * 100}%` }} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Link href={place.href} className="bt inline-flex bg-sage text-sm">Resume tutorial →</Link>
          </div>
        </>
      ) : (
        <>
          <p className="mt-2 text-sm font-medium text-ink/80">
            {place ? 'Ready for another make? Find something new to try.' : 'Pick a project with a guided tutorial. Save your place as you go and pick up here next time.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Link href="/explore" className="bt inline-flex bg-sage text-sm">
              {place ? 'Find another project →' : 'Explore projects →'}
            </Link>
            {place
              ? <Link href={place.href} className="bt inline-flex bg-card text-sm">Review tutorial</Link>
              : <a href="#dashboard-videos-title" className="bt inline-flex bg-card text-sm">Watch a crochet video</a>}
          </div>
        </>
      )}
    </section>
  );
  if (!resumeVideo) return resumeTutorial;
  return <div className="grid gap-4 lg:grid-cols-2">
    {preferVideoResume(video, place) ? <>{resumeVideo}{resumeTutorial}</> : <>{resumeTutorial}{resumeVideo}</>}
  </div>;
}
