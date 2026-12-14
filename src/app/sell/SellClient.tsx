'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { changeListingStatus, setDirectoryVisibility } from './actions';
import { categories, displayPrice, type SellerListing } from '@/lib/showcase/model';
import ListingEditor from '@/components/showcase/ListingEditor';
import ListingPhoto from '@/components/showcase/ListingPhoto';

export default function SellClient({ visible, listings }: { visible: boolean; listings: SellerListing[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<SellerListing | 'new' | null>(null);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  function update(task: () => Promise<{ ok: boolean; error?: string }>, success: string) {
    setMessage('');
    setError('');
    startTransition(async () => {
      try {
        const result = await task();
        if (!result.ok) { setError(result.error || 'Couldn’t save changes.'); return; }
        setMessage(success);
        router.refresh();
      } catch {
        setError('Couldn’t save changes. Try again.');
      }
    });
  }

  return <div className="mx-auto max-w-4xl space-y-5 pb-12">
    <h1 className="dsp text-3xl sm:text-5xl">Seller Tools</h1>
    <section className="c space-y-3 bg-lilac p-4 sm:p-6">
      <h2 className="dsp text-xl">Creator directory</h2>
      <p className="text-sm">{visible ? 'Your approved maker profile and published listings appear in Creators.'
        : 'Join Creators to share your maker profile and published listings with signed-in members.'}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={visible} disabled={pending} className="bt bg-pink"
          onClick={() => update(() => setDirectoryVisibility(!visible), visible ? 'Hidden from Creators.' : 'Visible in Creators.')}>
          {visible ? 'Leave creator directory' : 'Join creator directory'}
        </button>
        <Link className="tb bg-card" href="/profile">Edit maker profile</Link>
      </div>
    </section>
    {message && <p role="status" className="text-sm font-bold">{message}</p>}
    {error && <p role="alert" className="text-sm font-bold">{error}</p>}
    <section className="space-y-4" aria-labelledby="my-listings">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="my-listings" className="dsp text-2xl">My listings</h2>
        {!editing && <button type="button" className="bt bg-pink" onClick={() => setEditing('new')}>New listing</button>}
      </div>
      {editing && <ListingEditor key={editing === 'new' ? 'new' : editing.id} listing={editing === 'new' ? null : editing}
        onClose={() => setEditing(null)} onSave={() => {
          setEditing(null);
          setMessage('Listing saved.');
          router.refresh();
        }} />}
      {!listings.length && !editing && <p className="c bg-card p-5">Create a private draft for your first finished make or pattern.</p>}
      <ul className="grid gap-4 sm:grid-cols-2">
        {listings.map(listing => <li key={listing.id} className="c min-w-0 space-y-3 bg-card p-4">
          <span className="tag bg-butter text-xs capitalize">{listing.status === 'published' && !visible ? 'Published · hidden from directory' : listing.status}</span>
          {listing.photoIds[0] && <ListingPhoto listingId={listing.id} photoId={listing.photoIds[0]} tile />}
          <h3 className="dsp break-words text-xl">{listing.title}</h3>
          <p className="text-sm">{categories[listing.category]}{listing.price ? ` · ${displayPrice(listing.price)}` : ''}</p>
          <div className="flex flex-wrap gap-2">
            {listing.status === 'archived' ? <button type="button" disabled={pending || Boolean(editing)} className="tb bg-pink"
              onClick={() => update(() => changeListingStatus(listing.id, 'draft', listing.version), 'Reopened as a private draft.')}>Reopen as draft</button>
              : <>
                <button type="button" disabled={pending || Boolean(editing)} className="tb bg-pink"
                  onClick={() => { setEditing(listing); window.scrollTo({ top: 0, behavior: 'instant' }); }}>Edit &amp; preview</button>
                <button type="button" disabled={pending || Boolean(editing)} className="tb bg-card"
                  onClick={() => update(() => changeListingStatus(listing.id, 'archived', listing.version), 'Listing archived.')}>Archive listing</button>
                {listing.status === 'published' && visible && <Link href={`/creators/listings/${listing.id}`} className="tb bg-butter">View listing</Link>}
              </>}
          </div>
        </li>)}
      </ul>
    </section>
  </div>;
}
