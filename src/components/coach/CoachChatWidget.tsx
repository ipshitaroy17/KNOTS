'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import YarnMascot, { type MascotExpression } from './YarnMascot';
import FormattedMessage from './FormattedMessage';
import VoiceQuestion from './VoiceQuestion';
import type { CoachWatchContext } from '@/lib/coach/watch-context';
import { chapterTime } from '@/lib/youtube/discovery';
import type { CoachContextSummary } from '@/lib/coach/context';

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  created_at?: string;
}

export const COACH_WELCOME_MESSAGE =
  "Hi! I'm your crochet buddy. 🧶 Need help with a stitch, pattern or project? Ask me anything!";

export const COACH_STARTER_SUGGESTIONS = [
  'Teach me basic crochet stitches.',
  'Help me understand a crochet pattern.',
  'Which hook size should I use?',
  'Why does my crochet project look uneven?',
  'Suggest a beginner-friendly project.',
] as const;

interface CoachChatWidgetProps {
  compact?: boolean;
  proposalId?: string | null;
  watchContext?: CoachWatchContext;
  initialQuestion?: string;
  initialAuthenticated?: boolean;
  initialAiConfigured?: boolean;
  initialContext?: CoachContextSummary | null;
  initialMessages?: ChatMessageItem[];
  initialHasMore?: boolean;
  onClose?: () => void;
}

