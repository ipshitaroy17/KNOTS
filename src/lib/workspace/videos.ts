import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getOptionalFirebaseAdminApp } from '@/lib/firebase/admin';
import { parseVideoNote, parseWorkspacePin, type VideoNote, type WorkspacePin } from './video-steps';

function projectRef(uid: string) {
  const app = getOptionalFirebaseAdminApp();
  return app ? getFirestore(app).collection('users').doc(uid).collection('video_workspace') : null;
}

export async function readMainWorkspaceVideo(uid: string) {
  const project = projectRef(uid);
  if (!project) return null;
  return parseWorkspacePin((await project.doc('main').get()).data());
}
export async function writeMainWorkspaceVideo(uid: string, pin: WorkspacePin) {
  const project = projectRef(uid);
  if (!project) return false;
  await project.doc('main').set({ ...pin, updatedAt: FieldValue.serverTimestamp() });
  return true;
}
export async function readVideoNotes(uid: string, videoId: string) {
  const project = projectRef(uid);
  const snapshot = await project?.doc(videoId).get();
  const raw: unknown = snapshot?.data()?.notes;
  return Array.isArray(raw) ? raw.flatMap(item => {
    const note = parseVideoNote(item);
    return note ? [note] : [];
  }).sort((a,b) => a.seconds-b.seconds) : [];
}

export async function changeVideoNote(uid: string, videoId: string, id: string, note: VideoNote | null) {
  const project = projectRef(uid);
  if (!project) return false;
  const ref = project.doc(videoId);
  return ref.firestore.runTransaction(async tx => {
    const main = parseWorkspacePin((await tx.get(project.doc('main'))).data());
    if (!main || main.id !== videoId) return false;
    const raw: unknown = (await tx.get(ref)).data()?.notes;
    const remaining = (Array.isArray(raw) ? raw : []).filter(x => parseVideoNote(x)?.id !== id);
    if (note && remaining.length >= 24) return false;
    tx.set(ref, { notes: note ? [...remaining, note] : remaining });
    return true;
  });
}
