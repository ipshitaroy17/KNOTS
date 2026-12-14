import { getMemberContext } from '@/lib/community/data';
import { validId } from '@/lib/community/model';
import { readSharedPhoto } from '@/lib/community/photos';
import { directoryCollection, listingPhotos, listingsCollection } from '@/lib/showcase/data';
import { isListingVisible } from '@/lib/showcase/model';

export async function GET(_request: Request, { params }: { params: Promise<{ listingId: string; photoId: string }> }) {
  const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' };
  const deny = (status: number) => new Response(null, { status, headers });
  const member = await getMemberContext();
  if (!member) return deny(401);
  const { listingId, photoId } = await params;
  if (!validId(listingId) || !validId(photoId)) return deny(404);
  try {
    const { db, app, uid } = member;
    const listing = await db.collection(listingsCollection).doc(listingId).get();
    const owner = listing.get('ownerId');
    const photo = listingPhotos(listing.get('photos')).find(item => item.id === photoId);
    if (!photo || !validId(owner)) return deny(404);
    const optedIn = owner !== uid && listing.get('status') === 'published'
      && (await db.collection(directoryCollection).doc(owner).get()).exists;
    if (!isListingVisible(owner, uid, listing.get('status'), optedIn)) return deny(404);
    const bytes = await readSharedPhoto(app, db, photoId, photo.inStorage, 'listing');
    if (!bytes) return deny(404);
    return new Response(new Uint8Array(bytes), { headers: { ...headers, 'Content-Type': 'image/webp', 'X-Content-Type-Options': 'nosniff' } });
  } catch (err) {
    return deny((err as { code?: number }).code === 404 ? 404 : 503);
  }
}
