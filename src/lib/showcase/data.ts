import type { DocumentData, Firestore } from 'firebase-admin/firestore';
import { makerFromData, profilesCollection } from '@/lib/community/data';
import { validId } from '@/lib/community/model';
import { currencies, type Currency, type Listing, type SellerListing } from './model';

export const listingsCollection = 'showcase_listings';
export const directoryCollection = 'showcase_creators';
export const listingPhotosCollection = 'showcase_photos';

export type PhotoRef = { id: string; inStorage: boolean };
export function listingPhotos(value: unknown): PhotoRef[] {
  return Array.isArray(value)
    ? value.filter((item): item is PhotoRef => item && validId(item.id) && typeof item.inStorage === 'boolean').slice(0, 3)
    : [];
}

export function listingFromData(id: string, data: DocumentData): Listing {
  const price = data.price;
  return {
    id, title: String(data.title || ''), category: data.category === 'pattern' ? 'pattern' : 'make',
    description: String(data.description || ''),
    price: price && Number.isSafeInteger(price.minor) && price.minor > 0 && currencies.includes(price.currency)
      ? { minor: price.minor, currency: price.currency as Currency } : null,
    photoIds: listingPhotos(data.photos).map(photo => photo.id),
  };
}

export async function ownerListings(db: Firestore, uid: string): Promise<SellerListing[]> {
  const snap = await db.collection(listingsCollection).where('ownerId', '==', uid).get();
  return [...snap.docs].sort((a, b) => String(b.get('updatedAt') || '').localeCompare(String(a.get('updatedAt') || '')))
    .map(doc => ({ ...listingFromData(doc.id, doc.data()), status: doc.get('status'), version: Number(doc.get('version')) || 0 }));
}

export async function listCreators(db: Firestore, search: string, page: number) {
  const directory = await db.collection(directoryCollection).get();
  const profiles = directory.empty ? [] : await db.getAll(...directory.docs.map(doc => db.collection(profilesCollection).doc(doc.id)));
  const terms = search.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const matches = profiles.map(doc => makerFromData(doc.id, doc.data())).filter(maker => {
    const description = [maker.name, maker.bio, ...maker.tags].join(' ').toLocaleLowerCase();
    return terms.every(term => description.includes(term));
  }).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const pageSize = 12;
  const active = await Promise.all(matches.slice((page - 1) * pageSize, page * pageSize).map(async maker => {
    const snapshot = await db.collection(listingsCollection).where('publishedOwner', '==', maker.id).get();
    const listings = [...snapshot.docs]
      .sort((a, b) => String(b.get('publishedAt') || '').localeCompare(String(a.get('publishedAt') || '')))
      .map(doc => listingFromData(doc.id, doc.data()));
    return { maker, listings };
  }));
  return { active, hasMore: matches.length > page * pageSize };
}
