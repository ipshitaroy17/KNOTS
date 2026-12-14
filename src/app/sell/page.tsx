import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getMemberContext } from '@/lib/community/data';
import { directoryCollection, ownerListings } from '@/lib/showcase/data';
import SellClient from './SellClient';

export const instant = false;

export default async function SellerToolsPage() {
  await connection();
  const member = await getMemberContext();
  if (!member) redirect('/login?redirect=/sell');
  const [directory, listings] = await Promise.all([
    member.db.collection(directoryCollection).doc(member.uid).get(), ownerListings(member.db, member.uid),
  ]);
  return <SellClient visible={directory.exists} listings={listings} />;
}
