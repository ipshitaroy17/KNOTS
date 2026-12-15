import Link from 'next/link';
import { connection } from 'next/server';
import { getCurrentFirebaseUser } from '@/lib/firebase/session';
import PillButton from '@/components/ui/PillButton';

export default async function AuthNav() {
  await connection();
  const user = await getCurrentFirebaseUser();

  if (user) {
    return (
      <div className="knots-auth-actions flex items-center gap-3">
        <Link
          href="/my-projects"
          className="font-display font-bold text-sm text-ink px-3 py-1.5 rounded-full hover:bg-butter transition-colors hidden sm:inline"
        >
          My library
        </Link>
        <PillButton
          variant="primary"
          size="sm"
          href="/dashboard"
        >
          Dashboard
        </PillButton>
        <form action="/auth/signout" method="POST" className="inline-flex">
          <PillButton
            variant="outline"
            size="sm"
            type="submit"
          >
            Log out
          </PillButton>
        </form>
      </div>
    );
  }

  return (
    <div className="knots-auth-actions flex items-center gap-3">
      <Link
        href="/login"
        className="bt bg-card px-4 py-2 text-sm min-h-[40px] rounded-[12px]"
      >
        Log in
      </Link>
      <Link
        href="/signup"
        className="bt bg-pink px-4 py-2 text-sm min-h-[40px] rounded-[12px]"
      >
        Sign up
      </Link>
    </div>
  );
}
