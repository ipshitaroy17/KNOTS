import Image from 'next/image';

interface GoogleAuthButtonProps {
  onClick: () => void;
  disabled: boolean;
  connecting: boolean;
}

export default function GoogleAuthButton({ onClick, disabled, connecting }: GoogleAuthButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-busy={connecting}
      className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border border-[#747775] bg-white px-3 py-2 text-center text-sm font-medium leading-5 text-[#1f1f1f] hover:bg-[#f8fafd] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1a73e8] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {/* Official Google Identity branding asset. */}
      <Image src="/brands/google-g.png" alt="" width={18} height={18} unoptimized className="shrink-0 object-contain" />
      {connecting ? 'Connecting to Google…' : 'Continue with Google'}
    </button>
  );
}
