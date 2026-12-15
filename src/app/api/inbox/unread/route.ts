import { getMemberContext } from '@/lib/community/data';
import { readUnreadCount } from '@/lib/community/inbox';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET() {
  const member = await getMemberContext();
  if (!member) return Response.json({ unread: 0 }, { headers, status: 401 });
  try {
    const unread = await readUnreadCount(member.db, member.uid);
    return Response.json({ unread }, { headers });
  } catch {
    return Response.json({ unread: 0 }, { headers, status: 503 });
  }
}
