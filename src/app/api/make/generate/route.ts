import { NextResponse, type NextRequest } from 'next/server';
import { getFirestore } from 'firebase-admin/firestore';
import { getOptionalFirebaseAdminApp } from '@/lib/firebase/admin';
import { isSameOriginRequest } from '@/lib/firebase/csrf';
import { getCurrentFirebaseUser } from '@/lib/firebase/session';
import { analyzeAndGenerateCrochetProject } from '@/lib/make/gemini-vision';
import { prepareMakeImage, readMakeImageUpload, writeMakeImageChunks } from '@/lib/make/reference-image';
import type { MakeProposalRecord } from '@/lib/make/types';

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 8;
const makeRateBuckets = new Map<string, number[]>();

function checkMakeRateLimit(uid: string): boolean {
  const now = Date.now();
  const prev = makeRateBuckets.get(uid) ?? [];
  const recent = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQUESTS) {
    makeRateBuckets.set(uid, recent);
    return false;
  }
  recent.push(now);
  makeRateBuckets.set(uid, recent);
  return true;
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Cross-origin request blocked.' }, { status: 403 });
  }

  const user = await getCurrentFirebaseUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Please sign in to analyse images and generate crochet patterns.' },
      { status: 401 }
    );
  }

  if (!checkMakeRateLimit(user.uid)) {
    return NextResponse.json(
      { error: 'Too many generation requests. Please wait a minute and try again.' },
      { status: 429 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Invalid upload form data.' }, { status: 400 });
  }

  const upload = await readMakeImageUpload(formData.get('file'));
  if (!upload.image) return NextResponse.json({ error: upload.error }, { status: 400 });
  const option = String(formData.get('option') || 'Closest match').trim().slice(0, 60);
  const details = String(formData.get('details') || '').trim().slice(0, 400);

  const adminApp = getOptionalFirebaseAdminApp();
  if (!adminApp) {
    return NextResponse.json({ error: 'Database service unavailable.' }, { status: 503 });
  }

  const db = getFirestore(adminApp);
  const userDoc = await db.collection('users').doc(user.uid).get();
  const stitchTerms: 'US' | 'UK' =
    userDoc.data()?.settings?.stitch_terms === 'UK' ? 'UK' : 'US';

  // Run real Gemini multimodal vision analysis & pattern generation
  const visionRes = await analyzeAndGenerateCrochetProject({
    imageBase64: upload.image.bytes.toString('base64'),
    mimeType: upload.image.mimeType,
    option,
    details,
    stitchTerms,
  });

  if (!visionRes.ok || !visionRes.data) {
    return NextResponse.json(
      { error: visionRes.error || 'Image analysis failed.', code: visionRes.code },
      { status: visionRes.status }
    );
  }

  const docRef = db.collection('make_proposals').doc();
  const prepared = await prepareMakeImage(adminApp, user.uid, upload.image);
  const now = new Date().toISOString();
  const slug = `make-${docRef.id}`;

  const record: MakeProposalRecord = {
    id: docRef.id,
    user_id: user.uid,
    slug,
    status: visionRes.data.analysis.suitableForCrochet ? 'generated' : 'unsuitable',
    ...prepared.fields,
    selected_option: option,
    user_details: details,
    analysis: visionRes.data.analysis,
    project: visionRes.data.project,
    saved_to_library: false,
    created_at: now,
    updated_at: now,
  };

  try {
    const batch = db.batch();
    batch.set(docRef, record);
    writeMakeImageChunks(batch, docRef, prepared);
    await batch.commit();
  } catch (err) {
    console.error('[api/make/generate] Firestore save error:', err);
    return NextResponse.json(
      { error: 'Couldn’t save the pattern and its reference photo. Try again.' },
      { status: 500 }
    );
  }

  return NextResponse.json({
    proposal: record,
    modelUsed: visionRes.modelUsed,
  });
}
