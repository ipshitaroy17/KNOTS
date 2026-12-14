'use client';

import { useState, type FormEvent } from 'react';

export default function PlannedImage({ proposalId, hasImage }: { proposalId: string; hasImage: boolean }) {
  const [showImage, setShowImage] = useState(hasImage);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const imageUrl = `/api/make/${encodeURIComponent(proposalId)}/image`;

  async function attach(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setMessage('');
    try {
      const response = await fetch(imageUrl, { method: 'POST', body: new FormData(form) });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setMessage(data?.error || 'Couldn’t attach the photo. Try again.');
        return;
      }
      form.reset();
      setShowImage(true);
      setMessage('Reference photo attached.');
    } catch {
      setMessage('Couldn’t attach the photo. Try again.');
    } finally {
      setPending(false);
    }
  }

  return <section className="w-full min-w-0 shrink-0 space-y-2 md:w-56" aria-label="Planned Image">
    <h2 className="font-display font-bold text-sm">Planned Image</h2>
    {showImage ? (
      // eslint-disable-next-line @next/next/no-img-element -- the owner-only route needs the browser session cookie.
      <img src={imageUrl} alt="Original reference photo" className="c w-full max-h-80 bg-pink object-contain"
        onError={() => setShowImage(false)} />
    ) : (
      <form onSubmit={attach} className="c flex flex-col items-start gap-2 bg-pink p-3 text-sm">
        <p>Attach the reference photo for this pattern.</p>
        <input type="file" name="file" aria-label="Reference photo" accept="image/jpeg,image/png,image/webp"
          className="w-full text-xs" required disabled={pending} />
        <button type="submit" className="tb bg-card text-xs" disabled={pending}>
          {pending ? 'Attaching…' : 'Attach photo'}
        </button>
      </form>
    )}
    {message && <p role="status" className="text-xs">{message}</p>}
  </section>;
}