export default function CoachChatWidget({
  compact = false,
  proposalId = null,
  watchContext,
  initialQuestion = '',
  initialAuthenticated,
  initialAiConfigured,
  initialContext = null,
  initialMessages,
  initialHasMore = false,
  onClose,
}: CoachChatWidgetProps) {
  const [authenticated, setAuthenticated] = useState<boolean>(
    initialAuthenticated ?? false
  );
  const [aiConfigured, setAiConfigured] = useState<boolean>(
    initialAiConfigured ?? true
  );
  const [context, setContext] = useState<CoachContextSummary | null>(
    initialContext
  );
  const [messages, setMessages] = useState<ChatMessageItem[]>(
    initialMessages ?? []
  );
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loadingInit, setLoadingInit] = useState(
    initialAuthenticated === undefined
  );
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [expression, setExpression] = useState<MascotExpression>('happy');
  const [input, setInput] = useState(initialQuestion);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedMessage, setFailedMessage] = useState<string | null>(null);

  const feedRef = useRef<HTMLDivElement>(null);
  const nextTempId = useRef(1);

  // When used in the floating drawer without server-passed props, load state from /api/coach
  useEffect(() => {
    if (initialAuthenticated !== undefined) return;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch('/api/coach?limit=30&offset=0', {
          cache: 'no-store',
        });
        const data = (await res.json()) as {
          authenticated?: boolean;
          aiConfigured?: boolean;
          context?: CoachContextSummary;
          messages?: ChatMessageItem[];
          hasMore?: boolean;
        };
        if (cancelled) return;

        if (res.status === 401) {
          setAuthenticated(false);
          setAiConfigured(data.aiConfigured ?? true);
          setExpression('sleeping');
        } else if (res.ok) {
          setAuthenticated(true);
          setAiConfigured(data.aiConfigured ?? true);
          setContext(data.context ?? null);
          setMessages(data.messages ?? []);
          setHasMore(Boolean(data.hasMore));
          setExpression(data.aiConfigured === false ? 'confused' : 'happy');
        }
      } catch {
        if (!cancelled) {
          setErrorMsg('Unable to reach AI Coach right now.');
          setExpression('confused');
        }
      } finally {
        if (!cancelled) setLoadingInit(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [initialAuthenticated]);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages, isThinking]);

  const loadOlderMessages = async () => {
    if (loadingOlder || !hasMore) return;
    setLoadingOlder(true);
    try {
      const res = await fetch(
        `/api/coach?limit=30&offset=${messages.length}`,
        { cache: 'no-store' }
      );
      const data = (await res.json()) as {
        messages?: ChatMessageItem[];
        hasMore?: boolean;
      };
      if (res.ok && Array.isArray(data.messages)) {
        setMessages((prev) => [...data.messages!, ...prev]);
        setHasMore(Boolean(data.hasMore));
      }
    } finally {
      setLoadingOlder(false);
    }
  };

  const sendMessage = async (textOverride?: string) => {
    const query = (textOverride ?? input).trim();
    if (!query || isThinking) return;

    if (!authenticated) {
      setErrorMsg('Please sign in to chat with the AI Coach.');
      setExpression('confused');
      return;
    }

    setErrorMsg(null);
    setFailedMessage(null);
    if (!textOverride) setInput('');

    const tempUserId = `temp-${nextTempId.current++}`;
    const optimisticUser: ChatMessageItem = {
      id: tempUserId,
      role: 'user',
      text: query,
    };

    setMessages((prev) => [...prev, optimisticUser]);
    setIsThinking(true);
    setExpression('thinking');

    try {
      const res = await fetch('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          ...(proposalId ? { proposalId } : {}),
          ...(watchContext ? { watchContext } : {}),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        userMessage?: ChatMessageItem;
        assistantMessage?: ChatMessageItem;
        context?: CoachContextSummary;
        error?: string;
        code?: string;
      };

      if (!res.ok || !data.assistantMessage) {
        if (data.code === 'MISSING_API_KEY') {
          setAiConfigured(false);
        }
        setMessages((prev) => prev.filter((m) => m.id !== tempUserId));
        setFailedMessage(query);
        setErrorMsg(
          data.error || `Request failed with HTTP ${res.status}. Please try again.`
        );
        setExpression('confused');
        return;
      }

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempUserId),
        data.userMessage ?? optimisticUser,
        data.assistantMessage!,
      ]);
      if (data.context) setContext(data.context);
      setExpression('excited');
      setTimeout(() => setExpression('happy'), 2200);
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== tempUserId));
      setFailedMessage(query);
      setErrorMsg(
        'Could not reach the Knots server. Check that your dev server is running and try again.'
      );
      setExpression('confused');
    } finally {
      setIsThinking(false);
    }
  };

  const handleClear = async () => {
    if (!authenticated || isThinking) return;
    setErrorMsg(null);
    try {
      const res = await fetch('/api/coach', { method: 'DELETE' });
      if (res.ok) {
        setMessages([]);
        setHasMore(false);
        setExpression('happy');
      } else {
        setErrorMsg('Failed to clear conversation.');
      }
    } catch {
      setErrorMsg('Failed to clear conversation.');
    }
  };

  const displayMessages: ChatMessageItem[] = [
    {
      id: 'welcome',
      role: 'assistant',
      text: COACH_WELCOME_MESSAGE,
    },
    ...messages,
  ];

  return (
    <div
      className={`c bg-card flex flex-col ${
        compact ? 'p-3.5 gap-2.5' : 'p-5 gap-3.5'
      }`}
    >
      {/* Header with Mascot */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b-3 border-dashed border-ink">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="shrink-0">
            <YarnMascot
              expression={expression}
              size={compact ? 42 : 48}
              label="Knots Yarn Buddy"
            />
          </div>
          <div className="min-w-0">
            <h2
              className={`font-display font-bold text-ink leading-tight ${
                compact ? 'text-lg' : 'text-xl'
              }`}
            >
              AI Coach
            </h2>
            <p className="text-xs text-ink/75 truncate">
              {!aiConfigured
                ? 'Gemini API key missing'
                : context?.projectTitle
                ? `Helping with ${context.projectTitle}`
                : 'Your crochet buddy'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {authenticated && messages.length > 0 && (
            <button
              type="button"
              onClick={() => void handleClear()}
              className="tb text-xs px-2.5 py-1 min-h-[34px] bg-butter"
              title="Start a new conversation"
            >
              New chat
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Coach"
              className="tb text-xs px-2.5 py-1 min-h-[34px] bg-pink"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {watchContext && <div className="c bg-lilac p-2 text-xs">
        <p className="font-bold">Video help at {chapterTime(watchContext.seconds)}</p>
        <p>{watchContext.title}</p>
      </div>}

      {/* Missing API Key Banner */}
      {!aiConfigured && (
        <div
          className="c bg-pink p-3 text-xs font-medium text-ink shadow-[3px_3px_0_#2A2528]"
          role="alert"
        >
          <strong>Gemini AI is not configured:</strong> Add{' '}
          <code>GEMINI_API_KEY</code> to <code>.env.local</code> to enable real
          AI Coach replies.
        </div>
      )}

      {/* Unauthenticated Banner */}
      {!loadingInit && !authenticated && (
        <div className="c bg-butter p-3 text-xs flex items-center justify-between gap-2 flex-wrap shadow-[3px_3px_0_#2A2528]">
          <span>Sign in to chat and save your crochet history.</span>
          <Link href="/login?redirect=/coach" className="bt bg-sage text-xs px-3 py-1 min-h-[32px]">
            Sign in →
          </Link>
        </div>
      )}

      {/* Message Feed */}
      <div
        ref={feedRef}
        className={`overflow-y-auto flex flex-col gap-2.5 p-1 ${
          compact ? 'min-h-[210px] max-h-[290px]' : 'min-h-[300px] max-h-[430px]'
        }`}
        aria-live="polite"
      >
        {hasMore && (
          <button
            type="button"
            disabled={loadingOlder}
            onClick={() => void loadOlderMessages()}
            className="tb text-xs self-center px-3 py-1 min-h-[32px] bg-lilac"
          >
            {loadingOlder ? 'Loading...' : 'Load older messages'}
          </button>
        )}

        {displayMessages.map((msg) => (
          <div
            key={msg.id}
            className={`border-3 border-ink rounded-[16px] px-3.5 py-2.5 max-w-[88%] shadow-[3px_3px_0_#2A2528] text-sm leading-relaxed ${
              msg.role === 'user'
                ? 'bg-lilac self-end font-medium whitespace-pre-wrap'
                : 'bg-cream self-start'
            }`}
          >
            {msg.role === 'assistant' ? (
              <FormattedMessage text={msg.text} />
            ) : (
              msg.text
            )}
          </div>
        ))}

        {isThinking && (
          <div className="border-3 border-ink rounded-[16px] px-3.5 py-2.5 bg-cream self-start shadow-[3px_3px_0_#2A2528] flex items-center gap-2">
            <YarnMascot expression="thinking" size={26} />
            <div className="flex gap-1.5">
              <span className="dt" />
              <span className="dt" />
              <span className="dt" />
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <div
          className="c bg-pink px-3 py-2 text-xs font-medium text-ink shadow-[3px_3px_0_#2A2528] flex items-center justify-between gap-2 flex-wrap"
          role="alert"
        >
          <span>{errorMsg}</span>
          {failedMessage && (
            <button
              type="button"
              disabled={isThinking}
              onClick={() => void sendMessage(failedMessage)}
              className="tb bg-butter text-xs px-2.5 py-0.5 min-h-[28px]"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Starter Suggestions */}
      {messages.length === 0 && (
        <div className="flex gap-1.5 flex-wrap">
          {COACH_STARTER_SUGGESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={!authenticated || isThinking}
              onClick={() => void sendMessage(q)}
              className="tb text-xs px-2.5 py-1 min-h-[34px] text-left bg-butter/80 disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      <VoiceQuestion disabled={!authenticated || !aiConfigured || isThinking}
        onTranscript={text => setInput(current => `${current.trim() ? current.trim() + ' ' : ''}${text}`.slice(0, 1000))} />

      {/* Input Row */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={input}
          maxLength={1000}
          disabled={!authenticated || isThinking}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            authenticated
              ? 'Ask about a stitch, pattern, or hook...'
              : 'Sign in to ask your crochet buddy'
          }
          aria-label="Ask the AI Coach"
          className="in flex-1 min-h-[42px] py-1.5 text-sm"
        />
        <button
          type="submit"
          disabled={!authenticated || isThinking || !input.trim()}
          className="bt bg-sage px-4 min-h-[42px] text-sm disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
  );
}
