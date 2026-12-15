'use server';

import { revalidatePath } from 'next/cache';
import { getMemberContext } from '@/lib/community/data';
import { validId } from '@/lib/community/model';
import { directoryCollection, listingsCollection } from '@/lib/showcase/data';

export async function setDirectoryVisibility(visible: boolean) {
  const member = await getMemberContext();
  if (!member || typeof visible !== 'boolean') return { ok: false, error: 'Sign in to update directory visibility.' };
  try {
    const ref = member.db.collection(directoryCollection).doc(member.uid);
    if (visible) await ref.set({ optedInAt: new Date().toISOString() });
    else await ref.delete();
    revalidatePath('/sell');
    revalidatePath('/community/portfolio');
    revalidatePath('/creators', 'layout');
    return { ok: true };
  } catch {
    return { ok: false, error: 'Couldn’t update directory visibility.' };
  }
}

export async function changeListingStatus(id: string, next: 'draft' | 'archived', version: number) {
  const member = await getMemberContext();
  if (!member || !validId(id) || !Number.isSafeInteger(version) || (next !== 'draft' && next !== 'archived')) {
    return { ok: false, error: 'Listing unavailable.' };
  }
  try {
    const { db, uid } = member;
    const ref = db.collection(listingsCollection).doc(id);
    const changed = await db.runTransaction(async tx => {
      const listing = await tx.get(ref);
      if (listing.get('ownerId') !== uid || listing.get('version') !== version
        || (next === 'draft' ? listing.get('status') !== 'archived' : listing.get('status') === 'archived')) return false;
      tx.update(ref, { status: next, publishedOwner: null, publishedAt: null, version: version + 1, updatedAt: new Date().toISOString() });
      return true;
    });
    if (!changed) return { ok: false, error: 'Listing unavailable or changed. Refresh and try again.' };
    revalidatePath('/sell');
    revalidatePath('/community/portfolio');
    revalidatePath('/creators', 'layout');
    return { ok: true };
  } catch {
    return { ok: false, error: 'Couldn’t update the listing.' };
  }
}
