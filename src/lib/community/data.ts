import { getFirestore, type Firestore, type DocumentData, type QueryDocumentSnapshot } from 'firebase-admin/firestore';
import { getOptionalFirebaseAdminApp } from '@/lib/firebase/admin';
import { getCurrentFirebaseUser } from '@/lib/firebase/session';
import { avatars, makeStages, parseTutorialLink, publicText, validId, type Maker, type MakerAvatar, type Post, type PostKind, type PostReply } from './model';

export const postsCollection = 'member_posts';
export const profilesCollection = 'maker_profiles';
export const reportsCollection = 'member_reports';
export const sharedPhotosCollection = 'member_shared_photos';

export async function getMemberContext() {
  const user = await getCurrentFirebaseUser();
  const app = getOptionalFirebaseAdminApp();
  return user && app ? { uid: user.uid, app, db: getFirestore(app) } : null;
}

export function makerFromData(id: string, data?: DocumentData): Maker {
  const name = publicText(data?.name, 50) || 'KNOTS Maker';
  const bio = publicText(data?.bio, 200) || '';
  const avatar = typeof data?.avatar === 'string' && Object.hasOwn(avatars, data.avatar) ? data.avatar as MakerAvatar : 'initials';
  const tags: string[] = Array.isArray(data?.tags)
    ? data.tags.map((tag: unknown) => publicText(tag, 22)).filter((tag: string | null): tag is string => Boolean(tag)).slice(0, 6)
    : [];
  return { id, name, avatar, bio, tags };
}

export async function readMaker(db: Firestore, id: string) {
  return makerFromData(id, (await db.collection(profilesCollection).doc(id).get()).data());
}

export function makerIdentity({ id, name, avatar }: Maker) {
  return { id, name, avatar };
}

function storedTutorial(value: unknown) {
  if (!value || typeof value !== 'object') return null;
  if ('video' in value && typeof value.video === 'string') return parseTutorialLink(`https://youtu.be/${value.video}`);
  if ('slug' in value && 'key' in value && validId(value.slug) && validId(value.key))
    return parseTutorialLink(`/projects/${value.slug}/tutorials/${value.key}`);
  return null;
}

export function postFromData(id: string, data: DocumentData, author: Maker, viewer: string, liked: boolean, reported: boolean): Post {
  const count = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : 0;
  return {
    id, author: makerIdentity(author), kind: data.kind === 'help' ? 'help' : 'make',
    stage: Object.hasOwn(makeStages, data.stage ?? '') ? data.stage : null,
    caption: publicText(data.caption, 1000) || '', createdAt: typeof data.createdAt === 'string' ? data.createdAt : '',
    photo: data.photo === true, tutorial: storedTutorial(data.tutorial), likes: count(data.likes),
    replyCount: count(data.replyCount), liked, reported, owner: data.authorId === viewer,
  };
}

export function reportId(postId: string, uid: string) {
  return `${postId}:${uid}`;
}

async function toPosts(db: Firestore, viewer: string, docs: QueryDocumentSnapshot[]) {
  if (!docs.length) return [];
  const users = [...new Set(docs.map(doc => doc.get('authorId')))].filter(validId);
  const [makers, likes, reports] = await Promise.all([
    users.length ? db.getAll(...users.map(id => db.collection(profilesCollection).doc(id))) : [],
    db.getAll(...docs.map(doc => doc.ref.collection('likes').doc(viewer))),
    db.getAll(...docs.map(doc => db.collection(reportsCollection).doc(reportId(doc.id, viewer)))),
  ]);
  const byId = new Map(makers.map(maker => [maker.id, makerFromData(maker.id, maker.data())]));
  const likedIds = new Set(likes.filter(like => like.exists).map(like => like.ref.parent.parent?.id));
  const reported = new Set(reports.filter(report => report.exists).map(report => report.id));
  return docs.map(doc => postFromData(doc.id, doc.data(), byId.get(doc.get('authorId')) ?? makerFromData(doc.get('authorId')),
    viewer, likedIds.has(doc.id), reported.has(reportId(doc.id, viewer))));
}

export function postOrderKey(prefix: string, date: string, postId: string) {
  return `${prefix}:${date}:${postId}`;
}

export async function listMemberPosts(db: Firestore, viewer: string, scope: { kind: PostKind } | { maker: string }, after?: string) {
  const field = 'kind' in scope ? 'feedKey' : 'makerKey';
  const prefix = `${'kind' in scope ? scope.kind : scope.maker}:`;
  const feed = db.collection(postsCollection).orderBy(field, 'desc').endAt(prefix);
  const cursor = after && after.length < 180 && after.startsWith(prefix) ? after : null;
  const pageSize = 18;
  const snapshot = await (cursor ? feed.startAfter(cursor) : feed.startAt(prefix + '~')).limit(pageSize + 1).get();
  const visible = snapshot.docs.slice(0, pageSize);
  return {
    posts: await toPosts(db, viewer, visible),
    next: snapshot.size > pageSize ? String(visible.at(-1)?.get(field)) : null,
  };
}

export async function readMemberPost(db: Firestore, viewer: string, id: string) {
  const snap = await db.collection(postsCollection).doc(id).get();
  if (!snap.exists) return null;
  return (await toPosts(db, viewer, [snap as QueryDocumentSnapshot]))[0];
}

export async function readPostReplies(db: Firestore, id: string): Promise<PostReply[]> {
  const replyDocs = await db.collection(postsCollection).doc(id).collection('replies').orderBy('createdAt', 'desc').limit(40).get();
  const ids = [...new Set(replyDocs.docs.map(doc => doc.get('authorId')))].filter(validId);
  const makers = ids.length ? await db.getAll(...ids.map(uid => db.collection(profilesCollection).doc(uid))) : [];
  const byId = new Map(makers.map(maker => [maker.id, makerFromData(maker.id, maker.data())]));
  return replyDocs.docs.reverse().map(doc => ({
    id: doc.id, author: makerIdentity(byId.get(doc.get('authorId')) ?? makerFromData(doc.get('authorId'))),
    text: publicText(doc.get('text'), 500) || '', createdAt: String(doc.get('createdAt') || ''),
  }));
}
