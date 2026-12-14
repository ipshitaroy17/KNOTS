import Link from 'next/link';
import { chapterTime } from '@/lib/youtube/discovery';
import { readVideoHistory } from '@/lib/youtube/history';

export default async function WatchHistory({ uid, after }: { uid: string; after?: string }) {
  const { videos, next, error } = await readVideoHistory(uid, after);
  return <section aria-labelledby="watch-history" className="space-y-4">
    <h2 id="watch-history" className="dsp text-2xl">Watch history</h2>
    {error ? <p className="text-sm">Couldn’t load your watch history right now.</p> : !videos.length
      ? <p className="text-sm">Videos you play inside KNOTS will appear here. <Link href="/explore" className="underline">Find a video</Link></p>
      : <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {videos.map(video => <li key={video.id}>
            <Link href={`/my-projects/videos/${video.id}`} prefetch={false} className="c block h-full overflow-hidden bg-card hover:bg-pink">
              {/* eslint-disable-next-line @next/next/no-img-element -- use YouTube's thumbnail without proxying it */}
              <img alt="" src={`https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`} loading="lazy"
                className="aspect-video w-full object-contain bg-lilac" width={320} height={180} />
              <div className="space-y-1 p-3">
                <p className="font-display font-bold">{video.title}</p>
                <p className="text-xs text-ink/75">{video.channel ? `${video.channel} · ` : ''}{video.finished ? 'Watched · Replay' : `Resume at ${chapterTime(video.seconds)}`}</p>
              </div>
            </Link>
          </li>)}
        </ul>}
    <div className="flex gap-2">
      {after && <Link href="/my-projects#watch-history" className="tb bg-card text-xs">Most recent</Link>}
      {next && <Link href={`/my-projects?videosAfter=${next}#watch-history`} className="tb bg-butter text-xs">Older videos →</Link>}
    </div>
  </section>;
}
