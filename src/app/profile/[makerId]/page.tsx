import { notFound, redirect } from 'next/navigation';
import { connection } from 'next/server';
import { makerPortfolioPath, validId } from '@/lib/community/model';

export const instant = false;

export default async function LegacyMakerPage({ params, searchParams }: {
  params: Promise<{ makerId: string }>; searchParams: Promise<{ after?: string | string[] }>;
}) {
  await connection();
  const [{ makerId }, { after }] = await Promise.all([params, searchParams]);
  if (!validId(makerId)) notFound();
  redirect(makerPortfolioPath(makerId) + (typeof after === 'string' ? '?' + new URLSearchParams({ after }) : ''));
}
