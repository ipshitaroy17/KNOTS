import { NextResponse, type NextRequest } from 'next/server';
import { getFirestore } from 'firebase-admin/firestore';
import { getOptionalFirebaseAdminApp } from '@/lib/firebase/admin';
import { getCurrentFirebaseUser } from '@/lib/firebase/session';
import type { MakeProposalRecord } from '@/lib/make/types';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ proposalId: string }> }
) {
  const user = await getCurrentFirebaseUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { proposalId } = await context.params;
  const adminApp = getOptionalFirebaseAdminApp();
  if (!adminApp) {
    return NextResponse.json({ error: 'Database unavailable.' }, { status: 503 });
  }

  const db = getFirestore(adminApp);
  const snap = await db.collection('make_proposals').doc(proposalId).get();
  if (!snap.exists) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  }

  const record = snap.data() as MakeProposalRecord;
  if (record.user_id !== user.uid) {
    return NextResponse.json({ error: 'Not authorized.' }, { status: 403 });
  }

  const hasImage = record.image_storage_path || record.image_file || record.image_data_url;
  return NextResponse.json({
    proposal: record,
    signedImageUrl: hasImage ? `/api/make/${encodeURIComponent(proposalId)}/image` : null,
  }, { headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie' } });
}
