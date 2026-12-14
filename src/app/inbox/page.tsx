import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getMemberContext } from '@/lib/community/data';
import { readInbox } from '@/lib/community/inbox';
import InboxClient from './InboxClient';

export const instant = false;

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  await connection();
  const member = await getMemberContext();
  if (!member) redirect('/login?redirect=/inbox');
  const { before } = await searchParams;
  const data = await readInbox(member.db, member.uid, before);
  return <InboxClient {...data} />;
}
