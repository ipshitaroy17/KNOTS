import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { makerIdentity, makerFromData, postsCollection, profilesCollection } from './data';
import { validId } from './model';

export const inboxCollection = 'member_inbox';
export type EventKind = 'like' | 'reply';

export function notifyAllowed(settings: unknown, recipient: string, actor: string, kind: EventKind) {
  const key = kind === 'like' ? 'likes' : 'replies';
  return recipient !== actor && (!settings || typeof settings !== 'object' || !(key in settings)
    || (settings as Record<string, unknown>)[key] !== false);
}

export async function recordCommunityAlert(transaction: Transaction, db: Firestore, event: {
  kind: EventKind; recipient: unknown; actor: string; postId: string; eventId: string;
}) {
  const { recipient, actor, postId, eventId, kind } = event;
  if (!validId(recipient) || recipient === actor) return;
  const account = db.collection('users').doc(recipient);
  const entry = db.collection(inboxCollection).doc(recipient).collection('items').doc(`${kind}:${postId}:${eventId}`);
  const [profile, previous] = await transaction.getAll(account, entry);
  if (previous.exists || !notifyAllowed(profile.get('settings'), recipient, actor, kind)) return;
  const now = Date.now();
  transaction.create(entry, { kind, actor, postId, createdAt: now, unreadAt: now });
}

export function validInboxId(id: unknown): id is string {
  return typeof id === 'string' && /^(like|reply):[\w-]{1,120}:[\w-]{1,120}$/.test(id);
}

export async function readUnreadCount(db: Firestore, uid: string) {
  const inbox = db.collection(inboxCollection).doc(uid);
  const readThrough = Number((await inbox.get()).get('readThrough')) || 0;
  return (await inbox.collection('items').where('unreadAt', '>', readThrough).count().get()).data().count;
}

export async function readInbox(db: Firestore, uid: string, before?: string) {
  const ref = db.collection(inboxCollection).doc(uid);
  const items = ref.collection('items');
  const readThrough = Number((await ref.get()).get('readThrough')) || 0;
  const ordered = items.orderBy('createdAt', 'desc');
  const cursor = validInboxId(before) ? await items.doc(before).get() : null;
  const [recent, count] = await Promise.all([
    (cursor?.exists ? ordered.startAfter(cursor) : ordered).limit(31).get(),
    items.where('unreadAt', '>', readThrough).count().get(),
  ]);
  const visible = recent.docs.slice(0, 30);
  const actors = [...new Set(visible.map(item => item.get('actor')))].filter(validId);
  const posts = [...new Set(visible.map(item => item.get('postId')))].filter(validId);
  const [makers, storedPosts] = await Promise.all([
    actors.length ? db.getAll(...actors.map(id => db.collection(profilesCollection).doc(id))) : [],
    posts.length ? db.getAll(...posts.map(id => db.collection(postsCollection).doc(id))) : [],
  ]);
  const byId = new Map(makers.map(maker => [maker.id, makerIdentity(makerFromData(maker.id, maker.data()))]));
  const available = new Set(storedPosts.filter(post => post.exists && post.get('authorId') === uid).map(post => post.id));
  return {
    unread: count.data().count,
    next: recent.size > 30 ? visible.at(-1)?.id ?? null : null,
    items: visible.map(doc => ({
      id: doc.id, kind: doc.get('kind') === 'like' ? 'like' as const : 'reply' as const,
      actor: byId.get(doc.get('actor'))?.name || 'KNOTS Maker',
      postId: available.has(doc.get('postId')) ? String(doc.get('postId')) : null,
      date: new Date(Number(doc.get('createdAt'))).toISOString(), unread: Number(doc.get('unreadAt')) > readThrough,
    })),
  };
}
