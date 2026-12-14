import { NextResponse, type NextRequest } from 'next/server';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { getOptionalFirebaseAdminApp } from '@/lib/firebase/admin';
import { getFirebaseClientConfig } from '@/lib/firebase/config';
import { isSameOriginRequest } from '@/lib/firebase/csrf';
import { getCurrentFirebaseUser } from '@/lib/firebase/session';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const privatePhotoHeaders = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' };

function sanitizeFileName(rawName: string): string {
  const cleaned = rawName.toLowerCase().replace(/[^a-z0-9._-]+/g, '-');
  return cleaned.slice(0, 60) || 'progress-photo.jpg';
}

function ownedProgressPhotoPath(uid: string, path: unknown): path is string {
  const prefix = `users/${uid}/progress_photos/`;
  return typeof path === 'string' && path.startsWith(prefix) && /^\d+-[a-z0-9._-]+$/.test(path.slice(prefix.length));
}

function getBucketName(): string {
  const { config } = getFirebaseClientConfig();
  return config.storageBucket;
}

/**
 * GET /api/projects/[projectId]/photos
 * Lists progress photos owned by the authenticated user for a project,
 * returning short-lived signed read URLs from private Firebase Storage.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  const user = await getCurrentFirebaseUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { projectId } = await context.params;
  const adminApp = getOptionalFirebaseAdminApp();
  const bucketName = getBucketName();

  if (!adminApp || !bucketName) {
    return NextResponse.json({ photos: [] });
  }

  try {
    const db = getFirestore(adminApp);
    const snap = await db
      .collection('project_photos')
      .where('user_id', '==', user.uid)
      .where('project_id', '==', projectId)
      .orderBy('created_at', 'desc')
      .get();

    const bucket = getStorage(adminApp).bucket(bucketName);
    const expires = Date.now() + 60 * 60 * 1000; // 1 hour signed read URL

    const photos = await Promise.all(
      snap.docs.map(async (doc) => {
        const d = doc.data();
        const storagePath = String(d.storage_path || '');
        let signedUrl = '';

        if (ownedProgressPhotoPath(user.uid, storagePath)) {
          try {
            const [url] = await bucket.file(storagePath).getSignedUrl({
              action: 'read',
              expires,
            });
            signedUrl = url;
          } catch {
            signedUrl = '';
          }
        }

        return {
          id: doc.id,
          user_id: String(d.user_id),
          project_id: String(d.project_id),
          storage_path: storagePath,
          caption: typeof d.caption === 'string' ? d.caption : null,
          created_at: String(d.created_at || ''),
          signed_url: signedUrl,
        };
      })
    );

    return NextResponse.json({ photos }, { headers: privatePhotoHeaders });
  } catch (err) {
    console.error('[api/projects/photos GET] Error:', err);
    return NextResponse.json({ photos: [] });
  }
}

/**
 * POST /api/projects/[projectId]/photos
 * Uploads a private progress photo to Firebase Storage and saves metadata in Firestore.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Cross-origin request blocked.' }, { status: 403 });
  }

  const user = await getCurrentFirebaseUser();
  if (!user) {
    return NextResponse.json({ error: 'Please sign in to upload photos.' }, { status: 401 });
  }

  const { projectId } = await context.params;
  if (!projectId) {
    return NextResponse.json({ error: 'Project ID is required.' }, { status: 400 });
  }

  const adminApp = getOptionalFirebaseAdminApp();
  const bucketName = getBucketName();
  if (!adminApp || !bucketName) {
    return NextResponse.json(
      { error: 'Firebase Storage is not configured.' },
      { status: 503 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Invalid upload form data.' }, { status: 400 });
  }

  const file = formData.get('file');
  const rawCaption = formData.get('caption');
  const caption =
    typeof rawCaption === 'string' && rawCaption.trim()
      ? rawCaption.trim().slice(0, 200)
      : null;

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Image file is required.' }, { status: 400 });
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: 'Only JPEG, PNG, and WebP images are allowed.' },
      { status: 400 }
    );
  }

  if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json(
      { error: 'Image must be 5 MB or smaller.' },
      { status: 400 }
    );
  }

  try {
    const bucket = getStorage(adminApp).bucket(bucketName);
    const [exists] = await bucket.exists();
    if (!exists) {
      return NextResponse.json(
        {
          error:
            'Firebase Storage bucket is not provisioned yet. Enable Storage in Firebase Console.',
        },
        { status: 503 }
      );
    }

    const fileName = `${Date.now()}-${sanitizeFileName(file.name)}`;
    const storagePath = `users/${user.uid}/progress_photos/${fileName}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const storageFile = bucket.file(storagePath);
    await storageFile.save(buffer, {
      metadata: {
        contentType: file.type,
        metadata: {
          userId: user.uid,
          projectId,
        },
      },
    });

    const [signedUrl] = await storageFile.getSignedUrl({
      action: 'read',
      expires: Date.now() + 60 * 60 * 1000,
    });

    const db = getFirestore(adminApp);
    const now = new Date().toISOString();
    const docRef = db.collection('project_photos').doc();
    const docData = {
      user_id: user.uid,
      project_id: projectId,
      storage_path: storagePath,
      caption,
      created_at: now,
    };

    await docRef.set(docData);

    return NextResponse.json({
      photo: {
        id: docRef.id,
        ...docData,
        signed_url: signedUrl,
      },
    }, { headers: privatePhotoHeaders });
  } catch (err) {
    console.error('[api/projects/photos POST] Upload error:', err);
    return NextResponse.json(
      { error: 'Failed to upload progress photo. Please try again.' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/projects/[projectId]/photos?photoId=...
 * Deletes both the private Firebase Storage object and its Firestore metadata record.
 */
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Cross-origin request blocked.' }, { status: 403 });
  }

  const user = await getCurrentFirebaseUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { projectId } = await context.params;
  const photoId = request.nextUrl.searchParams.get('photoId');
  if (!photoId) {
    return NextResponse.json({ error: 'photoId is required.' }, { status: 400 });
  }

  const adminApp = getOptionalFirebaseAdminApp();
  const bucketName = getBucketName();
  if (!adminApp || !bucketName) {
    return NextResponse.json({ error: 'Storage service unavailable.' }, { status: 503 });
  }

  try {
    const db = getFirestore(adminApp);
    const docRef = db.collection('project_photos').doc(photoId);
    const snap = await docRef.get();

    if (!snap.exists) {
      return NextResponse.json({ success: true });
    }

    const data = snap.data()!;
    if (data.user_id !== user.uid || data.project_id !== projectId) {
      return NextResponse.json({ error: 'Not authorized.' }, { status: 403 });
    }

    if (ownedProgressPhotoPath(user.uid, data.storage_path)) {
      const bucket = getStorage(adminApp).bucket(bucketName);
      await bucket.file(data.storage_path).delete({ ignoreNotFound: true });
    }

    await docRef.delete();
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[api/projects/photos DELETE] Error:', err);
    return NextResponse.json({ error: 'Failed to delete photo.' }, { status: 500 });
  }
}
