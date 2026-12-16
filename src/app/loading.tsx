import YarnMascot from '@/components/coach/YarnMascot';

export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[190] grid place-items-center overflow-y-auto bg-cream p-6 text-ink"
      style={{ backgroundImage: 'radial-gradient(rgba(42,37,40,.12) 1px, transparent 1px)', backgroundSize: '20px 20px' }}
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <div aria-hidden="true" className="motion-safe:animate-bounce">
          <YarnMascot size={112} expression="happy" />
        </div>
        <p className="font-display text-2xl font-bold">Getting Knots ready…</p>
        <p className="text-sm font-medium text-ink/75">One stitch at a time.</p>
      </div>
    </div>
  );
}
