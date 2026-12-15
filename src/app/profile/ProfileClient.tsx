'use client';

import Link from 'next/link';
import { useState, useTransition, type FormEvent } from 'react';
import { updateUserProfileAction } from './actions';
import { avatars, makerPortfolioPath, type Maker } from '@/lib/community/model';
import MakerAvatar from '@/components/community/MakerAvatar';

export default function ProfileClient({ maker, owner }: { maker: Maker; owner: boolean }) {
  const [open, setOpen] = useState(false);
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
        const result = await updateUserProfileAction(form);
        if (!result.success) { setError(result.error || 'Couldn’t save your profile.'); return; }
        setOpen(false);
        setNotice('Maker profile saved.');
      } catch {
        setError('Couldn’t save your profile. Try again.');
      }
    });
  }

  return <section className="c min-w-0 space-y-4 bg-pink p-5 sm:p-7">
    <div className="flex flex-wrap items-center gap-4">
      <MakerAvatar maker={maker} large />
      <div className="min-w-0 flex-1">
        {owner ? <h2 className="dsp break-words text-3xl sm:text-4xl">{maker.name}</h2> : <h1 className="dsp break-words text-3xl sm:text-4xl">{maker.name}</h1>}
        {maker.bio && <p className="mt-2 whitespace-pre-wrap break-words">{maker.bio}</p>}
        {maker.tags.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">
          {maker.tags.map(tag => <li key={tag} className="tag bg-butter text-xs">{tag}</li>)}
        </ul>}
      </div>
    </div>
    {owner && <div className="flex flex-wrap gap-2">
      <button type="button" aria-expanded={open} className="tb bg-butter" onClick={() => { setOpen(!open); setError(''); }}>Edit creator portfolio</button>
      <Link href={makerPortfolioPath(maker.id)} className="tb bg-card">View as a member</Link>
    </div>}
    {owner && open && <form onSubmit={save} className="c space-y-3 bg-card p-4">
      <p className="text-sm">Your maker name, bio, avatar, and tags are shown on your community portfolio. They are separate from your private KNOTS account.</p>
      <label className="block text-sm font-bold">Display name<input name="name" required maxLength={50} defaultValue={maker.name} className="in mt-1" /></label>
      <label className="block text-sm font-bold">Avatar<select name="avatar" defaultValue={maker.avatar} className="in mt-1">
        {Object.entries(avatars).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <label className="block text-sm font-bold">Short bio<textarea name="bio" maxLength={200} defaultValue={maker.bio} className="in mt-1" rows={3} /></label>
      <label className="block text-sm font-bold">Maker tags (optional, separated by commas)
        <input name="tags" maxLength={140} defaultValue={maker.tags.join(', ')} className="in mt-1" />
      </label>
      <button type="submit" className="bt bg-sage" disabled={pending}>{pending ? 'Saving…' : 'Save maker profile'}</button>
      {error && <p role="alert" className="text-sm">{error}</p>}
    </form>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
  </section>;
}
