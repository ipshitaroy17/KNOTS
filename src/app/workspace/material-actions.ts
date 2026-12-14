'use server';

import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getOptionalFirebaseAdminApp } from '@/lib/firebase/admin';
import { getCurrentFirebaseUser } from '@/lib/firebase/session';
import { parseWorkspacePin } from '@/lib/workspace/video-steps';
import { parseMaterialRows } from '@/lib/workspace/materials';

export async function loadWorkspaceMaterials(videoId: string) {
  if (!parseWorkspacePin({ id: videoId })) return null;
  try {
    const user = await getCurrentFirebaseUser();
    const app = getOptionalFirebaseAdminApp();
    if (!user || !app) return null;
    const doc = await getFirestore(app).collection('users').doc(user.uid).collection('workspace_materials').doc(videoId).get();
    return { rows: doc.exists ? parseMaterialRows(doc.data()?.rows) : null };
  } catch {
    return null;
  }
}

export async function saveWorkspaceMaterials(videoId: string, input: unknown) {
  const rows = parseMaterialRows(input);
  if (!parseWorkspacePin({ id: videoId }) || !rows) return false;
  try {
    const user = await getCurrentFirebaseUser();
    const app = getOptionalFirebaseAdminApp();
    if (!user || !app) return false;
    const db = getFirestore(app);
    const userDoc = db.collection('users').doc(user.uid);
    return await db.runTransaction(async tx => {
      const main = parseWorkspacePin((await tx.get(userDoc.collection('video_workspace').doc('main'))).data());
      if (main?.id !== videoId) return false;
      tx.set(userDoc.collection('workspace_materials').doc(videoId), { rows, updatedAt: FieldValue.serverTimestamp() });
      return true;
    });
  } catch {
    return false;
  }
}
