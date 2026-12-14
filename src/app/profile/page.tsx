import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getMemberContext } from '@/lib/community/data';
import MakerPortfolio from '@/components/community/MakerPortfolio';

export const instant = false;

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ after?: string | string[] }> }) {
  await connection();
  const member = await getMemberContext();
  if (!member) redirect('/login?redirect=/profile');
  const { after } = await searchParams;
  return <MakerPortfolio member={member} makerId={member.uid} after={typeof after === 'string' ? after : undefined} />;
}
