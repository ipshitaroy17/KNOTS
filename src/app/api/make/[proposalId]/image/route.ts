import type { NextRequest } from 'next/server';
import sharp from 'sharp';
import { getFirestore } from 'firebase-admin/firestore';
import { getOptionalFirebaseAdminApp } from '@/lib/firebase/admin';
import { isSameOriginRequest } from '@/lib/firebase/csrf';
import { getCurrentFirebaseUser } from '@/lib/firebase/session';
import { prepareMakeImage, readMakeImageUpload, readMakeReferenceImage, writeMakeImageChunks } from '@/lib/make/reference-image';
import type { MakeProposalRecord } from '@/lib/make/types';

type RouteContext = { params: Promise<{ proposalId: string }> };
const privateHeaders = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' };

function imageError(status: number, error: string) {
  return Response.json({ error }, { status, headers: privateHeaders });
}

async function loadOwnedProposal(context: RouteContext) {
  const user = await getCurrentFirebaseUser();
  if (!user) return imageError(401, 'Sign in to view the reference photo.');
  const { proposalId } = await context.params;
  if (!/^[\w-]{1,120}$/.test(proposalId)) return imageError(404, 'Project unavailable.');
  const app = getOptionalFirebaseAdminApp();
  if (!app) return imageError(503, 'Photo storage is temporarily unavailable.');
  const ref = getFirestore(app).collection('make_proposals').doc(proposalId);
  const record = (await ref.get()).data() as MakeProposalRecord | undefined;
  if (!record || record.user_id !== user.uid || !record.project) return imageError(404, 'Project unavailable.');
  return { app, ref, record, uid: user.uid };
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const owned = await loadOwnedProposal(context);
    if (owned instanceof Response) return owned;
    const { app, ref, record, uid } = owned;
    const image = await readMakeReferenceImage(app, ref, record, uid);
    if (!image) return imageError(404, 'No reference photo is available.');
    if (new URL(request.url).searchParams.get('size') === 'thumb') {
      try {
        const thumbnail = await sharp(image.bytes, { limitInputPixels: 32_000_000 })
          .rotate()
          .resize(420, 280, { fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 72 })
          .toBuffer();
        return new Response(new Uint8Array(thumbnail), {
          headers: { ...privateHeaders, 'Content-Type': 'image/webp', 'X-Content-Type-Options': 'nosniff' },
        });
      } catch {
        // A legacy image may not be resizable. The browser can still try the original.
      }
    }
    return new Response(new Uint8Array(image.bytes), {
      headers: { ...privateHeaders, 'Content-Type': image.mimeType, 'X-Content-Type-Options': 'nosniff' },
    });
  } catch {
    return imageError(503, 'Couldn’t load the reference photo. Try again.');
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  if (!request.headers.get('origin') || !isSameOriginRequest(request)) {
    return imageError(403, 'Invalid upload origin.');
  }
  if (Number(request.headers.get('content-length')) > 5 * 1024 * 1024 + 16 * 1024) {
    return imageError(413, 'Choose an image up to 5 MiB.');
  }
  try {
    const owned = await loadOwnedProposal(context);
    if (owned instanceof Response) return owned;
    const { app, ref, record, uid } = owned;
    const form = await request.formData().catch(() => null);
    const upload = await readMakeImageUpload(form?.get('file') ?? null);
    if (!upload.image) return imageError(400, upload.error);
    if (await readMakeReferenceImage(app, ref, record, uid)) {
      return imageError(409, 'This project already has a reference photo. Refresh to see it.');
    }

    const prepared = await prepareMakeImage(app, uid, upload.image);
    const attached = await ref.firestore.runTransaction(async transaction => {
      const current = (await transaction.get(ref)).data() as MakeProposalRecord | undefined;
      if (current?.user_id !== uid || !current.project
        || current.image_storage_path !== record.image_storage_path
        || current.image_data_url !== record.image_data_url
        || current.image_file?.id !== record.image_file?.id) return false;
      transaction.update(ref, { ...prepared.fields, updated_at: new Date().toISOString() });
      writeMakeImageChunks(transaction, ref, prepared);
      return true;
    });
    if (!attached) {
      await prepared.discard?.().catch(() => {});
      return imageError(409, 'The project changed. Refresh and try again.');
    }
    return Response.json({ success: true }, { headers: privateHeaders });
  } catch {
    return imageError(503, 'Couldn’t attach the reference photo. Try again.');
  }
}
