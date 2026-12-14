'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentFirebaseUser } from '@/lib/firebase/session';
import { parseYouTubeVideoId } from '@/lib/youtube/parseVideoId';
import { getVerifiedTutorial } from '@/lib/tutorials/queries';
import { parseVideoNote, parseWorkspacePin } from '@/lib/workspace/video-steps';
import { changeVideoNote, writeMainWorkspaceVideo } from '@/lib/workspace/videos';

export async function pinWorkspaceVideo(input: unknown) {
  const pin = parseWorkspacePin(input);
  if (!pin) return { ok: false, message: 'Choose a valid YouTube video.' };
  try {
    const user = await getCurrentFirebaseUser();
    if (!user) return { ok: false, message: 'Sign in to add a main video to Workspace.' };
    if (pin.tutorial) {
      const tutorial = await getVerifiedTutorial(pin.tutorial.slug, pin.tutorial.key);
      if (!tutorial?.videoEmbedAllowed || parseYouTubeVideoId(tutorial.videoUrl) !== pin.id) delete pin.tutorial;
    }
    if (!await writeMainWorkspaceVideo(user.uid, pin)) throw new Error('Storage unavailable');
    revalidatePath('/workspace');
    return { ok: true, message: 'Set as your main workspace video.' };
  } catch {
    return { ok: false, message: 'Couldn’t set your main video. Try again.' };
  }
}
export async function updateVideoNote(videoId: string, id: string, input: unknown) {
  const note = input === null ? null : parseVideoNote(input);
  if (!parseWorkspacePin({ id: videoId }) || !/^[A-Za-z0-9_-]{1,60}$/.test(id)
    || (input !== null && (!note || note.id !== id))) return { ok: false, message: 'Check your note and timestamp.' };
  try {
    const user = await getCurrentFirebaseUser();
    if (!user || !await changeVideoNote(user.uid, videoId, id, note)) {
      return { ok: false, message: 'Only the current video can have up to 24 notes.' };
    }
    revalidatePath('/workspace');
    return { ok: true, message: note ? 'Timestamp note saved.' : 'Note removed.' };
  } catch {
    return { ok: false, message: 'Couldn’t save this change. Try again.' };
  }
}
