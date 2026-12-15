'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import YarnMascot from './YarnMascot';
import CoachChatWidget from './CoachChatWidget';
import { ASK_VIDEO_COACH, type VideoCoachRequest } from '@/lib/coach/watch-events';

const DISMISS_KEY = 'loop_coach_prompt_dismissed';

export default function FloatingCoach() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  const [watch, setWatch] = useState<(VideoCoachRequest & { path: string; nonce: number }) | null>(null);
  const activeWatch = watch?.path === pathname ? watch : null;

  const hideFloating =
    pathname === '/' ||
    pathname === '/about' ||
    pathname === '/coach' ||
    pathname === '/login' ||
    pathname === '/signup' ||
    pathname.startsWith('/onboarding');
  const hideIntro = pathname === '/community' || pathname.startsWith('/community/')
    || pathname === '/profile' || pathname.startsWith('/profile/');

  // Show gentle introductory pop-up once after a short delay unless previously dismissed
  useEffect(() => {
    if (hideFloating || hideIntro || open) return;
    try {
      if (localStorage.getItem(DISMISS_KEY) === '1') return;
    } catch {
      return;
    }

    const timer = setTimeout(() => {
      setShowPrompt(true);
    }, 3500);

    return () => clearTimeout(timer);
  }, [hideFloating, hideIntro, open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    const openForVideo = (event: Event) => {
      const { detail } = event as CustomEvent<VideoCoachRequest>;
      if (!detail?.context) return;
      setWatch(previous => ({ ...detail, path: pathname, nonce: (previous?.nonce ?? 0) + 1 }));
      setShowPrompt(false);
      setOpen(true);
    };
    window.addEventListener(ASK_VIDEO_COACH, openForVideo);
    return () => window.removeEventListener(ASK_VIDEO_COACH, openForVideo);
  }, [pathname]);

  if (hideFloating) return null;

  const dismissPrompt = () => {
    setShowPrompt(false);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const openChat = () => {
    setWatch(null);
    setShowPrompt(false);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore
    }
    setOpen(true);
  };

  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 flex flex-col items-end gap-3 pointer-events-none">
      {/* Floating Chat Panel */}
      {open && (
        <div
          className="pointer-events-auto w-[min(92vw,390px)] shadow-[8px_8px_0_#2A2528] rounded-[20px]"
          role="dialog"
          aria-label="AI Coach Chat"
        >
          <CoachChatWidget key={activeWatch?.nonce ?? 'regular'} compact onClose={() => setOpen(false)}
            watchContext={activeWatch?.context} initialQuestion={activeWatch?.draft} />
        </div>
      )}

      {/* Introductory Pop-up Bubble */}
      {!open && !hideIntro && showPrompt && (
        <div className="pointer-events-auto c bg-butter px-3.5 py-2.5 max-w-[240px] shadow-[4px_4px_0_#2A2528] flex items-center gap-2">
          <button
            type="button"
            onClick={openChat}
            className="text-left text-xs font-display font-bold text-ink cursor-pointer"
          >
            Need help with your next stitch?
          </button>
          <button
            type="button"
            onClick={dismissPrompt}
            aria-label="Dismiss coach tip"
            className="text-xs font-bold px-1.5 py-0.5 rounded-full hover:bg-pink cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      {/* Floating Mascot Button */}
      <button
        type="button"
        onClick={() => (open ? setOpen(false) : openChat())}
        aria-label={open ? 'Close AI Coach' : 'Open AI Coach'}
        aria-expanded={open}
        className="pointer-events-auto coach-fab c bg-pink w-16 h-16 rounded-full flex items-center justify-center shadow-[5px_5px_0_#2A2528] hover:shadow-[7px_7px_0_#2A2528] transition-shadow cursor-pointer"
      >
        <YarnMascot
          expression={open ? 'excited' : 'happy'}
          size={48}
          label="Open Knots AI Coach"
        />
      </button>

      <style jsx>{`
        @keyframes coach-peek {
          0%, 82%, 100% {
            transform: translateY(0);
          }
          88% {
            transform: translateY(-5px) rotate(-3deg);
          }
          94% {
            transform: translateY(-2px) rotate(2deg);
          }
        }
        @media (prefers-reduced-motion: no-preference) {
          .coach-fab {
            animation: coach-peek 7s ease-in-out infinite;
          }
        }
      `}</style>
    </div>
  );
}
