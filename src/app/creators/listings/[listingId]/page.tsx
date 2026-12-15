import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getMemberContext, readMaker } from '@/lib/community/data';
import { makerPortfolioPath, validId } from '@/lib/community/model';
import { directoryCollection, listingFromData, listingsCollection } from '@/lib/showcase/data';
import { categories, displayPrice } from '@/lib/showcase/model';
import ListingPhoto from '@/components/showcase/ListingPhoto';

export const instant = false;

export default async function ListingPage({ params }: { params: Promise<{ listingId: string }> }) {
  await connection();
  const member = await getMemberContext();
  if (!member) redirect('/login?redirect=/creators');
  const { listingId } = await params;
  if (!validId(listingId)) notFound();
  const doc = await member.db.collection(listingsCollection).doc(listingId).get();
  const data = doc.data();
  if (!data || data.status !== 'published' || !validId(data.ownerId)
    || !(await member.db.collection(directoryCollection).doc(data.ownerId).get()).exists) notFound();
  const maker = await readMaker(member.db, data.ownerId);
  const listing = listingFromData(doc.id, data);
  return <div className="mx-auto max-w-3xl space-y-5 pb-12">
    <Link href="/creators" className="tb inline-flex bg-card">← Creators</Link>
    <article className="c space-y-4 bg-card p-4 sm:p-6">
      <span className="tag bg-butter text-xs">{categories[listing.category]}</span>
      <h1 className="dsp break-words text-3xl">{listing.title}</h1>
      <Link className="tb inline-flex bg-pink" href={makerPortfolioPath(maker.id)}>By {maker.name} →</Link>
      <div className="space-y-3">{listing.photoIds.map(id => <ListingPhoto key={id} listingId={listing.id} photoId={id} />)}</div>
      <p className="whitespace-pre-wrap break-words">{listing.description}</p>
      {listing.price && <p className="font-bold">{displayPrice(listing.price)}</p>}
    </article>
  </div>;
}
