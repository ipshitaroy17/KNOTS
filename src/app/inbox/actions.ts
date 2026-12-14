'use server';

import { revalidatePath } from 'next/cache';
import { getMemberContext } from '@/lib/community/data';
import { inboxCollection, validInboxId } from '@/lib/community/inbox';

export async function markInboxRead(id?: string) {
  const member = await getMemberContext();
  if (!member || (id !== undefined && !validInboxId(id))) return { ok: false };
  try {
    const { db, uid } = member;
    const inbox = db.collection(inboxCollection).doc(uid);
    await db.runTransaction(async tx => {
      if (id) {
        const entry = inbox.collection('items').doc(id);
        const current = await tx.get(entry);
        if (current.exists) tx.update(entry, { unreadAt: 0 });
      } else {
        const latest = await tx.get(inbox);
        tx.set(inbox, { readThrough: Math.max(Number(latest.get('readThrough')) || 0, Date.now()) }, { merge: true });
      }
    });
    revalidatePath('/inbox');
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
