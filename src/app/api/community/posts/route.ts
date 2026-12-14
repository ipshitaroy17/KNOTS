import type { NextRequest } from 'next/server';
import { isSameOriginRequest } from '@/lib/firebase/csrf';
import { getVerifiedTutorial } from '@/lib/tutorials/queries';
import { getMemberContext, postOrderKey, postsCollection, sharedPhotosCollection } from '@/lib/community/data';
import { parsePost } from '@/lib/community/model';
import { maxPhotoBytes, processSharedPhoto, uploadSharedPhoto } from '@/lib/community/photos';

export async function POST(request: NextRequest) {
  const error = (message: string, status: number) => Response.json({ error: message }, { status });
  if (!request.headers.get('origin') || !isSameOriginRequest(request)) return error('Invalid publish request.', 403);
  const member = await getMemberContext();
  if (!member) return error('Sign in to publish.', 401);
  if (Number(request.headers.get('content-length')) > maxPhotoBytes + 32_768) return error('Choose a photo up to 5 MiB.', 413);
  try {
    const form = await request.formData().catch(() => null);
    if (!form) return error('Couldn’t read the post.', 400);
    const { input, error: validation } = parsePost(form);
    if (!input) return error(validation, 400);
    const { kind, stage, caption, tutorial, file, source } = input;
    const { db, app, uid } = member;
    if (source) {
      const saved = await db.collection('user_projects').doc(`${uid}__${source}`).get();
      if (saved.get('user_id') !== uid || saved.get('project_id') !== source) return error('Choose a project in your library.', 403);
    }
    if (tutorial && 'slug' in tutorial && !await getVerifiedTutorial(tutorial.slug, tutorial.key)) {
      return error('That KNOTS lesson isn’t published.', 400);
    }
    const bytes = file ? await processSharedPhoto(file) : null;
    if (file && !bytes) return error('Choose a valid JPEG, PNG, or WebP photo up to 5 MiB.', 400);
    const ref = db.collection(postsCollection).doc();
    const inStorage = bytes ? await uploadSharedPhoto(app, ref.id, bytes) : false;
    const createdAt = new Date().toISOString();
    const batch = db.batch();
    batch.create(ref, {
      authorId: uid, kind, stage, caption, tutorial, createdAt, photo: Boolean(bytes), inStorage,
      likes: 0, replyCount: 0, feedKey: postOrderKey(kind, createdAt, ref.id),
      ...(kind === 'make' ? { makerKey: postOrderKey(uid, createdAt, ref.id) } : {}),
    });
    if (bytes && !inStorage) batch.create(db.collection(sharedPhotosCollection).doc(ref.id), { bytes });
    await batch.commit();
    return Response.json({ id: ref.id }, { status: 201 });
  } catch {
    return error('Couldn’t publish this post. Try again.', 503);
  }
}
