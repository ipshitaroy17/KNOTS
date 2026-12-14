'use client';

import { useCallback, useState, type ChangeEvent, type FormEvent } from 'react';
import { categories, currencies, displayPrice, parseListing, type SellerListing } from '@/lib/showcase/model';
import ListingPhoto from './ListingPhoto';

const maxPhotos = 3;
const maxPhotoBytes = 5 * 1024 * 1024;
const acceptedPhotoTypes = ['image/jpeg', 'image/png', 'image/webp'];

function photoKey(file: File) {
  return JSON.stringify([file.name, file.size, file.lastModified]);
}

function SelectedPhoto({ file, label, tile = false }: { file: File; label: string; tile?: boolean }) {
  const connectPhoto = useCallback((image: HTMLImageElement | null) => {
    if (!image) return;
    const url = URL.createObjectURL(file);
    image.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // eslint-disable-next-line @next/next/no-img-element -- the photo is a local file until the listing is saved.
  return <img ref={connectPhoto} alt={label} className={`w-full rounded-lg ${tile ? 'aspect-square object-cover' : 'max-h-[30rem] object-contain'}`} />;
}

export default function ListingEditor({ listing, onSave, onClose }: {
  listing: SellerListing | null; onSave: () => void; onClose: () => void;
}) {
  const [kept, setKept] = useState(listing?.photoIds ?? []);
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoError, setPhotoError] = useState('');
  const [draft, setDraft] = useState<{
    form: FormData; input: NonNullable<ReturnType<typeof parseListing>['input']>;
  } | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const photoCount = kept.length + photos.length;

  function addPhotos(event: ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';
    if (!chosen.length) return;
    if (chosen.some(file => !file.size || file.size > maxPhotoBytes || !acceptedPhotoTypes.includes(file.type))) {
      setPhotoError('Choose JPEG, PNG, or WebP photos up to 5 MiB each.');
      return;
    }
    const next = [...new Map([...photos, ...chosen].map(file => [photoKey(file), file])).values()];
    if (kept.length + next.length > maxPhotos) {
      setPhotoError('You can add up to three product photos. Remove a photo or select fewer files.');
      return;
    }
    setPhotos(next);
    setPhotoError('');
  }

  function preview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.set('status', 'draft');
    for (const id of kept) form.append('keep', id);
    for (const photo of photos) form.append('photo', photo);
    const result = parseListing(form);
    if (!result.input) { setError(result.error); return; }
    setError('');
    setDraft({ form, input: result.input });
  }

  async function save(status: 'draft' | 'published') {
    if (!draft || pending) return;
    draft.form.set('status', status);
    const validation = parseListing(draft.form);
    if (!validation.input) { setError(validation.error); return; }
    setPending(true);
    setError('');
    try {
      const res = await fetch('/api/showcase/listings', { method: 'POST', body: draft.form });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error || 'Couldn’t save this listing.');
        return;
      }
      onSave();
    } catch {
      setError('Couldn’t save this listing. Try again.');
    } finally {
      setPending(false);
    }
  }

  return <section className="c space-y-4 bg-butter p-4 sm:p-6">
    <form onSubmit={preview} hidden={Boolean(draft)}>
      <div className="space-y-4">
        <h2 className="dsp text-xl">{listing ? 'Edit listing' : 'New listing'}</h2>
        <input type="hidden" name="id" value={listing?.id || ''} />
        <input type="hidden" name="version" value={listing?.version || 0} />
        <fieldset className="c min-w-0 space-y-3 bg-card p-3 sm:p-4">
          <legend className="px-2 text-sm font-bold">Product photos</legend>
          <p id="product-photo-help" className="text-sm">Add a picture of the finished item or a sample made from your pattern. Listings need one photo to publish. You can add up to three JPEG, PNG, or WebP files, 5 MiB each.</p>
          {photoCount > 0 && <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {listing && kept.map((id, index) => <div key={id} className="min-w-0 space-y-2">
              <ListingPhoto listingId={listing.id} photoId={id} tile />
              <button type="button" className="tb bg-cream text-xs" aria-label={`Remove saved photo ${index + 1}`}
                onClick={() => { setKept(kept.filter(photo => photo !== id)); setPhotoError(''); }}>Remove photo</button>
            </div>)}
            {photos.map((file, index) => <div key={photoKey(file)} className="min-w-0 space-y-2">
              <SelectedPhoto file={file} label={`New product photo ${index + 1}`} tile />
              <button type="button" className="tb bg-cream text-xs" aria-label={`Remove new photo ${index + 1}`}
                onClick={() => { setPhotos(photos.filter(photo => photo !== file)); setPhotoError(''); }}>Remove photo</button>
            </div>)}
          </div>}
          {photoCount < maxPhotos && <label className="inline-flex cursor-pointer">
            <input type="file" multiple accept={acceptedPhotoTypes.join(',')} onChange={addPhotos}
              aria-describedby="product-photo-help" className="peer sr-only" />
            <span className="bt bg-pink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2">
              {photoCount ? 'Add another photo' : 'Add product photo'}
            </span>
          </label>}
          <p role="status" className="text-xs">{photoCount} of {maxPhotos} photos added</p>
          {photoError && <p role="alert" className="text-sm font-bold">{photoError}</p>}
        </fieldset>
        <label className="block text-sm font-bold">Listing title
          <input name="title" className="in mt-1" required maxLength={80} defaultValue={listing?.title} />
        </label>
        <label className="block text-sm font-bold">Category
          <select name="category" className="in mt-1" defaultValue={listing?.category || 'make'}>
            {Object.entries(categories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label className="block text-sm font-bold">Description
          <textarea name="description" rows={4} className="in mt-1" required maxLength={1000} defaultValue={listing?.description} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-bold">Price (optional)
            <input name="price" inputMode="decimal" className="in mt-1" maxLength={10}
              defaultValue={listing?.price ? (listing.price.minor / 100).toFixed(2) : ''} />
          </label>
          <label className="block text-sm font-bold">Currency
            <select name="currency" className="in mt-1" defaultValue={listing?.price?.currency || ''}>
              <option value="">Select currency</option>{currencies.map(code => <option key={code}>{code}</option>)}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="bt bg-pink" type="submit">Preview listing</button>
          <button className="tb bg-card" type="button" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </form>
    {draft && <div className="space-y-4">
      <h2 className="dsp text-xl">Listing preview</h2>
      <div className="c space-y-3 bg-card p-4">
        <span className="tag bg-butter text-xs">{categories[draft.input.category]}</span>
        <h3 className="dsp break-words text-xl">{draft.input.title}</h3>
        {listing && draft.input.kept.map(id => <ListingPhoto key={id} listingId={listing.id} photoId={id} />)}
        {draft.input.files.map((file, index) => <SelectedPhoto key={photoKey(file)} file={file} label={`Selected product photo ${index + 1}`} />)}
        <p className="whitespace-pre-wrap break-words">{draft.input.description}</p>
        {draft.input.price && <p className="font-bold">{displayPrice(draft.input.price)}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="tb bg-card" disabled={pending} onClick={() => { setDraft(null); setError(''); }}>Back to edit</button>
        <button type="button" className="tb bg-card" disabled={pending} onClick={() => void save('draft')}>Save private draft</button>
        <button type="button" className="bt bg-pink" disabled={pending} onClick={() => void save('published')}>
          {pending ? 'Saving…' : listing?.status === 'published' ? 'Publish changes' : 'Publish listing'}
        </button>
      </div>
    </div>}
    {error && <p role="alert" className="text-sm font-bold">{error}</p>}
  </section>;
}
