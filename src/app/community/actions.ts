'use server';

import { revalidatePath } from 'next/cache';
import { getMemberContext, postsCollection, reportId, reportsCollection, sharedPhotosCollection } from '@/lib/community/data';
import { makerPortfolioPath, publicText, reportReasons, validId } from '@/lib/community/model';
import { deleteSharedObject } from '@/lib/community/photos';
import { recordCommunityAlert } from '@/lib/community/inbox';

type Result = { success: true; message?: string } | { success: false; error: string };

function failure(error: string): Result {
  return { success: false, error };
}

export async function toggleCommunityLikeAction(postId: string, liked: boolean): Promise<Result> {
  const member = await getMemberContext();
  if (!member || !validId(postId) || typeof liked !== 'boolean') return failure('This post is unavailable.');
  try {
    const { db, uid } = member;
    const ref = db.collection(postsCollection).doc(postId);
    const like = ref.collection('likes').doc(uid);
    const changed = await db.runTransaction(async transaction => {
      const [post, existing] = await transaction.getAll(ref, like);
      if (!post.exists) return false;
      if (liked !== existing.exists) {
        if (liked) {
          await recordCommunityAlert(transaction, db, { kind: 'like', recipient: post.get('authorId'), actor: uid, postId, eventId: uid });
          transaction.create(like, { createdAt: new Date().toISOString() });
        }
        else transaction.delete(like);
        transaction.update(ref, { likes: Math.max(0, (Number(post.get('likes')) || 0) + (liked ? 1 : -1)) });
      }
      return true;
    });
    if (!changed) return failure('This post is unavailable.');
    refreshCommunity(postId);
    return { success: true };
  } catch {
    return failure('Couldn’t update your like.');
  }
}

export async function addCommunityCommentAction(postId: string, text: string): Promise<Result> {
  const member = await getMemberContext();
  if (!member || !validId(postId)) return failure('This post is unavailable.');
  const reply = publicText(text, 500);
  if (!reply) return failure('Write a reply of up to 500 characters without email addresses.');
  try {
    const { db, uid } = member;
    const ref = db.collection(postsCollection).doc(postId);
    const created = await db.runTransaction(async transaction => {
      const post = await transaction.get(ref);
      if (!post.exists) return false;
      const replyRef = ref.collection('replies').doc();
      await recordCommunityAlert(transaction, db, { kind: 'reply', recipient: post.get('authorId'), actor: uid, postId, eventId: replyRef.id });
      transaction.create(replyRef, { authorId: uid, text: reply, createdAt: new Date().toISOString() });
      transaction.update(ref, { replyCount: (Number(post.get('replyCount')) || 0) + 1 });
      return true;
    });
    if (!created) return failure('This post is unavailable.');
    refreshCommunity(postId);
    return { success: true };
  } catch {
    return failure('Couldn’t save your reply.');
  }
}

export async function reportCommunityPostAction(postId: string, reason: string): Promise<Result> {
  const member = await getMemberContext();
  if (!member || !validId(postId)) return failure('This post is unavailable.');
  if (!reportReasons.some(option => option === reason)) return failure('Choose a reason for the report.');
  try {
    const { db, uid } = member;
    const postRef = db.collection(postsCollection).doc(postId);
    const report = db.collection(reportsCollection).doc(reportId(postId, uid));
    const status = await db.runTransaction(async transaction => {
      const [post, existing] = await transaction.getAll(postRef, report);
      if (!post.exists || post.get('authorId') === uid) return 'unavailable';
      if (existing.exists) return 'already';
      transaction.create(report, {
        postId, reporterId: uid, authorId: post.get('authorId'), reason,
        caption: post.get('caption'), createdAt: new Date().toISOString(),
      });
      return 'saved';
    });
    if (status === 'unavailable') return failure('This post is unavailable for reporting.');
    refreshCommunity(postId);
    return { success: true, message: status === 'already' ? 'You already submitted a report.' : 'Report submitted privately.' };
  } catch {
    return failure('Couldn’t submit the report.');
  }
}

export async function deleteCommunityPostAction(postId: string): Promise<Result> {
  const member = await getMemberContext();
  if (!member || !validId(postId)) return failure('This post is unavailable.');
  try {
    const { db, uid, app } = member;
    const ref = db.collection(postsCollection).doc(postId);
    const removed = await db.runTransaction(async transaction => {
      const post = await transaction.get(ref);
      if (!post.exists || post.get('authorId') !== uid) return null;
      transaction.delete(ref);
      if (post.get('photo') === true && post.get('inStorage') !== true) {
        transaction.delete(db.collection(sharedPhotosCollection).doc(postId));
      }
      return { inStorage: post.get('inStorage') === true };
    });
    if (!removed) return failure('Only the author can delete this post.');
    // The parent is already gone, so reads and interactions are denied during cleanup.
    await Promise.allSettled([
      db.recursiveDelete(ref),
      removed.inStorage ? deleteSharedObject(app, postId) : Promise.resolve(),
    ]);
    refreshCommunity(postId);
    revalidatePath('/community/portfolio');
    revalidatePath(makerPortfolioPath(uid));
    return { success: true };
  } catch {
    return failure('Couldn’t delete this post.');
  }
}

function refreshCommunity(postId: string) {
  revalidatePath('/community');
  revalidatePath(`/community/${postId}`);
}
