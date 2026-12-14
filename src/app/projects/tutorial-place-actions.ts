'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentFirebaseUser } from '@/lib/firebase/session';
import { parseTutorialPlace } from '@/lib/tutorials/continuation';
import { writeSavedTutorialPlace } from '@/lib/tutorials/saved-place';

export async function saveTutorialPlace(input: unknown): Promise<{ ok: boolean; message: string }> {
  const place = parseTutorialPlace(input);
  if (!place) return { ok: false, message: 'This tutorial step could not be saved.' };

  try {
    const user = await getCurrentFirebaseUser();
    if (!user) return { ok: false, message: 'Sign in to save your place on the dashboard.' };
    if (!await writeSavedTutorialPlace(user.uid, place)) {
      return { ok: false, message: 'Could not save this step. Try again in a moment.' };
    }
    revalidatePath('/dashboard');
    return { ok: true, message: place.finished ? 'Tutorial marked finished.' : 'Saved to your dashboard.' };
  } catch (error) {
    console.error('[tutorial place] could not save', error);
    return { ok: false, message: 'Could not save your place. Try again in a moment.' };
  }
}
