import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import AuthNav from '@/components/AuthNav';
import Logo from '@/components/Logo';
import LandingClient from '@/components/landing/LandingClient';
import { getPublishedProjects } from '@/lib/catalogue/queries';
import type { Project } from '@/lib/catalogue/types';

export const instant = false;

function AuthNavFallback() {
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

export default async function Home() {
  await connection();

  let projects: Project[] = [];
  try {
    const res = await getPublishedProjects({}, 30);
    projects = res.projects || [];
  } catch {
    projects = [];
  }

  const navBar = (
    <nav
      aria-label="Primary Navigation"
      className="knots-nav c bg-card px-5 py-1.5 flex items-center justify-between gap-3.5"
    >
      <Link href="/" aria-label="Knots home" className="logo inline-flex items-center shrink-0">
        <Logo size="md" />
      </Link>

      <div className="lk flex items-center gap-5 font-bold">
        <a href="#sweep" className="hidden md:inline hover:underline">
          Modes
        </a>
        <a href="#method" className="hidden md:inline hover:underline">
          How
        </a>
        <a href="#srch" className="hidden md:inline hover:underline">
          Search
        </a>
        <a href="#ringw" className="hidden md:inline hover:underline">
          App
        </a>
        <Link href="/explore" className="hidden sm:inline hover:underline">
          Discover
        </Link>

        <Suspense fallback={<AuthNavFallback />}>
          <AuthNav />
        </Suspense>
      </div>
    </nav>
  );

  return <LandingClient projects={projects} navSlot={navBar} />;
}
