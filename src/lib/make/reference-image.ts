import { randomUUID } from 'node:crypto';
import type { App } from 'firebase-admin/app';
import type { DocumentReference } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { getFirebaseClientConfig } from '@/lib/firebase/config';
import type { MakeProposalRecord } from './types';

const maxImageBytes = 5 * 1024 * 1024;
const chunkBytes = 768 * 1024;
const chunkCollection = 'reference_image_chunks';

type ImageData = { bytes: Buffer; mimeType: string };
type ImageFields = Pick<MakeProposalRecord, 'image_storage_mode' | 'image_storage_path' | 'image_data_url' | 'image_file'>;

function imageType(bytes: Buffer) {
  if (bytes.length < 12 || bytes.length > maxImageBytes) return null;
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export async function readMakeImageUpload(file: FormDataEntryValue | null) {
  if (!(file instanceof File)) return { error: 'Choose a reference photo first.' };
  if (file.size <= 0 || file.size > maxImageBytes) return { error: 'Choose an image up to 5 MiB.' };
  const bytes = Buffer.from(await file.arrayBuffer());
  const mimeType = imageType(bytes);
  if (!mimeType || mimeType !== file.type) return { error: 'Choose a valid JPEG, PNG, or WebP image.' };
  return { image: { bytes, mimeType } };
}

function makeBucket(app: App) {
  const bucket = getFirebaseClientConfig().config.storageBucket;
  return bucket ? getStorage(app).bucket(bucket) : null;
}

function ownedStoragePath(uid: string, path?: string | null): path is string {
  const prefix = `users/${uid}/make_inspiration/`;
  return Boolean(path?.startsWith(prefix) && /^[\w.-]+$/.test(path.slice(prefix.length)));
}

export async function prepareMakeImage(app: App, uid: string, image: ImageData) {
  const id = randomUUID();
  try {
    const bucket = makeBucket(app);
    if (bucket) {
      const extension = image.mimeType.split('/')[1];
      const path = `users/${uid}/make_inspiration/${id}.${extension}`;
      const object = bucket.file(path);
      await object.save(image.bytes, {
        metadata: { contentType: image.mimeType, cacheControl: 'private, no-store' },
        preconditionOpts: { ifGenerationMatch: 0 },
      });
      const fields: ImageFields = {
        image_storage_mode: 'firebase_storage', image_storage_path: path, image_data_url: null, image_file: null,
      };
      return { fields, bytes: null, discard: () => object.delete({ ignoreNotFound: true }) };
    }
  } catch {
    // The existing private proposal store can also hold the original bytes.
  }
  const fields: ImageFields = {
    image_storage_mode: 'firestore_original', image_storage_path: null, image_data_url: null,
    image_file: { id, size: image.bytes.length },
  };
  return { fields, bytes: image.bytes, discard: null };
}

export function writeMakeImageChunks(
  writer: { set(ref: DocumentReference, data: { bytes: Buffer }): unknown }, proposal: DocumentReference,
  prepared: Awaited<ReturnType<typeof prepareMakeImage>>,
) {
  const { bytes, fields } = prepared;
  if (!bytes || !fields.image_file) return;
  for (let offset = 0; offset < bytes.length; offset += chunkBytes) {
    const chunk = proposal.collection(chunkCollection).doc(`${fields.image_file.id}-${offset / chunkBytes}`);
    writer.set(chunk, { bytes: bytes.subarray(offset, offset + chunkBytes) });
  }
}

export async function readMakeReferenceImage(app: App, proposal: DocumentReference, record: MakeProposalRecord, uid: string) {
  if (record.user_id !== uid) return null;
  let bytes: Buffer | undefined;
  if (ownedStoragePath(uid, record.image_storage_path)) {
    try {
      const object = makeBucket(app)?.file(record.image_storage_path);
      if (object) [bytes] = await object.download();
    } catch (error) {
      if ((error as { code?: number }).code !== 404 && !record.image_data_url) throw error;
    }
  }
  const original = record.image_file;
  if (!bytes && original && /^[a-f0-9-]{36}$/.test(original.id)
    && Number.isSafeInteger(original.size) && original.size > 0 && original.size <= maxImageBytes) {
    const collection = proposal.collection(chunkCollection);
    const refs = Array.from({ length: Math.ceil(original.size / chunkBytes) }, (_, i) => collection.doc(`${original.id}-${i}`));
    const parts = (await proposal.firestore.getAll(...refs)).map(snap => snap.data()?.bytes);
    if (parts.every(Buffer.isBuffer)) {
      const assembled = Buffer.concat(parts);
      if (assembled.length === original.size) bytes = assembled;
    }
  }
  if (!bytes && typeof record.image_data_url === 'string' && record.image_data_url.length <= 450_000) {
    const legacy = /^data:image\/(?:jpeg|png|webp);base64,([a-zA-Z0-9+/]+={0,2})$/.exec(record.image_data_url);
    if (legacy) bytes = Buffer.from(legacy[1], 'base64');
  }
  const mimeType = bytes && imageType(bytes);
  return bytes && mimeType ? { bytes, mimeType } : null;
}
