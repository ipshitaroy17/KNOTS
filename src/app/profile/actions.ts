'use server';

import { revalidatePath } from 'next/cache';
import { getMemberContext, profilesCollection } from '@/lib/community/data';
import { parseAccountDisplayName, parseMaker } from '@/lib/community/model';

export async function updateUserProfileAction(form: FormData): Promise<{ success: boolean; error?: string }> {
  const member = await getMemberContext();
  if (!member) return { success: false, error: 'Sign in to edit your maker profile.' };
  const profile = parseMaker(form);
  if (!profile) return { success: false, error: 'Enter a display name, a short bio, and up to six tags of 22 characters. Leave out email addresses.' };
  try {
    await member.db.collection(profilesCollection).doc(member.uid).set(profile);
    revalidatePath('/community/portfolio');
    revalidatePath(`/community/makers/${member.uid}`);
    revalidatePath('/creators', 'layout');
    revalidatePath('/community', 'layout');
    return { success: true };
  } catch {
    return { success: false, error: 'Couldn’t save your maker profile.' };
  }
}

export async function updateAccountDisplayName(form: FormData): Promise<
  { success: true; name: string } | { success: false; error: string }
> {
  const member = await getMemberContext();
  if (!member) return { success: false, error: 'Sign in to edit your display name.' };
  const name = parseAccountDisplayName(form.get('displayName'));
  if (!name) return { success: false, error: 'Enter a display name of up to 50 characters, without an email address.' };
  try {
    await member.db.collection('users').doc(member.uid).set({
      display_name: name, updated_at: new Date().toISOString(),
    }, { merge: true });
    revalidatePath('/profile');
    revalidatePath('/dashboard');
    revalidatePath('/settings');
    return { success: true, name };
  } catch {
    return { success: false, error: 'Couldn’t save your display name.' };
  }
}
