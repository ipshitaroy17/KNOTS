import { redirect, notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getMemberContext, listMemberPosts, readMaker } from '@/lib/community/data';
import { validId } from '@/lib/community/model';
import CommunityClient from './CommunityClient';

export const instant = false;

export default async function CommunityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const member = await getMemberContext();
  if (!member) redirect('/login?redirect=/community');
  const params = await searchParams;
  const sourceProject = validId(params.project) ? params.project : undefined;
  if (params.project && !sourceProject) notFound();
  const { db, uid } = member;
  if (sourceProject) {
    const saved = await db.collection('user_projects').doc(`${uid}__${sourceProject}`).get();
    if (saved.get('user_id') !== uid || saved.get('project_id') !== sourceProject) notFound();
  }
  const kind = !sourceProject && params.tab === 'help' ? 'help' : 'make';
  const [maker, feed] = await Promise.all([
    readMaker(db, uid),
    listMemberPosts(db, uid, { kind }, typeof params.after === 'string' ? params.after : undefined)
      .catch(() => ({ posts: [], next: null, error: 'Couldn’t load Community. Refresh to try again.' })),
  ]);
  return <CommunityClient {...feed} kind={kind} maker={maker} sourceProject={sourceProject} open={Boolean(sourceProject) || params.new === '1'} />;
}
