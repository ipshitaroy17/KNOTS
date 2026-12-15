'use client';

import { useState, useTransition, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { addCommunityCommentAction, deleteCommunityPostAction, reportCommunityPostAction, toggleCommunityLikeAction } from '@/app/community/actions';
import { makerPortfolioPath, makeStages, postKinds, reportReasons, tutorialPath, type Post, type PostReply } from '@/lib/community/model';
import MakerAvatar from './MakerAvatar';
import CommunityIcon from './CommunityIcon';

export function Photo({ id, alt, tile = false }: { id: string; alt: string; tile?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the members-only route needs the session cookie.
    <img src={`/api/community/posts/${id}/photo`} alt={alt} loading="lazy"
      className={`w-full bg-cream ${tile ? 'aspect-square object-cover' : 'max-h-[34rem] rounded-xl object-contain'}`} />
  );
}

export default function PostCard({ post, replies }: { post: Post; replies?: PostReply[] }) {
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const router = useRouter();

  function run(action: () => Promise<{ success: boolean; error?: string; message?: string }>, onSuccess?: () => void) {
    setError('');
    setNotice('');
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.success) { setError(result.error || 'Couldn’t save this change.'); return; }
        setNotice(result.message || '');
        onSuccess?.();
        router.refresh();
      } catch {
        setError('Couldn’t save this change. Try again.');
      }
    });
  }

  function reply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const text = String(new FormData(form).get('reply') || '');
    run(() => addCommunityCommentAction(post.id, text), () => form.reset());
  }

  return <article className="c min-w-0 space-y-4 bg-card p-4 sm:p-6">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <Link href={makerPortfolioPath(post.author.id)} className="inline-flex min-w-0 items-center gap-3 font-display font-bold hover:underline">
        <MakerAvatar maker={post.author} /><span className="break-words">{post.author.name}</span>
      </Link>
      <span className={`tag text-xs ${post.kind === 'make' ? 'bg-pink' : 'bg-butter'}`}>{post.stage ? makeStages[post.stage] : postKinds[post.kind]}</span>
    </header>
    {post.photo && <Photo id={post.id} alt="Photo shared with this post" />}
    <p className="whitespace-pre-wrap break-words">{post.caption}</p>
    {post.tutorial && <Link className="tb inline-flex bg-sage text-sm" href={tutorialPath(post.tutorial)}>Try this tutorial →</Link>}
    <div className="flex flex-wrap gap-2">
      <button type="button" aria-pressed={post.liked} disabled={pending} onClick={() => run(() => toggleCommunityLikeAction(post.id, !post.liked))}
        className={`tb group inline-flex items-center gap-2 text-sm ${post.liked ? 'bg-pink' : 'bg-card'}`}><CommunityIcon kind="like" active={post.liked} /> Like · {post.likes}</button>
      {replies ? <a href="#replies" className="tb group inline-flex items-center gap-2 bg-butter text-sm"><CommunityIcon kind="reply" /> Replies · {post.replyCount}</a>
        : <Link href={`/community/${post.id}#replies`} className="tb group inline-flex items-center gap-2 bg-butter text-sm"><CommunityIcon kind="reply" /> Replies · {post.replyCount}</Link>}
      {post.owner
        ? <button type="button" aria-expanded={deleteOpen} onClick={() => setDeleteOpen(!deleteOpen)} className="tb bg-card text-sm">Delete post</button>
        : post.reported ? <span className="self-center text-xs font-bold">Report submitted</span>
          : <button type="button" aria-expanded={reportOpen} onClick={() => setReportOpen(!reportOpen)} className="tb group inline-flex items-center gap-2 bg-card text-sm"><CommunityIcon kind="report" /> Report</button>}
    </div>
    {deleteOpen && <div className="c bg-pink p-3 space-y-2">
      <p className="text-sm">Delete this post from Community and My Makes?</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="tb bg-card text-sm" onClick={() => setDeleteOpen(false)}>Keep post</button>
        <button type="button" className="tb bg-butter text-sm" disabled={pending} onClick={() => run(() => deleteCommunityPostAction(post.id), () => {
          setDeleteOpen(false);
          if (replies) router.replace(`/community?tab=${post.kind}`);
        })}>Confirm delete</button>
      </div>
    </div>}
    {reportOpen && !post.reported && <form className="c space-y-2 bg-butter p-3" onSubmit={event => {
      event.preventDefault();
      const reason = String(new FormData(event.currentTarget).get('reason') || '');
      run(() => reportCommunityPostAction(post.id, reason), () => setReportOpen(false));
    }}>
      <label className="block text-sm font-bold">Report reason
        <select className="in mt-1" name="reason" required defaultValue="">
          <option value="" disabled>Choose a reason</option>
          {reportReasons.map(reason => <option key={reason}>{reason}</option>)}
        </select>
      </label>
      <button type="submit" className="tb bg-card text-sm" disabled={pending}>Submit private report</button>
    </form>}
    {replies && <section id="replies" className="space-y-3 border-t-2 border-dashed border-ink/40 pt-4">
      <h2 className="dsp text-xl">Replies</h2>
      {replies.length ? <ol className="space-y-3">
        {replies.map(item => <li key={item.id} className="c bg-butter p-3">
          <Link href={makerPortfolioPath(item.author.id)} className="inline-flex items-center gap-2 font-bold hover:underline">
            <MakerAvatar maker={item.author} />{item.author.name}
          </Link>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm">{item.text}</p>
        </li>)}
      </ol> : <p className="text-sm">No replies yet.</p>}
      {post.replyCount > replies.length && <p className="text-sm">Showing the latest {replies.length} replies.</p>}
      <form onSubmit={reply} className="space-y-2">
        <label className="block text-sm font-bold">Write a reply
          <textarea name="reply" maxLength={500} required rows={2} className="in mt-1" />
        </label>
        <button type="submit" className="tb group inline-flex items-center gap-2 bg-sage text-sm" disabled={pending}><CommunityIcon kind="send" /> Send reply</button>
      </form>
    </section>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {error && <p role="alert" className="text-sm font-bold">{error}</p>}
  </article>;
}
