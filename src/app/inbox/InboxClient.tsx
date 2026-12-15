'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { readInbox } from '@/lib/community/inbox';
import { refreshUnreadInboxEvent } from '@/components/layout/useUnreadInbox';
import { markInboxRead } from './actions';

export default function InboxClient({ items, unread, next }: Awaited<ReturnType<typeof readInbox>>) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const router = useRouter();
  function mark(id?: string) {
    setError('');
    startTransition(async () => {
      try {
        const result = await markInboxRead(id);
        if (result.ok) {
          window.dispatchEvent(new Event(refreshUnreadInboxEvent));
          router.refresh();
        }
        else setError('Couldn’t mark notifications as read.');
      } catch {
        setError('Couldn’t mark notifications as read.');
      }
    });
  }

  return <div className="mx-auto max-w-3xl space-y-5 pb-12">
    <h1 className="dsp text-3xl sm:text-5xl">Inbox</h1>
    <div className="flex flex-wrap items-center gap-2">
      <p className="tag bg-butter" role="status">{unread} unread</p>
      {!!unread && <button type="button" className="tb bg-pink" disabled={pending} onClick={() => mark()}>Mark all as read</button>}
      <Link href="/settings#inbox-settings" className="tb bg-card">Notification settings</Link>
    </div>
    {error && <p role="alert">{error}</p>}
    {!items.length && <p className="c bg-card p-5">Replies and likes on your Community posts will appear here.</p>}
    <ul className="space-y-3">
      {items.map(item => <li key={item.id} className={`c space-y-3 p-4 ${item.unread ? 'bg-butter ring-2 ring-pink ring-offset-2 ring-offset-cream' : 'bg-card'}`}>
        {item.unread && <span className="tag inline-flex items-center gap-1.5 bg-pink text-xs"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-ink" /> New</span>}
        <p className="break-words"><strong>{item.actor}</strong> {item.kind === 'like' ? 'liked your post.' : 'replied to your post.'}</p>
        <time dateTime={item.date} className="block text-xs">
          {new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(item.date))}
        </time>
        <div className="flex flex-wrap items-center gap-2">
          {item.postId ? <Link href={`/community/${item.postId}`} className="tb bg-lilac text-sm">Open post →</Link>
            : <span className="text-sm">Post unavailable</span>}
          {item.unread && <button type="button" className="tb bg-card text-sm" disabled={pending}
            onClick={() => mark(item.id)}>Mark as read</button>}
        </div>
      </li>)}
    </ul>
    {next && <Link href={`/inbox?${new URLSearchParams({ before: next })}`} className="tb inline-flex bg-card">Older notifications →</Link>}
  </div>;
}
