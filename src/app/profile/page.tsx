import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getCurrentFirebaseUser, getOrCreateFirebaseUserProfile } from '@/lib/firebase/session';
import AccountProfileClient from './AccountProfileClient';

export const instant = false;

export default async function ProfilePage() {
  await connection();
  const user = await getCurrentFirebaseUser();
  if (!user) redirect('/login?redirect=/profile');
  const googleName = typeof user.name === 'string' ? user.name : null;
  const profile = await getOrCreateFirebaseUserProfile(user.uid, {
    displayName: googleName, email: user.email ?? null,
  });
  return <AccountProfileClient displayName={profile?.display_name || googleName || ''} />;
}
