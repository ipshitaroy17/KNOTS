import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { connection } from 'next/server';
import RememberedVideo from '@/components/tutorial/RememberedVideo';
import { getCurrentFirebaseUser } from '@/lib/firebase/session';
import { chapterTime } from '@/lib/youtube/discovery';
import { readWatchedVideo } from '@/lib/youtube/history';

export const instant = false;

export default async function LibraryVideo({ params }: { params: Promise<{ videoId: string }> }) {
  await connection();
  const user = await getCurrentFirebaseUser();
  if (!user) redirect('/login?redirect=/my-projects');
  const { videoId } = await params;
  const video = await readWatchedVideo(user.uid, videoId);
  if (!video) notFound();
  const startAt = video.finished ? 0 : video.seconds;
  return <section className="w-full space-y-5 pb-12">
    <Link href="/my-projects#watch-history" className="tb bg-card text-xs">← My library</Link>
    <h1 className="dsp text-3xl sm:text-4xl">{video.title}</h1>
    {startAt > 0 && <p className="text-sm text-ink/75">Your saved place: {chapterTime(startAt)}. Press Play to continue.</p>}
    <RememberedVideo video={video} startAt={startAt} />
  </section>;
}
