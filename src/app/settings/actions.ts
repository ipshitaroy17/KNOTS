'use server';

import { getFirestore } from 'firebase-admin/firestore';
import { getOptionalFirebaseAdminApp } from '@/lib/firebase/admin';
import {
  getCurrentFirebaseUser,
  getOrCreateFirebaseUserProfile,
} from '@/lib/firebase/session';
import type { UserSettings } from '@/lib/firebase/types';

export async function getUserSettingsAction(): Promise<{
  authenticated: boolean;
  settings: UserSettings;
}> {
  const user = await getCurrentFirebaseUser();
  if (!user) {
    return { authenticated: false, settings: {} };
  }

  const adminApp = getOptionalFirebaseAdminApp();
  if (!adminApp) {
    return { authenticated: true, settings: {} };
  }

  try {
    await getOrCreateFirebaseUserProfile(user.uid, {
      displayName: typeof user.name === 'string' ? user.name : null,
      email: user.email ?? null,
    });
    const db = getFirestore(adminApp);
    const doc = await db.collection('users').doc(user.uid).get();
    const rawSettings = (doc.data()?.settings as UserSettings | undefined) ?? {};
    return { authenticated: true, settings: rawSettings };
  } catch {
    return { authenticated: true, settings: {} };
  }
}

export async function saveUserSettingsAction(
  input: Partial<UserSettings>
): Promise<{ success: boolean; error?: string }> {
  const user = await getCurrentFirebaseUser();
  if (!user) {
    return { success: false, error: 'Sign in to save settings.' };
  }

  const adminApp = getOptionalFirebaseAdminApp();
  if (!adminApp) {
    return { success: false, error: 'Database unavailable.' };
  }

  const settings: Partial<UserSettings> = {};
  if (input?.stitch_terms === 'US' || input?.stitch_terms === 'UK') settings.stitch_terms = input.stitch_terms;
  for (const key of ['replies', 'likes', 'high_contrast'] as const) {
    if (typeof input?.[key] === 'boolean') settings[key] = input[key];
  }
  if (!Object.keys(settings).length) return { success: false, error: 'Choose a supported setting.' };

  try {
    const db = getFirestore(adminApp);
    await db
      .collection('users')
      .doc(user.uid)
      .set(
        {
          settings,
          updated_at: new Date().toISOString(),
        },
        { merge: true }
      );
    return { success: true };
  } catch (err) {
    console.error('[saveUserSettingsAction] Firestore error:', err);
    return { success: false, error: 'Failed to save settings.' };
  }
}
