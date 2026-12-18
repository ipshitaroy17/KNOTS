'use client';

import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import type { UserSettings } from '@/lib/firebase/types';
import { saveUserSettingsAction, type SettingsSummary } from './actions';

function ToggleSwitch({ label, checked, pending, onChange }: {
  label: string; checked: boolean; pending: boolean; onChange: (value: boolean) => void;
}) {
  return <div className="flex items-center justify-between gap-3">
    <span className="text-sm font-bold">{label}</span>
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      disabled={pending} className="sw"><i /></button>
  </div>;
}

export default function SettingsClient({ initialSettings, summary }: { initialSettings: UserSettings; summary?: SettingsSummary }) {
  const [settings, setSettings] = useState(initialSettings);
  const [notice, setNotice] = useState('');
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    document.body.classList.toggle('hc', settings.high_contrast === true);
  }, [settings.high_contrast]);

  function persist(patch: Partial<UserSettings>) {
    setNotice('');
    startTransition(async () => {
      try {
        const result = await saveUserSettingsAction(patch);
        if (result.success) {
          setSettings(current => ({ ...current, ...patch }));
          setNotice('Saved');
        } else setNotice(result.error || 'Couldn’t save settings.');
      } catch {
        setNotice('Couldn’t save settings. Try again.');
      }
    });
  }

  return <div className="w-full space-y-5 pb-12">
    <h1 className="dsp text-3xl sm:text-5xl">Settings</h1>
    {notice && <p role="status" className="text-sm font-bold">{notice}</p>}
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      <section className="c space-y-3 bg-lilac p-5">
        <h2 className="dsp text-2xl">Your learning preferences</h2>
        {summary && (
          <dl className="divide-y divide-ink/15 rounded-xl border border-ink/15 bg-card/70 px-3 text-sm leading-snug">
            {[
              ['Skill level', summary.experienceLabel],
              ['Learning style', summary.learningModeLabel],
              ['Interested in', summary.interestsLabel],
            ].map(([label, value]) => (
              <div key={label} className="grid gap-x-3 gap-y-0.5 py-2 min-[360px]:grid-cols-[7rem_minmax(0,1fr)]">
                <dt className="text-xs font-semibold text-ink/75">{label}</dt>
                <dd className="min-w-0 font-semibold [overflow-wrap:anywhere]">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        <Link href="/onboarding?edit=true" className="tb inline-flex bg-butter">Edit learning preferences</Link>
        <div className="space-y-2">
          <p className="text-sm font-bold">Stitch terms</p>
          <div role="group" aria-label="Stitch terms" className="flex flex-wrap gap-2">
            {(['US', 'UK'] as const).map(terms => (
              <button type="button" key={terms} className={`tb ${(settings.stitch_terms || 'US') === terms ? 'on bg-butter' : 'bg-card'}`}
                aria-pressed={(settings.stitch_terms || 'US') === terms} disabled={pending}
                onClick={() => persist({ stitch_terms: terms })}>{terms} terms</button>
            ))}
          </div>
        </div>
      </section>
      <section id="inbox-settings" className="c space-y-4 bg-butter p-5">
        <h2 className="dsp text-2xl">Inbox notifications</h2>
        <ToggleSwitch label="Replies to my posts" checked={settings.replies !== false} pending={pending}
          onChange={replies => persist({ replies })} />
        <ToggleSwitch label="Likes on my posts" checked={settings.likes !== false} pending={pending}
          onChange={likes => persist({ likes })} />
        <p className="text-sm">These choices apply to new notifications.</p>
      </section>
      <section className="c space-y-3 bg-pink p-5">
        <h2 className="dsp text-2xl">Creator visibility</h2>
        <Link href="/sell" className="tb inline-flex bg-card">Manage directory visibility in Seller Tools →</Link>
      </section>
      <section className="c space-y-4 bg-card p-5">
        <h2 className="dsp text-2xl">Account details</h2>
        {summary && <dl className="grid gap-2 sm:grid-cols-3">
          {[
            ['Display name', summary.displayName],
            ['Member since', summary.memberSince ?? 'Not available'],
            ['Account status', 'Active member'],
          ].map(([label, value]) => (
            <div key={label} className="c min-w-0 bg-sage p-3">
              <dt className="text-xs font-bold uppercase">{label}</dt>
              <dd className="break-words font-bold">{value}</dd>
            </div>
          ))}
        </dl>}
        <Link href="/profile" className="tb inline-flex bg-lilac">Edit my KNOTS profile</Link>
        <ToggleSwitch label="Stronger outlines" checked={settings.high_contrast === true} pending={pending}
          onChange={high_contrast => persist({ high_contrast })} />
        <form action="/auth/signout" method="POST">
          <button type="submit" className="bt bg-pink">Log out</button>
        </form>
      </section>
    </div>
  </div>;
}
