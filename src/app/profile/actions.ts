'use server';

import { revalidatePath } from 'next/cache';
import { getMemberContext, profilesCollection } from '@/lib/community/data';
import { parseMaker } from '@/lib/community/model';

export async function updateUserProfileAction(form: FormData): Promise<{ success: boolean; error?: string }> {
  const member = await getMemberContext();
  if (!member) return { success: false, error: 'Sign in to edit your maker profile.' };
  const profile = parseMaker(form);
  if (!profile) return { success: false, error: 'Enter a display name, a short bio, and up to six tags of 22 characters. Leave out email addresses.' };
  try {
    await member.db.collection(profilesCollection).doc(member.uid).set(profile);
    revalidatePath('/profile');
    revalidatePath(`/profile/${member.uid}`);
    revalidatePath('/community', 'layout');
    return { success: true };
  } catch {
    return { success: false, error: 'Couldn’t save your maker profile.' };
  }
}
