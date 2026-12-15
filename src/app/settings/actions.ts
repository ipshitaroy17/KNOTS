'use server';

import { getFirestore } from 'firebase-admin/firestore';
import { getOptionalFirebaseAdminApp } from '@/lib/firebase/admin';
import {
  getCurrentFirebaseUser,
  getOrCreateFirebaseUserProfile,
} from '@/lib/firebase/session';
import type { ExperienceLevel, UserSettings } from '@/lib/firebase/types';

export interface SettingsSummary {
  displayName: string;
  memberSince: string | null;
  experienceLabel: string;
  interestsLabel: string;
  learningModeLabel: string;
}

export async function getUserSettingsAction(): Promise<{
  authenticated: boolean;
  settings: UserSettings;
  summary?: SettingsSummary;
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
    const profile = await getOrCreateFirebaseUserProfile(user.uid, {
      displayName: typeof user.name === 'string' ? user.name : null,
      email: user.email ?? null,
    });
    const db = getFirestore(adminApp);
    const doc = await db.collection('users').doc(user.uid).get();
    const data = doc.data();
    const rawSettings = (data?.settings as UserSettings | undefined) ?? {};
    const displayName = profile?.display_name || (typeof user.name === 'string' ? user.name : null) || user.email?.split('@')[0] || 'Crochet Learner';
    const createdAt = typeof data?.created_at === 'string' ? new Date(data.created_at) : null;
    const memberSince = createdAt && !Number.isNaN(createdAt.getTime())
      ? createdAt.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
      : null;
    const answers = profile?.onboarding_preferences?.answers ?? {};
    const levels: Record<ExperienceLevel, string> = {
      beginner: 'Complete beginner', intermediate: 'Intermediate', advanced: 'Experienced',
    };
    const experience = answers.experience_level;
    const experienceLabel = experience
      ? 'skipped' in experience ? 'Skipped for now' : experience.label
      : profile?.experience_level ? levels[profile.experience_level] ?? 'Not specified' : 'Not specified';
    const interests = answers.interests;
    const interestsLabel = interests
      ? 'skipped' in interests ? 'Skipped for now' : interests.labels?.join(', ') || 'None selected'
      : 'Not specified';
    const learning = answers.learning_style;
    const learningModeLabel = learning
      ? 'skipped' in learning ? 'Skipped for now' : learning.label || 'Not specified'
      : 'Not specified';
    return {
      authenticated: true, settings: rawSettings,
      summary: { displayName, memberSince, experienceLabel, interestsLabel, learningModeLabel },
    };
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
