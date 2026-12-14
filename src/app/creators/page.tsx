import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getMemberContext } from '@/lib/community/data';
import { listCreators } from '@/lib/showcase/data';
import CreatorsClient from './CreatorsClient';

export const instant = false;

export default async function CreatorsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await connection();
  const member = await getMemberContext();
  if (!member) redirect('/login?redirect=/creators');
  const params = await searchParams;
  const search = typeof params.q === 'string' ? params.q.trim().slice(0, 80) : '';
  const page = Math.max(1, Math.min(1000, Math.floor(Number(params.page) || 1)));
  const { active, hasMore } = await listCreators(member.db, search, page);
  return <CreatorsClient entries={active} search={search} page={page} hasMore={hasMore} />;
}
