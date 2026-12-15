import Link from 'next/link';
import Logo from '@/components/Logo';

const linkClass = 'w-fit underline-offset-4 hover:underline focus-visible:underline';

export default function LandingFooter() {
  return (
    <footer className="c mb-12 grid gap-6 bg-card px-5 py-6 sm:px-7" aria-label="Site footer">
      <div className="grid gap-6 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div className="grid gap-2">
          <Link href="/" aria-label="Knots home" className="w-fit"><Logo size="sm" /></Link>
          <p className="max-w-xs text-sm leading-relaxed">Made with yarn and curiosity. Learn crochet one stitch at a time.</p>
        </div>
        <nav className="grid content-start gap-2 text-sm" aria-label="Explore Knots">
          <h2 className="font-display font-bold">Explore</h2>
          <Link className={linkClass} href="/about">About Knots</Link>
          <Link className={linkClass} href="/explore">Discover tutorials</Link>
          <Link className={linkClass} href="/community">Community</Link>
        </nav>
        <nav className="grid content-start gap-2 text-sm" aria-label="Support and account">
          <h2 className="font-display font-bold">Support</h2>
          <Link className={linkClass} href="/about#help">Help &amp; FAQs</Link>
          <Link className={linkClass} href="/about#privacy">Privacy basics</Link>
          <Link className={linkClass} href="/login">Log in</Link>
        </nav>
      </div>
      <p className="border-t-2 border-ink/15 pt-4 text-xs">Knots · A workspace for crochet learners</p>
    </footer>
  );
}
