import Link from 'next/link';
import MakerAvatar from '@/components/community/MakerAvatar';
import ListingPhoto from '@/components/showcase/ListingPhoto';
import { makerPortfolioPath, type Maker } from '@/lib/community/model';
import { categories, displayPrice, type Listing } from '@/lib/showcase/model';

export default function CreatorsClient({ entries, search, page, hasMore }: {
  entries: { maker: Maker; listings: Listing[] }[]; search: string; page: number; hasMore: boolean;
}) {
  const pageHref = (number: number) => `/creators?${new URLSearchParams({ q: search, page: String(number) })}`;
  return <div className="mx-auto max-w-5xl space-y-5 pb-12">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <h1 className="dsp text-3xl sm:text-5xl">Creators</h1>
      <Link href="/community/portfolio" className="tb bg-butter">My Portfolio →</Link>
    </div>
    <form action="/creators" className="flex flex-wrap items-end gap-2">
      <label className="min-w-0 flex-1 font-bold text-sm">Search creators
        <input type="search" name="q" maxLength={80} defaultValue={search} placeholder="Name, bio, or maker tag" className="in mt-1" />
      </label>
      <button type="submit" className="bt bg-pink">Search</button>
    </form>
    {!entries.length && <p className="c bg-card p-5">{search ? 'No creators match your search.' : 'No makers have joined the directory yet.'}</p>}
    <ul className="grid gap-5 md:grid-cols-2">
      {entries.map(({ maker, listings }) => <li key={maker.id} className="c min-w-0 space-y-4 bg-card p-4 sm:p-5">
        <header className="flex items-start gap-3">
          <MakerAvatar maker={maker} />
          <div className="min-w-0">
            <h2 className="dsp break-words text-xl"><Link href={makerPortfolioPath(maker.id)} className="hover:underline">{maker.name}</Link></h2>
            {maker.bio && <p className="mt-1 break-words whitespace-pre-wrap text-sm">{maker.bio}</p>}
            {!!maker.tags.length && <ul className="mt-2 flex flex-wrap gap-1.5">
              {maker.tags.map((tag, index) => <li key={index} className="tag bg-butter text-xs">{tag}</li>)}
            </ul>}
          </div>
        </header>
        {!!listings.length && <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {listings.flatMap(listing => listing.photoIds.map(photoId => ({ listing, photoId }))).slice(0, 3).map(({ listing, photoId }) => (
            <li key={photoId} className="min-w-0">
              <Link href={`/creators/listings/${listing.id}`} className="c block overflow-hidden bg-cream hover:bg-butter">
                <ListingPhoto listingId={listing.id} photoId={photoId} tile />
                <div className="space-y-1 p-2"><span className="block break-words text-sm font-bold">{listing.title}</span>
                  <span className="block text-xs">{categories[listing.category]}{listing.price ? ` · ${displayPrice(listing.price)}` : ''}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>}
        <Link href={makerPortfolioPath(maker.id)} className="tb inline-flex bg-pink text-sm">View maker portfolio →</Link>
      </li>)}
    </ul>
    <nav aria-label="Creator search pages" className="flex flex-wrap gap-2">
      {page > 1 && <Link href={pageHref(page - 1)} className="tb bg-card">← Previous</Link>}
      {hasMore && <Link href={pageHref(page + 1)} className="tb bg-card">Next →</Link>}
    </nav>
  </div>;
}
