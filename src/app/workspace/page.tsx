import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getCurrentFirebaseUser } from '@/lib/firebase/session';
import { findTutorialForVideo } from '@/lib/tutorials/queries';
import { loadPublicVideoDetails, readWatchedVideo } from '@/lib/youtube/history';
import { readMainWorkspaceVideo, readVideoNotes } from '@/lib/workspace/videos';
import { syncedSteps } from '@/lib/workspace/video-steps';
import VideoWorkspace from '@/components/workspace/VideoWorkspace';
import WorkspaceMaterials from '@/components/workspace/WorkspaceMaterials';

export const instant = false;

export default async function WorkspacePage() {
  await connection();
  const user = await getCurrentFirebaseUser();
  if (!user) redirect('/login?redirect=/workspace');
  const pin = await readMainWorkspaceVideo(user.uid).catch(() => 'unavailable' as const);

  if (!pin || pin === 'unavailable') return <section className="c bg-lilac space-y-4 p-6">
    <h1 className="dsp text-3xl">Your video workspace</h1>
    <p className="text-sm">{pin === 'unavailable' ? 'Couldn’t load your workspace. Try refreshing.' : 'Pick the tutorial you want to follow. Open a crochet video and choose “Set as main workspace video.”'}</p>
    <Link href="/explore" className="bt bg-sage inline-flex">Find a video →</Link>
  </section>;

  const [watched, video, candidate, notes] = await Promise.all([
    readWatchedVideo(user.uid, pin.id), loadPublicVideoDetails(pin.id),
    findTutorialForVideo(pin.id, pin.tutorial),
    readVideoNotes(user.uid, pin.id).catch(() => []),
  ]);
  const verified = candidate?.tutorial;
  const steps = syncedSteps(verified?.steps ?? [], video.chapters);
  return <div className="pb-12">
    <VideoWorkspace key={pin.id} video={video} steps={steps}
      writtenSteps={Boolean(verified?.steps?.length)} noteItems={notes}
      tutorial={verified ? candidate?.ref : undefined} startAt={watched && !watched.finished ? watched.seconds : 0} />
    <WorkspaceMaterials videoId={pin.id} tutorialMaterials={verified?.materialsDetails ?? []} />
  </div>;
}
