'use client';

import React from 'react';
import Link from 'next/link';
import YarnMascot from '@/components/coach/YarnMascot';
import CoachChatWidget, {
  type ChatMessageItem,
} from '@/components/coach/CoachChatWidget';
import type { CoachContextSummary } from '@/lib/coach/context';

interface CoachClientProps {
  authenticated: boolean;
  aiConfigured: boolean;
  proposalId?: string | null;
  context: CoachContextSummary | null;
  initialMessages: ChatMessageItem[];
  initialHasMore: boolean;
}

export default function CoachClient({
  authenticated,
  aiConfigured,
  proposalId = null,
  context,
  initialMessages,
  initialHasMore,
}: CoachClientProps) {
  return (
    <div className="w-full flex flex-col gap-6 pb-12">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="tag bg-butter text-xs">
            {authenticated ? 'Saved chat' : 'Sign in required'}
          </span>
          {!aiConfigured && (
            <span className="tag bg-lilac text-xs">Coach unavailable</span>
          )}
        </div>
        <h1 className="dsp text-3xl sm:text-5xl text-ink leading-tight">
          AI Coach
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-6 items-start">
        {/* Left: Mascot & Authenticated Context Card */}
        <div className="c bg-lilac p-5 flex flex-col gap-3 items-start">
          <div className="flex items-center gap-3">
            <YarnMascot
              expression={aiConfigured ? 'happy' : 'confused'}
              size={58}
            />
            <div>
              <h2 className="font-display font-bold text-xl text-ink">
                Yarn Buddy
              </h2>
              <p className="text-xs text-ink/75">
                {context?.stitchTerms || 'US'} crochet terms
              </p>
            </div>
          </div>

          {context?.experienceLevel && (
            <span className="tag bg-card text-xs capitalize">
              Level: {context.experienceLevel}
            </span>
          )}
          {context?.projectTitle && (
            <span className="tag bg-butter text-xs">
              Project: {context.projectTitle}
            </span>
          )}
          {context && context.yarnCount > 0 && (
            <span className="tag bg-sage text-xs">
              Stash: {context.yarnCount} yarn(s)
              {context.hookSizes.length > 0
                ? ` · Hooks: ${context.hookSizes.slice(0, 3).join(', ')}`
                : ''}
            </span>
          )}

          <p className="text-sm text-ink/85">
            Your crochet buddy uses your skill level, active project, yarn stash, and hook sizes to tailor every answer.
          </p>

          <Link
            href={
              context?.projectSlug
                ? `/projects/${context.projectSlug}`
                : '/explore'
            }
            className="bt bg-card text-sm px-4 py-2 min-h-[42px]"
          >
            {context?.projectSlug ? 'Open workspace →' : 'Explore projects →'}
          </Link>
        </div>

        {/* Right: Full Chat Panel */}
        <CoachChatWidget
          proposalId={proposalId}
          initialAuthenticated={authenticated}
          initialAiConfigured={aiConfigured}
          initialContext={context}
          initialMessages={initialMessages}
          initialHasMore={initialHasMore}
        />
      </div>
    </div>
  );
}
