import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { connection } from 'next/server';
import RememberedVideo from '@/components/tutorial/RememberedVideo';
import { getMemberContext } from '@/lib/community/data';
import { loadPublicVideoDetails } from '@/lib/youtube/history';
import { isVideoId } from '@/lib/youtube/playback';

export const instant = false;

export default async function CommunityVideoPage({ params }: { params: Promise<{ videoId: string }> }) {
  await connection();
  if (!await getMemberContext()) redirect('/login?redirect=/community');
  const { videoId } = await params;
  if (!isVideoId(videoId)) notFound();
  const video = await loadPublicVideoDetails(videoId);
  return <div className="mx-auto w-full max-w-3xl space-y-5 pb-12">
    <Link href="/community" className="tb inline-flex bg-card">← Community</Link>
    <h1 className="dsp text-3xl">{video.title}</h1>
    <RememberedVideo video={video} />
  </div>;
}
