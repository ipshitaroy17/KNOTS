import Link from 'next/link';
import { chapterTime } from '@/lib/youtube/discovery';
import type { VideoCheckpoint } from '@/lib/youtube/playback';

export default function ContinueVideo({ video }: { video: VideoCheckpoint }) {
  return <section aria-labelledby="continue-video" className="c bg-lilac p-5 sm:p-7">
    <span className="tag bg-card text-xs">Continue watching</span>
    <h2 id="continue-video" className="mt-2 font-display font-bold text-2xl sm:text-3xl">{video.title}</h2>
    <p className="mt-2 text-sm text-ink/80">YouTube video · Saved at {chapterTime(video.seconds)}</p>
    <div className="mt-4 flex flex-wrap gap-2.5">
      <Link href={`/my-projects/videos/${video.id}`} prefetch={false} className="bt inline-flex bg-sage text-sm">Resume video →</Link>
    </div>
  </section>;
}
