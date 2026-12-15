import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getUserSettingsAction } from './actions';
import SettingsClient from './SettingsClient';

export const instant = false;

export default async function SettingsPage() {
  await connection();
  const data = await getUserSettingsAction();

  if (!data.authenticated) {
    redirect('/login?redirect=/settings');
  }

  return <SettingsClient initialSettings={data.settings} summary={data.summary} />;
}
