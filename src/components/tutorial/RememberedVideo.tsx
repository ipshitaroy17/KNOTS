'use client';

import { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import { pinWorkspaceVideo } from '@/app/workspace/actions';
import { askAboutVideo } from '@/lib/coach/watch-events';
import type { TutorialRef } from '@/lib/workspace/video-steps';
import { chapterTime } from '@/lib/youtube/discovery';
import ChapterVideo from './ChapterVideo';
import type { CrochetVideo } from '@/lib/youtube/discovery';
import { shouldCheckpoint, type PlaybackEvent, type PlaybackSample } from '@/lib/youtube/playback';

export default function RememberedVideo({ video, startAt = 0, chapterHeading = 'Timestamps from the creator', tutorial, seek, position: workspacePosition, onPosition, canPin = true }: {
  video: CrochetVideo; startAt?: number; chapterHeading?: string; tutorial?: TutorialRef;
  seek?: { seconds: number; revision: number }; position?: number;
  onPosition?: (seconds: number) => void; canPin?: boolean;
}) {
  const last = useRef<(PlaybackSample & { observedAt: number }) | undefined>(undefined);
  const lastPausePromptAt = useRef(0);
  const [notice, setNotice] = useState('');
  const [promptRevision, setPromptRevision] = useState<number | null>(null);
  const [playhead, setPlayhead] = useState(startAt);
  const [pinNotice, setPinNotice] = useState('');
  const [pinPending, setPinPending] = useState(false);
  const [pinned, setPinned] = useState(false);
  const revision = seek?.revision ?? 0;
  const position = workspacePosition ?? playhead;

  const remember = useCallback((sample: PlaybackSample, event: PlaybackEvent) => {
    if (event !== 'leave') {
      setPlayhead(sample.seconds);
      onPosition?.(sample.seconds);
      if (event === 'pause' && Date.now() - lastPausePromptAt.current >= 60_000) {
        lastPausePromptAt.current = Date.now();
        setPromptRevision(revision);
      }
      if (event === 'play' || event === 'ended') setPromptRevision(null);
    }
    if (event === 'tick' && last.current && Date.now() - last.current.observedAt < 15000) return;
    if (!shouldCheckpoint(last.current, sample, event)) return;
    const previous = last.current;
    const checkpoint = { id: video.id, ...sample, observedAt: Math.max(Date.now(), (previous?.observedAt ?? 0) + 1) };
    last.current = checkpoint;
    void fetch('/api/videos/history', {
      method: 'POST', credentials: 'same-origin', keepalive: true,
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(checkpoint),
    }).then(response => {
      if (response.status === 401) {
        if (!previous) setNotice('Sign in to save this video in My library.');
        return;
      }
      if (!response.ok) throw new Error('Video progress was not saved');
      setNotice('Saved in My library.');
    }).catch(() => {
      if (last.current === checkpoint) {
        last.current = previous;
        setNotice('Couldn’t save playback progress. It will retry as you keep watching.');
      }
    });
  }, [video.id, onPosition, revision]);
  const unavailable = useCallback(() => setNotice('Playback progress can’t be saved when the YouTube player API is blocked.'), []);

  function askCoach() {
    setPromptRevision(null);
    askAboutVideo({ videoId: video.id, title: video.title, seconds: position, tutorial });
  }
  async function setMainVideo() {
    setPinPending(true);
    setPinNotice('');
    try {
      const result = await pinWorkspaceVideo({ id: video.id, tutorial });
      setPinNotice(result.message);
      setPinned(result.ok);
    } catch {
      setPinNotice('Couldn’t set your main video. Try again.');
    } finally {
      setPinPending(false);
    }
  }

  return <>
    <ChapterVideo key={revision} videoId={video.id} title={video.title} channel={video.channel} chapters={video.chapters}
      chapterHeading={chapterHeading} startAt={seek?.seconds ?? startAt} onPlayback={remember} onTrackingUnavailable={unavailable}
      onJump={seconds => { setPlayhead(seconds); onPosition?.(seconds); setPromptRevision(null); }} />
    <div className="flex flex-wrap items-center gap-2 py-2">
      <button className="tb bg-pink text-xs" type="button" onClick={askCoach}>Ask coach at {chapterTime(position)}</button>
      {canPin && (pinned
        ? <Link href="/workspace" className="tb bg-sage text-xs">Open Workspace →</Link>
        : <button className="tb bg-sage text-xs" type="button" disabled={pinPending} onClick={() => void setMainVideo()}>
            {pinPending ? 'Saving…' : 'Set as main workspace video'}
          </button>)}
    </div>
    {promptRevision === revision && <div className="c bg-butter flex flex-wrap items-center justify-between gap-2 p-3">
      <span className="text-sm font-bold">Need help with this part?</span>
      <div className="flex gap-2">
        <button className="tb bg-pink text-xs" type="button" onClick={askCoach}>Ask the coach</button>
        <button className="tb bg-card text-xs" type="button" onClick={() => setPromptRevision(null)} aria-label="Dismiss pause help">Not now</button>
      </div>
    </div>}
    {pinNotice && <p role="status" className="text-xs text-ink/75">{pinNotice}</p>}
    <p role="status" className={notice ? 'text-xs text-ink/75' : 'sr-only'}>{notice}</p>
  </>;
}
