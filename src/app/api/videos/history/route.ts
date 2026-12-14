import type { NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { isSameOriginRequest } from '@/lib/firebase/csrf';
import { getCurrentFirebaseUser } from '@/lib/firebase/session';
import { writeVideoHistory } from '@/lib/youtube/history';
import { parsePlaybackEvent } from '@/lib/youtube/playback';

export async function POST(request: NextRequest) {
  if (!request.headers.get('origin') || !isSameOriginRequest(request)
    || !request.headers.get('content-type')?.startsWith('application/json')) {
    return new Response(null, { status: 403 });
  }
  const user = await getCurrentFirebaseUser();
  if (!user) return new Response(null, { status: 401 });
  if (Number(request.headers.get('content-length')) > 2048) return new Response(null, { status: 413 });
  try {
    const raw = await request.text();
    if (raw.length > 2048) return new Response(null, { status: 413 });
    let video;
    try {
      video = parsePlaybackEvent(JSON.parse(raw));
    } catch {
      return new Response(null, { status: 400 });
    }
    if (!video || Math.abs(Date.now() - video.observedAt) > 900000) return new Response(null, { status: 400 });
    if (!await writeVideoHistory(user.uid, video)) return new Response(null, { status: 503 });
    revalidatePath('/dashboard');
    revalidatePath('/my-projects');
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error('[video history] unable to save checkpoint', error);
    return new Response(null, { status: 503 });
  }
}
