'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { makeStages, parsePost, postKinds, type Maker, type PostKind } from '@/lib/community/model';
import MakerAvatar from './MakerAvatar';
import CommunityIcon from './CommunityIcon';

export default function PostComposer({ maker, defaultKind, openInitially, sourceProject }: {
  maker: Maker; defaultKind: PostKind; openInitially: boolean; sourceProject?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(openInitially);
  const [kind, setKind] = useState(defaultKind);
  const [draft, setDraft] = useState<{ form: FormData; caption: string; stage: keyof typeof makeStages | null; hasTutorial: boolean; url: string | null } | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const previewUrl = draft?.url;

  useEffect(() => {
    if (draft) previewHeading.current?.focus();
  }, [draft]);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  function preview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const link = String(form.get('tutorial') || '').trim();
    if (link.startsWith(window.location.origin + '/')) form.set('tutorial', link.slice(window.location.origin.length));
    else form.set('tutorial', link);
    const { input, error: validation } = parsePost(form);
    if (!input) { setError(validation); return; }
    if (input.file && (!['image/jpeg', 'image/png', 'image/webp'].includes(input.file.type) || input.file.size > 5 * 1024 * 1024)) {
      setError('Choose a JPEG, PNG, or WebP photo up to 5 MiB.');
      return;
    }
    setError('');
    setDraft({ form, caption: input.caption, stage: input.stage, hasTutorial: Boolean(input.tutorial),
      url: input.file ? URL.createObjectURL(input.file) : null });
  }

  async function publish() {
    if (!draft || pending) return;
    setPending(true);
    setError('');
    try {
      const result = await fetch('/api/community/posts', { method: 'POST', body: draft.form });
      const data = await result.json();
      if (!result.ok || !data.id) { setError(data.error || 'Couldn’t publish this post.'); return; }
      router.replace(`/community/${data.id}`);
    } catch {
      setError('Couldn’t publish this post. Try again.');
    } finally {
      setPending(false);
    }
  }

  if (!open) return <button type="button" className="bt group inline-flex items-center gap-2 bg-pink self-start" onClick={() => setOpen(true)}><CommunityIcon kind="post" /> New post</button>;
  return <section className="c bg-butter p-4 sm:p-6" aria-label="New post">
    <form onSubmit={preview} hidden={Boolean(draft)}>
      <div className="space-y-4">
        <h2 className="dsp text-xl">{sourceProject ? 'Share to Community' : 'New post'}</h2>
        {sourceProject ? <><input type="hidden" name="sourceProject" value={sourceProject} /><input type="hidden" name="kind" value="make" /></>
          : <label className="block text-sm font-bold">Category
            <select name="kind" value={kind} onChange={event => setKind(event.target.value as PostKind)} className="in mt-1">
              <option value="make">Show &amp; Tell</option><option value="help">Stitch Help</option>
            </select>
          </label>}
        {kind === 'make' && <label className="block text-sm font-bold">Stage
          <select name="stage" className="in mt-1"><option value="finished">Finished make</option><option value="progress">Work in progress</option></select>
        </label>}
        <label className="block text-sm font-bold">{kind === 'make' ? 'Caption' : 'Question'}
          <textarea name="caption" rows={4} maxLength={1000} required className="in mt-1" />
        </label>
        <label className="block text-sm font-bold">{kind === 'make' ? 'Choose a separate photo to share' : 'Photo (optional)'}
          <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required={kind === 'make'} className="block w-full text-sm mt-2" />
        </label>
        <label className="block text-sm font-bold">Tutorial link (optional)
          <input name="tutorial" maxLength={400} placeholder="YouTube video or KNOTS lesson link" className="in mt-1" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="bt bg-pink">Preview post</button>
          {openInitially ? <a href={`/community?tab=${defaultKind}`} className="tb bg-card">Cancel</a>
            : <button type="button" className="tb bg-card" onClick={() => { setOpen(false); setError(''); }}>Cancel</button>}
        </div>
      </div>
    </form>
    {draft && <div className="space-y-3">
      <h2 className="dsp text-xl" ref={previewHeading} tabIndex={-1}>Preview post</h2>
      <p className="text-sm">Visible to signed-in KNOTS members after you publish.</p>
      <div className="c bg-card space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-3"><MakerAvatar maker={maker} /><strong>{maker.name}</strong>
          <span className="tag bg-butter text-xs">{draft.stage ? makeStages[draft.stage] : postKinds[kind]}</span>
        </div>
        {draft.url && (
          // eslint-disable-next-line @next/next/no-img-element -- local photo preview.
          <img src={draft.url} alt="Photo you selected to share" className="max-h-[32rem] w-full rounded-lg bg-cream object-contain" />
        )}
        <p className="whitespace-pre-wrap break-words">{draft.caption}</p>
        {draft.hasTutorial && <span className="tag bg-sage text-xs">Try this tutorial</span>}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="bt group inline-flex items-center gap-2 bg-pink" disabled={pending} onClick={() => void publish()}><CommunityIcon kind="send" /> {pending ? 'Publishing…' : 'Publish post'}</button>
        <button type="button" className="tb bg-card" disabled={pending} onClick={() => { setDraft(null); setError(''); }}>Back to edit</button>
      </div>
    </div>}
    {error && <p role="alert" className="mt-3 text-sm font-bold">{error}</p>}
  </section>;
}
