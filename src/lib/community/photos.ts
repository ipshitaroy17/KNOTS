import type { App } from 'firebase-admin/app';
import type { Firestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import sharp from 'sharp';
import { getFirebaseClientConfig } from '@/lib/firebase/config';
import { sharedPhotosCollection } from './data';

export const maxPhotoBytes = 5 * 1024 * 1024;
const maxStoredBytes = 720_000;
const acceptedPhotoTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

export async function processSharedPhoto(file: File) {
  if (file.size > maxPhotoBytes || !acceptedPhotoTypes.has(file.type)) return null;
  try {
    const source = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 48_000_000 });
    const metadata = await source.metadata();
    if (`image/${metadata.format}` !== file.type) return null;
    const image = source.autoOrient();
    const large = await image.clone().resize({ width: 1440, height: 1440, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    const bytes = large.length <= maxStoredBytes ? large
      : await image.resize({ width: 960, height: 960, fit: 'inside', withoutEnlargement: true }).webp({ quality: 75 }).toBuffer();
    return bytes.length <= maxStoredBytes ? bytes : null;
  } catch {
    return null;
  }
}

const mediaTypes = {
  community: { folder: 'community-shared', collection: sharedPhotosCollection },
  listing: { folder: 'listing-shared', collection: 'showcase_photos' },
} as const;
type MediaType = keyof typeof mediaTypes;

function sharedObject(app: App, id: string, type: MediaType) {
  const bucketName = getFirebaseClientConfig().config.storageBucket;
  return bucketName ? getStorage(app).bucket(bucketName).file(`${mediaTypes[type].folder}/${id}.webp`) : null;
}

export async function uploadSharedPhoto(app: App, id: string, bytes: Buffer, type: MediaType = 'community') {
  try {
    const object = sharedObject(app, id, type);
    if (!object) return false;
    await object.save(bytes, {
      metadata: { contentType: 'image/webp', cacheControl: 'private, no-store' },
      preconditionOpts: { ifGenerationMatch: 0 },
    });
    return true;
  } catch {
    return false;
  }
}

export async function readSharedPhoto(app: App, db: Firestore, id: string, inStorage: boolean, type: MediaType = 'community') {
  if (inStorage) {
    const object = sharedObject(app, id, type);
    return object ? (await object.download())[0] : null;
  }
  const bytes: unknown = (await db.collection(mediaTypes[type].collection).doc(id).get()).get('bytes');
  return Buffer.isBuffer(bytes) ? bytes : null;
}

export async function deleteSharedObject(app: App, id: string, type: MediaType = 'community') {
  await sharedObject(app, id, type)?.delete({ ignoreNotFound: true });
}
