import { NextResponse, type NextRequest } from 'next/server';
import { getFirestore } from 'firebase-admin/firestore';
import { getOptionalFirebaseAdminApp } from '@/lib/firebase/admin';
import { isSameOriginRequest } from '@/lib/firebase/csrf';
import { getCurrentFirebaseUser } from '@/lib/firebase/session';
import { loadAuthenticatedCoachContext } from '@/lib/coach/context';
import { parseCoachWatchContext, formatCoachWatchContext } from '@/lib/coach/watch-context';
import { findTutorialForVideo } from '@/lib/tutorials/queries';
import { askGeminiCrochetCoach, isGeminiConfigured } from '@/lib/coach/gemini';

export interface StoredCoachMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  created_at: string;
}

const MAX_MESSAGE_LENGTH = 1000;
const MAX_STORED_MESSAGES = 100;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 15;

const userRateBuckets = new Map<string, number[]>();

function checkUserRateLimit(uid: string): boolean {
  const now = Date.now();
  const prev = userRateBuckets.get(uid) ?? [];
  const recent = prev.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    userRateBuckets.set(uid, recent);
    return false;
  }
  recent.push(now);
  userRateBuckets.set(uid, recent);
  return true;
}

function normalizeStoredMessages(raw: unknown): StoredCoachMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item): StoredCoachMessage | null => {
      if (!item || typeof item !== 'object') return null;
      const m = item as Record<string, unknown>;
      const role =
        m.role === 'user' || m.sender === 'user'
          ? 'user'
          : m.role === 'assistant' || m.sender === 'coach'
          ? 'assistant'
          : null;
      const text = typeof m.text === 'string' ? m.text : '';
      if (!role || !text) return null;
      return {
        id: typeof m.id === 'string' ? m.id : `msg-${Math.random().toString(36).slice(2, 9)}`,
        role,
        text,
        created_at:
          typeof m.created_at === 'string'
            ? m.created_at
            : new Date().toISOString(),
      };
    })
    .filter((m): m is StoredCoachMessage => m !== null);
}

/**
 * GET /api/coach?limit=30&offset=0
 * Returns paginated conversation history and server-side context for the authenticated user.
 */
