import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { connection } from 'next/server';
import PostCard from '@/components/community/PostCard';
import { getMemberContext, readMemberPost, readPostReplies } from '@/lib/community/data';
import { postKinds, validId } from '@/lib/community/model';

export const instant = false;

export default async function CommunityPostPage({ params }: { params: Promise<{ postId: string }> }) {
  await connection();
  const { postId } = await params;
  if (!validId(postId)) notFound();
  const member = await getMemberContext();
  if (!member) redirect('/login?redirect=/community');
  const post = await readMemberPost(member.db, member.uid, postId);
  if (!post) notFound();
  const replies = await readPostReplies(member.db, postId);
  return <div className="mx-auto w-full max-w-3xl space-y-5 pb-12">
    <Link href={`/community?tab=${post.kind}`} className="tb inline-flex bg-card">← {postKinds[post.kind]}</Link>
    <h1 className="sr-only">Community post</h1>
    <PostCard post={post} replies={replies} />
  </div>;
}
