export type CoachWatchContext = { videoId: string; title: string; seconds: number; tutorial?: { slug: string; key: string } };
const videoIdPattern = /^[A-Za-z0-9_-]{11}$/;
const identifier = /^[A-Za-z0-9_-]{1,120}$/;
const clean = (s: string, limit: number) => Array.from(s, ch => {
  const code = ch.charCodeAt(0);
  return code < 32 || code === 127 ? ' ' : ch;
}).join('').replace(/\s+/g, ' ').trim().slice(0, limit);

export function parseCoachWatchContext(raw: unknown): CoachWatchContext | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Partial<CoachWatchContext>;
  if (typeof input.videoId !== 'string' || !videoIdPattern.test(input.videoId)
    || typeof input.seconds !== 'number' || !Number.isFinite(input.seconds) || input.seconds < 0 || input.seconds > 172800) return null;
  const title = typeof input.title === 'string' ? clean(input.title.slice(0, 400), 160) : '';
  const candidate = input.tutorial;
  const tutorial = candidate && typeof candidate.slug === 'string' && identifier.test(candidate.slug)
    && typeof candidate.key === 'string' && identifier.test(candidate.key) ? { slug: candidate.slug, key: candidate.key } : undefined;
  return { videoId: input.videoId, title: title || 'YouTube crochet tutorial', seconds: Math.floor(input.seconds), ...(tutorial ? { tutorial } : {}) };
}
type Cue = { timestampVerified: boolean; videoTimestampSeconds: number | null; title: string; instruction: string; stepNumber: number; stitchCount?: string | null };
export function formatCoachWatchContext(watch: CoachWatchContext, verifiedCues: readonly Cue[] = []) {
  const step = verifiedCues.filter(c => c.timestampVerified && c.videoTimestampSeconds !== null
    && Number.isFinite(c.videoTimestampSeconds) && c.videoTimestampSeconds >= 0 && c.videoTimestampSeconds <= watch.seconds)
    .sort((a,b) => (b.videoTimestampSeconds ?? 0) - (a.videoTimestampSeconds ?? 0))[0];
  const verifiedStep = step ? { stepNumber: step.stepNumber, timestampSeconds: step.videoTimestampSeconds,
    title: clean(step.title, 160), instruction: clean(step.instruction, 900),
    ...(step.stitchCount ? { stitchCount: clean(step.stitchCount, 80) } : {}) } : null;
  return JSON.stringify({ videoId: watch.videoId, videoTitle: watch.title, secondsFromStart: watch.seconds, nearestVerifiedStep: verifiedStep });
}
