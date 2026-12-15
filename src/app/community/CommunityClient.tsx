import Link from 'next/link';
import PostCard from '@/components/community/PostCard';
import PostComposer from '@/components/community/PostComposer';
import CommunityIcon from '@/components/community/CommunityIcon';
import { postKinds, type Maker, type Post, type PostKind } from '@/lib/community/model';

export default function CommunityClient({ maker, posts, kind, next, sourceProject, open, error }: {
  maker: Maker; posts: Post[]; kind: PostKind; next: string | null; sourceProject?: string; open: boolean; error?: string;
}) {
  return <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 pb-12">
    <h1 className="dsp text-3xl sm:text-5xl">Community</h1>
    <nav aria-label="Community tabs" className="flex flex-wrap gap-2">
      {Object.entries(postKinds).map(([key, label]) => (
        <Link key={key} href={`/community?tab=${key}`} aria-current={kind === key ? 'page' : undefined}
          className={`tb ${kind === key ? 'on bg-butter' : 'bg-card'}`}>{label}</Link>
      ))}
      <Link href="/community/portfolio" className="tb group inline-flex items-center gap-2 bg-lilac"><CommunityIcon kind="portfolio" /> Portfolio</Link>
    </nav>
    <PostComposer key={`${kind}:${sourceProject || ''}:${open}`} maker={maker} defaultKind={kind} openInitially={open} sourceProject={sourceProject} />
    {error && <p role="alert" className="c bg-card p-4">{error}</p>}
    {!error && !posts.length && <div className="c bg-card p-6 space-y-2">
      <h2 className="dsp text-xl">{kind === 'make' ? 'No makes shared yet' : 'No stitch questions yet'}</h2>
      <p className="text-sm">{kind === 'make' ? 'Share a photo of a finished make or work in progress.' : 'Ask a crochet question to start a conversation.'}</p>
    </div>}
    {posts.map(post => <PostCard key={post.id} post={post} />)}
    {next && <Link href={`/community?${new URLSearchParams({ tab: kind, after: next })}`} className="tb bg-card self-start">Older posts →</Link>}
  </div>;
}
