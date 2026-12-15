import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getMemberContext } from '@/lib/community/data';
import { makerPortfolioPath, validId } from '@/lib/community/model';
import MakerPortfolio from '@/components/community/MakerPortfolio';

export const instant = false;

export default async function CommunityMakerPage({ params, searchParams }: {
  params: Promise<{ makerId: string }>; searchParams: Promise<{ after?: string | string[] }>;
}) {
  await connection();
  const { makerId } = await params;
  if (!validId(makerId)) notFound();
  const member = await getMemberContext();
  if (!member) redirect('/login?' + new URLSearchParams({ redirect: makerPortfolioPath(makerId) }));
  const { after } = await searchParams;
  return <div className="mx-auto w-full max-w-4xl space-y-4">
    <Link href="/community" className="inline-flex text-sm font-bold underline">← Back to Community</Link>
    <p className="tag inline-flex bg-lilac">Community maker</p>
    <MakerPortfolio member={member} makerId={makerId} after={typeof after === 'string' ? after : undefined} />
  </div>;
}
