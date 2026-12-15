'use client';

import Link from 'next/link';
import { useState, useTransition, type FormEvent } from 'react';
import { updateAccountDisplayName } from './actions';

export default function AccountProfileClient({ displayName }: { displayName: string }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(displayName);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError('');
    setNotice('');
    startTransition(async () => {
      try {
        const result = await updateAccountDisplayName(form);
        if (!result.success) { setError(result.error); return; }
        setName(result.name);
        setOpen(false);
        setNotice('Display name updated.');
      } catch {
        setError('Couldn’t save your display name. Try again.');
      }
    });
  }

  return <div className="mx-auto max-w-3xl space-y-5 pb-12">
    <h1 className="dsp text-3xl sm:text-5xl">My KNOTS profile</h1>
    <section className="c min-w-0 space-y-4 bg-pink p-5 sm:p-7">
      <div>
        <p className="text-sm font-bold">Display name</p>
        <h2 className="dsp break-words text-3xl">{name || 'KNOTS Member'}</h2>
        <p className="mt-2 text-sm">This is the name on your dashboard. Changes here don’t change your Google account or maker portfolio.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-expanded={open} className="tb bg-butter" onClick={() => { setOpen(!open); setError(''); }}>Edit display name</button>
        <Link href="/settings" className="tb bg-card">Account settings</Link>
      </div>
      {open && <form onSubmit={save} className="c space-y-3 bg-card p-4">
        <label className="block text-sm font-bold">Display name
          <input name="displayName" autoComplete="nickname" required maxLength={50} defaultValue={name} className="in mt-1" />
        </label>
        <button type="submit" className="tb bg-sage" disabled={pending}>{pending ? 'Saving…' : 'Save display name'}</button>
        {error && <p role="alert" className="text-sm">{error}</p>}
      </form>}
      {notice && <p role="status" className="text-sm">{notice}</p>}
    </section>
    <section className="c space-y-3 bg-lilac p-5">
      <h2 className="dsp text-xl">Share what you make</h2>
      <p className="text-sm">Your creator portfolio is separate from your KNOTS account.</p>
      <Link href="/community/portfolio" className="tb inline-flex bg-card">Open Portfolio →</Link>
    </section>
  </div>;
}
