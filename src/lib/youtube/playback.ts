import type { Chapter } from './discovery';

export type PlaybackEvent = 'play' | 'pause' | 'ended' | 'tick' | 'leave';
export type PlaybackSample = { seconds: number; duration: number; finished: boolean };
export type VideoCheckpoint = PlaybackSample & {
  id: string;
  title: string;
  channel: string;
  chapters: Chapter[];
  observedAt: number;
};

export const isVideoId = (value: unknown): value is string => typeof value === 'string' && /^[\w-]{11}$/.test(value);

export function parseVideoCheckpoint(value: unknown): VideoCheckpoint | null {
  if (!value || typeof value !== 'object') return null;
  const { id, title, channel, chapters, seconds, duration, finished, observedAt } = value as Partial<VideoCheckpoint>;
  if (!isVideoId(id) || typeof title !== 'string' || !title.trim() || typeof channel !== 'string'
    || typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0
    || typeof duration !== 'number' || !Number.isFinite(duration) || duration < 0 || duration > 172800
    || seconds > 172800 || typeof finished !== 'boolean'
    || typeof observedAt !== 'number' || !Number.isSafeInteger(observedAt)) return null;
  const safeChapters = (Array.isArray(chapters) ? chapters.slice(0, 24) : []).flatMap((c) =>
    c && typeof c.label === 'string' && c.label.trim() && Number.isSafeInteger(c.seconds) && c.seconds >= 0 && c.seconds <= 172800
      ? [{ label: c.label.trim().slice(0, 80), seconds: c.seconds }] : []);
  return { id, title: title.trim().slice(0, 180), channel: channel.trim().slice(0, 120), chapters: safeChapters,
    seconds: Math.floor(duration > 0 ? Math.min(duration, seconds) : seconds), duration: Math.floor(duration), finished, observedAt };
}

type Position = Pick<PlaybackSample, 'seconds' | 'finished'>;
export function shouldCheckpoint(previous: Position | undefined, next: Position, event: PlaybackEvent = 'tick') {
  return !previous || previous.finished !== next.finished
    || Math.abs(previous.seconds - next.seconds) >= (event === 'tick' ? 2 : 1);
}

export function shouldWriteVideoCheckpoint(previous: (Position & { observedAt: number }) | null, next: Position & { observedAt: number }) {
  return !previous || (next.observedAt > previous.observedAt
    && (next.observedAt - previous.observedAt >= 10_000 || shouldCheckpoint(previous, next, 'pause')));
}

export function isPlaybackPause(previousState: number, sample: PlaybackSample, lastPlaying: PlaybackSample | undefined) {
  return previousState === 1 && lastPlaying !== undefined && !sample.finished
    && (sample.duration <= 0 || sample.seconds < sample.duration - 1)
    && sample.seconds >= lastPlaying.seconds && sample.seconds <= lastPlaying.seconds + 3;
}

export function preferVideoResume(video: VideoCheckpoint | null, tutorial: { finished: boolean; updatedAt: number } | null) {
  return Boolean(video && !video.finished && (!tutorial || tutorial.finished || video.observedAt >= tutorial.updatedAt));
}

export function parsePlaybackEvent(value: unknown) {
  if (!value || typeof value !== 'object') return null;
  const { id, seconds, duration, finished, observedAt } = value as Partial<VideoCheckpoint>;
  const parsed = parseVideoCheckpoint({ id, seconds, duration, finished, observedAt,
    title: 'YouTube crochet video', channel: '', chapters: [] });
  if (!parsed) return null;
  return { id: parsed.id, seconds: parsed.seconds, finished: parsed.finished, observedAt: parsed.observedAt };
}