export async function GET(request: NextRequest) {
  const aiConfigured = isGeminiConfigured();
  const user = await getCurrentFirebaseUser();
  if (!user) {
    return NextResponse.json(
      {
        authenticated: false,
        aiConfigured,
        error: 'Please sign in to chat with the AI Coach.',
      },
      { status: 401 }
    );
  }

  const limitParam = Number(request.nextUrl.searchParams.get('limit') || 30);
  const offsetParam = Number(request.nextUrl.searchParams.get('offset') || 0);
  const limit = Math.min(50, Math.max(1, Number.isFinite(limitParam) ? limitParam : 30));
  const offset = Math.max(0, Number.isFinite(offsetParam) ? offsetParam : 0);

  const adminApp = getOptionalFirebaseAdminApp();
  if (!adminApp) {
    return NextResponse.json(
      { error: 'Database service unavailable.' },
      { status: 503 }
    );
  }

  try {
    const db = getFirestore(adminApp);
    const [convoDoc, context] = await Promise.all([
      db.collection('coach_conversations').doc(user.uid).get(),
      loadAuthenticatedCoachContext(user.uid),
    ]);

    const allMessages = normalizeStoredMessages(convoDoc.data()?.messages);
    const totalCount = allMessages.length;
    const end = Math.max(0, totalCount - offset);
    const start = Math.max(0, end - limit);
    const pageMessages = allMessages.slice(start, end);

    return NextResponse.json({
      authenticated: true,
      aiConfigured,
      context: context.summary,
      messages: pageMessages,
      totalCount,
      hasMore: start > 0,
    });
  } catch (err) {
    console.error('[api/coach GET] Error:', err);
    return NextResponse.json(
      { error: 'Failed to load AI Coach conversation.' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/coach
 * Sends a message to Gemini 2.5 Flash using server-side authenticated user context
 * and persists the conversation in Firestore `coach_conversations/{uid}`.
 */
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Cross-origin request blocked.' }, { status: 403 });
  }

  const user = await getCurrentFirebaseUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Please sign in to use the AI Coach.' },
      { status: 401 }
    );
  }

  if (!checkUserRateLimit(user.uid)) {
    return NextResponse.json(
      {
        error: 'You are sending messages too quickly. Please wait a moment and try again.',
        code: 'RATE_LIMITED',
      },
      { status: 429 }
    );
  }

  let body: { message?: unknown; proposalId?: unknown; watchContext?: unknown };
  try {
    body = (await request.json()) as { message?: unknown; proposalId?: unknown; watchContext?: unknown };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }
  const watch = parseCoachWatchContext(body.watchContext);
  const proposalId =
    typeof body.proposalId === 'string' && body.proposalId.trim()
      ? body.proposalId.trim()
      : null;

  const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
  if (!rawMessage) {
    return NextResponse.json({ error: 'Please enter a crochet question.' }, { status: 400 });
  }
  if (rawMessage.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json(
      { error: `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.` },
      { status: 400 }
    );
  }

  const adminApp = getOptionalFirebaseAdminApp();
  if (!adminApp) {
    return NextResponse.json({ error: 'Database service unavailable.' }, { status: 503 });
  }

  try {
    const db = getFirestore(adminApp);
    const convoRef = db.collection('coach_conversations').doc(user.uid);
    const [convoSnap, context, linked] = await Promise.all([
      convoRef.get(),
      loadAuthenticatedCoachContext(user.uid, proposalId),
      watch ? findTutorialForVideo(watch.videoId, watch.tutorial) : null,
    ]);
    const verifiedCues = linked?.tutorial.steps ?? [];

    const existing = normalizeStoredMessages(convoSnap.data()?.messages);

    const geminiRes = await askGeminiCrochetCoach({
      history: existing.map((m) => ({ role: m.role, text: m.text })),
      userMessage: rawMessage,
      userContextBlock: context.promptBlock,
      watchContextBlock: watch ? formatCoachWatchContext(watch, verifiedCues) : undefined,
    });

    if (!geminiRes.ok || !geminiRes.reply) {
      return NextResponse.json(
        {
          error: geminiRes.error || 'AI Coach could not respond.',
          code: geminiRes.code || 'API_ERROR',
        },
        { status: geminiRes.status }
      );
    }

    const now = Date.now();
    const userMsg: StoredCoachMessage = {
      id: `u-${now}`,
      role: 'user',
      text: rawMessage,
      created_at: new Date(now).toISOString(),
    };
    const assistantMsg: StoredCoachMessage = {
      id: `a-${now + 1}`,
      role: 'assistant',
      text: geminiRes.reply,
      created_at: new Date(now + 1).toISOString(),
    };

    const updated = [...existing, userMsg, assistantMsg].slice(-MAX_STORED_MESSAGES);
    await convoRef.set(
      {
        user_id: user.uid,
        messages: updated,
        updated_at: new Date(now + 1).toISOString(),
      },
      { merge: true }
    );

    return NextResponse.json({
      userMessage: userMsg,
      assistantMessage: assistantMsg,
      context: context.summary,
    });
  } catch (err) {
    console.error('[api/coach POST] Error:', err);
    return NextResponse.json(
      { error: 'Unable to process AI Coach request.' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/coach
 * Clears the authenticated user's conversation history to start a fresh chat.
 */
export async function DELETE(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Cross-origin request blocked.' }, { status: 403 });
  }

  const user = await getCurrentFirebaseUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const adminApp = getOptionalFirebaseAdminApp();
  if (!adminApp) {
    return NextResponse.json({ error: 'Database service unavailable.' }, { status: 503 });
  }

  try {
    const db = getFirestore(adminApp);
    await db.collection('coach_conversations').doc(user.uid).set(
      {
        user_id: user.uid,
        messages: [],
        updated_at: new Date().toISOString(),
      },
      { merge: true }
    );
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[api/coach DELETE] Error:', err);
    return NextResponse.json(
      { error: 'Failed to clear conversation.' },
      { status: 500 }
    );
  }
}
