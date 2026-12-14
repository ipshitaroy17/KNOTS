export default function ListingPhoto({ listingId, photoId, tile = false }: { listingId: string; photoId: string; tile?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- this route uses the member's session cookie.
    <img alt="Listing photo" loading="lazy" src={`/api/showcase/listings/${listingId}/photos/${photoId}`}
      className={`w-full rounded-lg bg-cream ${tile ? 'aspect-square object-cover' : 'max-h-[30rem] object-contain'}`} />
  );
}
