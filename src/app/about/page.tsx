import type { Metadata } from 'next';
import Link from 'next/link';
import LandingFooter from '@/components/landing/LandingFooter';
import Logo from '@/components/Logo';

export const metadata: Metadata = {
  title: 'About Knots',
  description: 'Learn what Knots does, how to get started, and the basics of project privacy.',
};

export default function AboutPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <Link href="/" aria-label="Knots home" className="mb-6 inline-flex"><Logo size="sm" /></Link>
      <main className="mb-8 grid gap-5">
        <section className="c bg-pink p-5 sm:p-8">
          <h1 className="dsp mb-3 text-4xl sm:text-5xl">About Knots</h1>
          <p className="max-w-2xl leading-relaxed">Knots brings crochet videos, written steps where available, and a project workspace together so you can pick up where you left off.</p>
        </section>
        <section id="help" className="c scroll-mt-4 bg-butter p-5 sm:p-8">
          <h2 className="dsp mb-4 text-2xl">Help &amp; FAQs</h2>
          <dl className="grid max-w-2xl gap-4">
            <div><dt className="font-bold">Where should I start?</dt><dd>Try <Link className="underline" href="/explore">Discover</Link> to find a tutorial. Sign in to use your project workspace and save progress.</dd></div>
            <div><dt className="font-bold">Why can’t I play a particular video?</dt><dd>Some creators don’t allow embedded playback. Where available, use the video’s YouTube link or choose another tutorial.</dd></div>
            <div><dt className="font-bold">Are AI suggestions always right?</dt><dd>No. Double-check stitch counts, materials, and instructions before starting a project.</dd></div>
          </dl>
        </section>
        <section id="privacy" className="c scroll-mt-4 bg-lilac p-5 sm:p-8">
          <h2 className="dsp mb-3 text-2xl">Privacy basics</h2>
          <p className="max-w-2xl leading-relaxed">Knots uses Firebase for sign-in and project storage. Make This reference photos are intended for the account that uploaded them. Content you choose to publish to Community or a creator listing is separate from your private workspace. Embedded tutorials play through YouTube, and AI features use Gemini to process what you submit to those features.</p>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
