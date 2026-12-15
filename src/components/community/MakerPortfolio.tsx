import Link from 'next/link';
import { getMemberContext, listMemberPosts, readMaker } from '@/lib/community/data';
import ProfileClient from '@/app/profile/ProfileClient';
import { makerPortfolioPath } from '@/lib/community/model';
import { Photo } from './PostCard';

export default async function MakerPortfolio({ member, makerId, after, manage = false }: {
  member: NonNullable<Awaited<ReturnType<typeof getMemberContext>>>; makerId: string; after?: string; manage?: boolean;
}) {
  const owner = manage && member.uid === makerId;
  const [maker, gallery] = await Promise.all([
    readMaker(member.db, makerId),
    listMemberPosts(member.db, member.uid, { maker: makerId }, after),
  ]);
  return <div className="mx-auto w-full max-w-4xl space-y-6 pb-12">
    <ProfileClient maker={maker} owner={owner} />
    <section className="space-y-3" aria-labelledby="my-makes">
      <h2 id="my-makes" className="dsp text-2xl">{owner ? 'My Makes' : 'Shared Makes'}</h2>
      {gallery.posts.length ? <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {gallery.posts.map(post => <li key={post.id} className="min-w-0">
          <Link href={`/community/${post.id}`} className="c block overflow-hidden bg-card hover:bg-butter">
            {post.photo && <Photo id={post.id} alt="" tile />}
            <span className="block break-words p-3 font-bold line-clamp-2">{post.caption}</span>
          </Link>
        </li>)}
      </ul> : <div className="c bg-card p-6">
        {owner ? <Link href="/community?tab=make&new=1" className="bt inline-flex bg-butter">Share your first make</Link>
          : <p>No makes shared yet.</p>}
      </div>}
      {gallery.next && <Link className="tb inline-flex bg-card" href={`${owner ? '/community/portfolio' : makerPortfolioPath(makerId)}?${new URLSearchParams({ after: gallery.next })}`}>Older makes →</Link>}
    </section>
  </div>;
}
