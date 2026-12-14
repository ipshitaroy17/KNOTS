import { getMemberContext, postsCollection } from '@/lib/community/data';
import { validId } from '@/lib/community/model';
import { readSharedPhoto } from '@/lib/community/photos';

export async function GET(_request: Request, { params }: { params: Promise<{ postId: string }> }) {
  const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' };
  const member = await getMemberContext();
  if (!member) return new Response(null, { status: 401, headers });
  const { postId } = await params;
  if (!validId(postId)) return new Response(null, { status: 404, headers });
  try {
    const { db, app } = member;
    const post = await db.collection(postsCollection).doc(postId).get();
    if (post.get('photo') !== true) return new Response(null, { status: 404, headers });
    const bytes = await readSharedPhoto(app, db, postId, post.get('inStorage') === true);
    if (!bytes) return new Response(null, { status: 404, headers });
    return new Response(new Uint8Array(bytes), {
      headers: { ...headers, 'Content-Type': 'image/webp', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch (error) {
    return new Response(null, { status: (error as { code?: number }).code === 404 ? 404 : 503, headers });
  }
}
