import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getOptionalFirebaseAdminApp } from '@/lib/firebase/admin';
import { parseTutorialPlace, resolveTutorialPlace, type TutorialPlace } from './continuation';
import { getVerifiedTutorial } from './queries';

// Only called with a UID obtained from the authenticated server session.
function savedPlaceRef(uid: string) {
  const app = getOptionalFirebaseAdminApp();
  return app ? getFirestore(app).collection('users').doc(uid)
    .collection('tutorial_state').doc('latest') : null;
}

export async function readSavedTutorialPlace(uid: string) {
  try {
    const doc = await savedPlaceRef(uid)?.get();
    const place = parseTutorialPlace(doc?.data());
    if (!place) return null;
    const tutorial = await getVerifiedTutorial(place.slug, place.tutorialKey);
    const progress = tutorial && resolveTutorialPlace(place, tutorial.steps ?? []);
    const updatedAt = doc?.data()?.updated_at?.toMillis?.() ?? 0;
    return progress && tutorial ? { ...progress, title: tutorial.title, updatedAt } : null;
  } catch (error) {
    console.error('[tutorial place] could not load', error);
    return null;
  }
}

export async function writeSavedTutorialPlace(uid: string, place: TutorialPlace) {
  const ref = savedPlaceRef(uid);
  if (!ref) return false;

  const tutorial = await getVerifiedTutorial(place.slug, place.tutorialKey);
  const progress = tutorial && resolveTutorialPlace(place, tutorial.steps ?? []);
  if (!progress || (place.finished && !progress.finished)) return false;

  await ref.set({ ...place, updated_at: FieldValue.serverTimestamp() });
  return true;
}
