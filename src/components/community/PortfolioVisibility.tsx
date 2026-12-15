'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { setDirectoryVisibility } from '@/app/sell/actions';

export default function PortfolioVisibility({ visible }: { visible: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  function update() {
    setError('');
    startTransition(async () => {
      try {
        const result = await setDirectoryVisibility(!visible);
        if (!result.ok) setError(result.error || 'Couldn’t change creator visibility.');
      } catch {
        setError('Couldn’t change creator visibility. Try again.');
      }
    });
  }

  return <section className="c space-y-3 bg-lilac p-5" aria-labelledby="creator-visibility">
    <h2 id="creator-visibility" className="dsp text-xl">Become a creator</h2>
    <p className="text-sm">Join to show your portfolio and published listings in the Creators directory. You can leave the directory any time without deleting your work.</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={pending} onClick={update} className="tb bg-butter">
        {pending ? 'Saving…' : visible ? 'Leave Creators directory' : 'Join Creators directory'}
      </button>
      <Link href="/sell" className="tb bg-card">Seller tools →</Link>
    </div>
    <p role="status" className="text-sm font-bold">{visible ? 'Listed in Creators' : 'Not listed in Creators'}</p>
    {error && <p role="alert" className="text-sm">{error}</p>}
  </section>;
}
