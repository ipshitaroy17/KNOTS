import { publicText, validId } from '../community/model';

export const categories = { make: 'Finished make', pattern: 'Pattern' } as const;
export const currencies = ['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD'] as const;
export type Currency = typeof currencies[number];
export type ListingStatus = 'draft' | 'published' | 'archived';
export type Listing = {
  id: string; title: string; category: keyof typeof categories; description: string;
  price: { minor: number; currency: Currency } | null; photoIds: string[];
};
export type SellerListing = Listing & { status: ListingStatus; version: number };

export function listingPrice(price: unknown, currency: unknown) {
  if (price === '') return { valid: currency === '', value: null };
  if (typeof price !== 'string' || !/^\d{1,7}(?:\.\d{1,2})?$/.test(price)
    || !currencies.some(code => code === currency)) return { valid: false, value: null };
  const [major, fraction = ''] = price.split('.');
  const minor = Number(major) * 100 + Number(fraction.padEnd(2, '0'));
  return { valid: minor > 0, value: { minor, currency: currency as Currency } };
}

export function parseListing(form: FormData) {
  const title = publicText(form.get('title'), 80);
  const description = publicText(form.get('description'), 1000);
  const category = form.get('category');
  const status = form.get('status');
  const id = form.get('id') || '';
  const version = form.get('version') || '0';
  const price = listingPrice(String(form.get('price') || '').trim(), form.get('currency') || '');
  const kept = form.getAll('keep');
  const files = form.getAll('photo').filter((file): file is File => file instanceof File && file.size > 0);
  if (!title || !description) return { error: 'Add a title and description without email addresses.' };
  if (category !== 'make' && category !== 'pattern') return { error: 'Choose a listing category.' };
  if ((status !== 'draft' && status !== 'published') || (id && !validId(id)) || !/^\d{1,12}$/.test(String(version))) {
    return { error: 'Couldn’t read the listing. Reopen it and try again.' };
  }
  if (!price.valid) return { error: 'Enter a price above zero with a currency, or leave both blank.' };
  if (!kept.every(validId) || new Set(kept).size !== kept.length || kept.length + files.length > 3) {
    return { error: 'Choose up to three listing photos.' };
  }
  if (status === 'published' && kept.length + files.length === 0) return { error: 'Choose a separate listing photo before publishing.' };
  return { input: {
    title, description, category: category as keyof typeof categories, status: status as 'draft' | 'published',
    id: id as string, version: Number(version), price: price.value, kept, files,
  } };
}

export function displayPrice(price: NonNullable<Listing['price']>) {
  return `${price.currency} ${(price.minor / 100).toFixed(2)}`;
}

export function isListingVisible(ownerId: string, viewer: string, status: unknown, optedIn: boolean) {
  return ownerId === viewer || (status === 'published' && optedIn);
}
