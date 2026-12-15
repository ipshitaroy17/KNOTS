'use server';

import { getFirestore } from 'firebase-admin/firestore';
import { revalidatePath } from 'next/cache';
import { getOptionalFirebaseAdminApp } from '@/lib/firebase/admin';
import {
  getCurrentFirebaseUser,
  getOrCreateFirebaseUserProfile,
} from '@/lib/firebase/session';
import {
  ONBOARDING_QUESTIONS,
  getQuestionByStep,
} from '@/lib/onboarding/questions';
import type {
  OnboardingAnswers,
  OnboardingPreferences,
  StoredAnswer,
} from '@/lib/onboarding/types';
import type { ExperienceLevel } from '@/lib/firebase/types';

export interface SaveStepResult {
  success: boolean;
  error?: string;
  nextStep?: number;
}

export interface CompleteOnboardingResult {
  success: boolean;
  error?: string;
}

/**
 * Validates and maps an answer to a stored format with labels.
 */
function validateAndFormatAnswer(
  step: number,
  answer: string | string[] | undefined,
  skipped: boolean
): { stored: StoredAnswer; experienceLevel?: ExperienceLevel } {
  const question = getQuestionByStep(step);
  if (!question) {
    throw new Error('Invalid question step.');
  }

  if (skipped) {
    if (question.required) {
      throw new Error('This question is required and cannot be skipped.');
    }
    return { stored: { skipped: true } };
  }

  if (question.type === 'single') {
    if (typeof answer !== 'string' || !answer) {
      if (question.required) {
        throw new Error('Please select an option to continue.');
      }
      return { stored: { skipped: true } };
    }

    const matchedOption = question.options.find((opt) => opt.id === answer);
    if (!matchedOption) {
      throw new Error('Selected option is not recognized.');
    }

    return {
      stored: { value: matchedOption.id, label: matchedOption.label },
      experienceLevel: matchedOption.dbValue,
    };
  }

  // Multiple choice
  if (!Array.isArray(answer) || answer.length === 0) {
    if (question.required) {
      throw new Error('Please select at least one option.');
    }
    return { stored: { skipped: true } };
  }

  // Cap max selections to prevent oversized payload abuse
  if (answer.length > question.options.length) {
    throw new Error('Too many options selected.');
  }

  const matchedOptions = question.options.filter((opt) => answer.includes(opt.id));
  if (matchedOptions.length === 0) {
    return { stored: { skipped: true } };
  }

  return {
    stored: {
      values: matchedOptions.map((o) => o.id),
      labels: matchedOptions.map((o) => o.label),
    },
  };
}

/**
 * Persists progress through first-time onboarding.
 * Allows progress to be saved as the user moves between questions.
 */
export async function saveOnboardingStepAction(params: {
  step: number;
  answer?: string | string[];
  skipped?: boolean;
}): Promise<SaveStepResult> {
  try {
    const user = await getCurrentFirebaseUser();
    const adminApp = getOptionalFirebaseAdminApp();

    if (!user || !adminApp) {
      return { success: false, error: 'You must be signed in to save preferences.' };
    }

    const { step, answer, skipped = false } = params;
    if (step < 1 || step > ONBOARDING_QUESTIONS.length) {
      return { success: false, error: 'Invalid question number.' };
    }

    const question = getQuestionByStep(step)!;
    const { stored, experienceLevel } = validateAndFormatAnswer(step, answer, skipped);

    const profile = await getOrCreateFirebaseUserProfile(user.uid, {
      displayName: typeof user.name === 'string' ? user.name : null,
      email: user.email ?? null,
    });

    if (!profile) {
      return { success: false, error: 'Failed to access user profile.' };
    }

    const nextStep = Math.min(step + 1, ONBOARDING_QUESTIONS.length);

    const now = new Date().toISOString();
    await getFirestore(adminApp).collection('users').doc(user.uid).update({
      [`onboarding_preferences.answers.${question.id}`]: stored,
      'onboarding_preferences.current_step': nextStep,
      'onboarding_preferences.version': 1,
      'onboarding_preferences.updated_at': now,
      ...(experienceLevel ? { experience_level: experienceLevel } : {}),
      updated_at: now,
    });

    return { success: true, nextStep };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An unexpected error occurred.';
    return { success: false, error: message };
  }
}

/**
 * Server Action: Finalizes the onboarding flow and marks onboarding_completed = true.
 */
export async function completeOnboardingAction(params: {
  answers: OnboardingAnswers;
}): Promise<CompleteOnboardingResult> {
  try {
    const user = await getCurrentFirebaseUser();
    const adminApp = getOptionalFirebaseAdminApp();

    if (!user || !adminApp) {
      return { success: false, error: 'You must be signed in to complete onboarding.' };
    }

    const { answers } = params;

    // Validate Q1 (required)
    if (!answers.experience_level || 'skipped' in answers.experience_level) {
      return { success: false, error: 'Question 1 (crochet experience level) is required.' };
    }

    const expOption = ONBOARDING_QUESTIONS[0].options.find(
      (opt) => opt.id === answers.experience_level?.value
    );
    if (!expOption || !expOption.dbValue) {
      return { success: false, error: 'Invalid experience level selection.' };
    }

    const validatedAnswers = Object.fromEntries(ONBOARDING_QUESTIONS.map(question => {
      const answer = answers[question.id];
      const skipped = !answer || 'skipped' in answer;
      const raw = skipped ? undefined : 'value' in answer ? answer.value : answer.values;
      return [question.id, validateAndFormatAnswer(question.step, raw, skipped).stored];
    })) as OnboardingAnswers;
    const now = new Date().toISOString();
    const finalPreferences: OnboardingPreferences = {
      version: 1,
      current_step: ONBOARDING_QUESTIONS.length,
      answers: validatedAnswers,
      updated_at: now,
    };

    const db = getFirestore(adminApp);
    await db.collection('users').doc(user.uid).update({
      experience_level: expOption.dbValue,
      onboarding_preferences: finalPreferences,
      onboarding_completed: true,
      updated_at: now,
    });
    revalidatePath('/dashboard');
    revalidatePath('/settings');
    revalidatePath('/onboarding');

    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An unexpected error occurred.';
    return { success: false, error: message };
  }
}
