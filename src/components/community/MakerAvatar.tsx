import type { Maker } from '@/lib/community/model';

const symbols = { yarn: '🧶', flower: '✿', heart: '♥' } as const;

export default function MakerAvatar({ maker, large = false }: { maker: Pick<Maker, 'name' | 'avatar'>; large?: boolean }) {
  const initials = maker.name.split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join('').toUpperCase();
  return <span aria-hidden="true" className={`c inline-flex shrink-0 items-center justify-center bg-lilac font-display font-bold ${large ? 'size-20 text-2xl' : 'size-10 text-sm'}`}>
    {maker.avatar === 'initials' ? initials : symbols[maker.avatar]}
  </span>;
}
