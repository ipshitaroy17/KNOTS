'use client';

import { useState } from 'react';
import { chapterTime, type Chapter } from '@/lib/youtube/discovery';
import type { PlaybackEvent, PlaybackSample } from '@/lib/youtube/playback';
import { buildWatchUrl } from '@/lib/youtube/parseVideoId';
import YouTubePlayer from './YouTubePlayer';

export default function ChapterVideo({
  videoId, title, channel, chapters, chapterHeading, startAt = 0, onPlayback, onTrackingUnavailable, onJump,
}: {
  videoId: string;
  title: string;
  channel?: string | null;
  chapters: Chapter[];
  chapterHeading: string;
  startAt?: number;
  onPlayback?: (sample: PlaybackSample, event: PlaybackEvent) => void;
  onTrackingUnavailable?: () => void;
  onJump?: (seconds: number) => void;
}) {
  const [jump, setJump] = useState({ seconds: startAt, revision: 0 });
  return (
    <div className="space-y-4">
      <YouTubePlayer key={`${videoId}-${jump.revision}`} title={title} videoId={videoId} startSeconds={jump.seconds}
        onPlayback={onPlayback} onTrackingUnavailable={onTrackingUnavailable} />
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p>{channel ? `By ${channel} on YouTube` : 'Video provided by YouTube'}</p>
        <a className="underline" href={buildWatchUrl(videoId, jump.seconds)} target="_blank" rel="noopener noreferrer">
          Open on YouTube ↗
        </a>
      </div>
      {chapters.length > 0 && (
        <div className="c bg-lilac/65 p-3 sm:p-4 text-ink">
          <p className="mb-2 font-display font-bold">{chapterHeading}</p>
          <p className="sr-only" role="status">
            {jump.revision ? `Player set to start at ${chapterTime(jump.seconds)}. Press play to watch.` : ''}
          </p>
          <ul className="flex flex-wrap gap-2">
            {chapters.map(({ seconds, label }, index) => (
              <li key={`${seconds}-${index}`}>
                <button type="button" className="tb bg-butter"
                  aria-pressed={jump.revision > 0 && jump.seconds === seconds}
                  onClick={() => {
                    onJump?.(seconds);
                    setJump((previous) => ({ seconds, revision: previous.revision + 1 }));
                  }}>
                  {chapterTime(seconds)} · {label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
