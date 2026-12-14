import type { NextRequest } from 'next/server';
import { getMemberContext } from '@/lib/community/data';
import { deleteSharedObject, maxPhotoBytes, processSharedPhoto, uploadSharedPhoto } from '@/lib/community/photos';
import { isSameOriginRequest } from '@/lib/firebase/csrf';
import { listingPhotos, listingPhotosCollection, listingsCollection } from '@/lib/showcase/data';
import { parseListing } from '@/lib/showcase/model';

export async function POST(request: NextRequest) {
  const error = (message: string, status: number) => Response.json({ error: message }, { status });
  if (!request.headers.get('origin') || !isSameOriginRequest(request)) return error('Invalid listing request.', 403);
  const member = await getMemberContext();
  if (!member) return error('Sign in to edit listings.', 401);
  if (Number(request.headers.get('content-length')) > 3 * maxPhotoBytes + 32_768) return error('Choose up to three photos of 5 MiB each.', 413);
  try {
    const form = await request.formData().catch(() => null);
    if (!form) return error('Couldn’t read the listing.', 400);
    const { input, error: validation } = parseListing(form);
    if (!input) return error(validation, 400);
    const { db, uid, app } = member;
    const { id, version, kept, files, status, ...details } = input;
    const collection = db.collection(listingsCollection);
    const ref = id ? collection.doc(id) : collection.doc();
    const current = id ? await ref.get() : null;
    if (id && current?.get('ownerId') !== uid) return error('Listing unavailable.', 404);
    const existing = listingPhotos(current?.get('photos'));
    if (current?.get('status') === 'archived' || (current && current.get('version') !== version)
      || kept.some(photoId => !existing.some(photo => photo.id === photoId))) {
      return error('Reopen the latest draft before saving changes.', 409);
    }
    const retained = kept.flatMap(photoId => existing.filter(photo => photo.id === photoId));
    const removed = existing.filter(photo => !kept.includes(photo.id));
    const prepared = await Promise.all(files.map(processSharedPhoto));
    if (prepared.some(bytes => !bytes)) return error('Choose valid JPEG, PNG, or WebP photos of 5 MiB or less.', 400);
    const photos = await Promise.all(prepared.map(async bytes => {
      const photoRef = db.collection(listingPhotosCollection).doc();
      return { ref: photoRef, id: photoRef.id, bytes: bytes!, inStorage: await uploadSharedPhoto(app, photoRef.id, bytes!, 'listing') };
    }));
    const saved = await db.runTransaction(async transaction => {
      if (current) {
        const latest = await transaction.get(ref);
        if (latest.get('ownerId') !== uid || latest.get('version') !== version) return false;
      }
      const now = new Date().toISOString();
      const record = {
        ...details, ownerId: uid, status, version: version + 1, updatedAt: now,
        createdAt: current?.get('createdAt') || now,
        publishedAt: status === 'published' ? now : null,
        publishedOwner: status === 'published' ? uid : null,
        photos: [...retained, ...photos.map(({ id: photoId, inStorage }) => ({ id: photoId, inStorage }))],
      };
      if (current) transaction.set(ref, record);
      else transaction.create(ref, record);
      for (const photo of photos) if (!photo.inStorage) transaction.create(photo.ref, { bytes: photo.bytes });
      for (const photo of removed) if (!photo.inStorage) transaction.delete(db.collection(listingPhotosCollection).doc(photo.id));
      return true;
    });
    if (!saved) {
      await Promise.allSettled(photos.filter(photo => photo.inStorage).map(photo => deleteSharedObject(app, photo.id, 'listing')));
      return error('The listing changed while you were editing. Reopen it and try again.', 409);
    }
    await Promise.allSettled(removed.filter(photo => photo.inStorage).map(photo => deleteSharedObject(app, photo.id, 'listing')));
    return Response.json({ id: ref.id }, { status: current ? 200 : 201 });
  } catch {
    return error('Couldn’t save this listing. Try again.', 503);
  }
}
