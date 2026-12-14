import { getFirestore } from 'firebase-admin/firestore';
import { getOptionalFirebaseAdminApp } from '@/lib/firebase/admin';
import { isVideoId, parseVideoCheckpoint, shouldWriteVideoCheckpoint, type VideoCheckpoint } from './playback';
import { parseCreatorChapters, starterVideos, type CrochetVideo } from './discovery';

type WatchRecord = Pick<VideoCheckpoint, 'id' | 'seconds' | 'finished' | 'observedAt'>;
const metadata = new Map<string, { expires: number; video: CrochetVideo }>();
const pending = new Map<string, Promise<void>>();
const fallback = (id: string): CrochetVideo => starterVideos.find(video => video.id === id)
  ?? { id, title: 'YouTube crochet video', channel: '', chapters: [] };

function parseRecord(document: unknown): WatchRecord | null {
  const parsed = parseVideoCheckpoint({ title: 'YouTube crochet video', channel: '', duration: 0, chapters: [],
    ...(document && typeof document === 'object' ? document : {}) });
  if (!parsed) return null;
  const { id, seconds, finished, observedAt } = parsed;
  return { id, seconds, finished, observedAt };
}

async function embellish(records: WatchRecord[]): Promise<VideoCheckpoint[]> {
  const key = process.env.YOUTUBE_METADATA_API_KEY?.trim() || process.env.YOUTUBE_DATA_API_KEY?.trim();
  const now = Date.now();
  const missing = [...new Set(records.map(record => record.id))]
    .filter(id => (metadata.get(id)?.expires ?? 0) <= now).sort();

  if (key && missing.length) {
    const batch = missing.join(',');
    let task = pending.get(batch);
    if (!task) {
      task = (async () => {
        const params = new URLSearchParams({ part: 'snippet', id: batch, fields: 'items(id,snippet(title,channelTitle,description))' });
        try {
          const result = await fetch(`https://www.googleapis.com/youtube/v3/videos?${params}`, {
            headers: { 'x-goog-api-key': key }, cache: 'no-store', signal: AbortSignal.timeout(3000),
          });
          if (!result.ok) return;
          const payload = await result.json() as { items?: { id?: string; snippet?: { title?: string; channelTitle?: string; description?: string } }[] };
          const fresh = new Map((payload.items ?? []).map(item => [item.id, item.snippet]));
          for (const id of missing) {
            const snippet = fresh.get(id);
            const video = snippet && typeof snippet.title === 'string' ? {
              id, title: snippet.title, channel: snippet.channelTitle ?? '', chapters: parseCreatorChapters(snippet.description ?? ''),
            } : fallback(id);
            if (metadata.size >= 200) {
              const oldest = metadata.keys().next().value;
              if (oldest) metadata.delete(oldest);
            }
            metadata.set(id, { expires: now + 60 * 60 * 1000, video });
          }
        } catch {
          // The personal watch bookmark remains available if metadata isn't.
        }
      })().finally(() => pending.delete(batch));
      pending.set(batch, task);
    }
    await task;
  }
  return records.map(record => {
    const saved = metadata.get(record.id);
    return { ...(saved && saved.expires > Date.now() ? saved.video : fallback(record.id)), ...record, duration: 0 };
  });
}


function history(uid: string) {
  const app = getOptionalFirebaseAdminApp();
  return app ? getFirestore(app).collection('users').doc(uid).collection('video_history') : null;
}

export async function writeVideoHistory(uid: string, value: WatchRecord) {
  const list = history(uid);
  if (!list) return false;
  const ref = list.doc(value.id);
  await ref.firestore.runTransaction(async transaction => {
    const doc = await transaction.get(ref);
    const { id, seconds, finished, observedAt } = value;
    if (shouldWriteVideoCheckpoint(parseRecord(doc.data()), value)) {
      transaction.set(ref, { id, seconds, finished, observedAt, activeAt: finished ? 0 : observedAt });
    }
  });
  return true;
}

export async function readWatchedVideo(uid: string, id: string) {
  if (!isVideoId(id)) return null;
  try {
    const found = await history(uid)?.doc(id).get();
    const record = parseRecord(found?.data());
    return record ? (await embellish([record]))[0] : null;
  } catch (error) {
    console.error('[video history] unable to load video', error);
    return null;
  }
}

export async function readLatestActiveVideo(uid: string) {
  try {
    const found = await history(uid)?.where('activeAt', '>', 0).orderBy('activeAt', 'desc').limit(1).get();
    const record = parseRecord(found?.docs[0]?.data());
    return record ? (await embellish([record]))[0] : null;
  } catch (error) {
    console.error('[video history] unable to load resume video', error);
    return null;
  }
}

export async function readVideoHistory(uid: string, after?: string) {
  const empty = { videos: [] as VideoCheckpoint[], next: null as string | null, error: false };
  try {
    const ref = history(uid);
    if (!ref) return { ...empty, error: true };
    const cursor = isVideoId(after) ? await ref.doc(after).get() : null;
    const feed = ref.orderBy('observedAt', 'desc');
    const result = await (cursor?.exists ? feed.startAfter(cursor) : feed).limit(13).get();
    return {
      videos: await embellish(result.docs.slice(0, 12).flatMap(doc => {
        const parsed = parseRecord(doc.data());
        return parsed ? [parsed] : [];
      })),
      next: result.size > 12 ? result.docs[11].id : null,
      error: false,
    };
  } catch (error) {
    console.error('[video history] unable to load history', error);
    return { ...empty, error: true };
  }
}

export async function loadPublicVideoDetails(id: string): Promise<CrochetVideo> {
  const [result] = await embellish([{ id, seconds: 0, finished: false, observedAt: 0 }]);
  return { id, title: result.title, channel: result.channel, chapters: result.chapters };
}
