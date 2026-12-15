import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getMemberContext } from '@/lib/community/data';
import { directoryCollection } from '@/lib/showcase/data';
import MakerPortfolio from '@/components/community/MakerPortfolio';
import PortfolioVisibility from '@/components/community/PortfolioVisibility';

export const instant = false;

export default async function PortfolioPage({ searchParams }: { searchParams: Promise<{ after?: string | string[] }> }) {
  await connection();
  const member = await getMemberContext();
  if (!member) redirect('/login?redirect=/community/portfolio');
  const [{ after }, directory] = await Promise.all([searchParams, member.db.collection(directoryCollection).doc(member.uid).get()]);
  return <div className="mx-auto w-full max-w-4xl space-y-5">
    <div className="space-y-2">
      <Link href="/community" className="text-sm font-bold underline">← Community</Link>
      <h1 className="dsp text-3xl sm:text-5xl">My Portfolio</h1>
      <p>Show what you make and choose whether to be listed as a creator.</p>
    </div>
    <PortfolioVisibility visible={directory.exists} />
    <MakerPortfolio member={member} makerId={member.uid} manage after={typeof after === 'string' ? after : undefined} />
  </div>;
}
