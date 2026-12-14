import { notFound, redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getMemberContext } from '@/lib/community/data';
import { validId } from '@/lib/community/model';
import MakerPortfolio from '@/components/community/MakerPortfolio';

export const instant = false;

export default async function MakerPage({ params, searchParams }: {
  params: Promise<{ makerId: string }>; searchParams: Promise<{ after?: string | string[] }>;
}) {
  await connection();
  const { makerId } = await params;
  if (!validId(makerId)) notFound();
  const member = await getMemberContext();
  if (!member) redirect('/login?redirect=/profile');
  const { after } = await searchParams;
  return <MakerPortfolio member={member} makerId={makerId} after={typeof after === 'string' ? after : undefined} />;
}
