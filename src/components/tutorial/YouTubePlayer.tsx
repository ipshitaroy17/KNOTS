'use client';

import { useEffect, useRef, useState } from 'react';
import { useYouTubePlayback } from '@/lib/youtube/player-events';
import type { PlaybackEvent, PlaybackSample } from '@/lib/youtube/playback';
import { buildEmbedUrl, buildWatchUrl } from '@/lib/youtube/parseVideoId';

interface YouTubePlayerProps {
  videoId: string;
  title: string;
  className?: string;
  startSeconds?: number;
  onPlayback?: (sample: PlaybackSample, event: PlaybackEvent) => void;
  onTrackingUnavailable?: () => void;
}

type PlayerState = 'loading' | 'ready' | 'error';

export default function YouTubePlayer({ videoId, title, className = '', startSeconds, onPlayback, onTrackingUnavailable }: YouTubePlayerProps) {
  const watchUrl = buildWatchUrl(videoId, startSeconds);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  useYouTubePlayback(iframeRef, onPlayback, onTrackingUnavailable);

  const [embedUrl] = useState<string>(() =>
    typeof window !== 'undefined'
      ? buildEmbedUrl(videoId, window.location.origin, startSeconds)
      : buildEmbedUrl(videoId, undefined, startSeconds)
  );

  const [playerState, setPlayerState] = useState<PlayerState>('loading');
  const [errorCode, setErrorCode] = useState<number | null>(null);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.origin !== 'https://www.youtube-nocookie.com') return;
      if (iframeRef.current && event.source !== iframeRef.current.contentWindow) return;

      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (data?.event === 'onError') {
          setErrorCode(data.info as number);
          setPlayerState('error');
        } else if (data?.event === 'onReady' || data?.event === 'infoDelivery') {
          setPlayerState((prev) => (prev !== 'error' ? 'ready' : prev));
        }
      } catch {
        // non-JSON postMessage from other origins — ignore
      }
    }

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [videoId]);

  function handleIframeLoad() {
    setPlayerState((prev) => (prev === 'loading' ? 'ready' : prev));
  }

  function handleIframeError() {
    setPlayerState('error');
    setErrorCode(null);
  }

  const errorMessage = (() => {
    if (errorCode === 101 || errorCode === 150) {
      return 'The creator may have turned off embedding. Your place in the pattern is safe.';
    }
    if (errorCode === 100) {
      return 'This video is unavailable or has been removed from YouTube.';
    }
    if (errorCode === 2) {
      return 'Invalid video — the stored URL may be malformed.';
    }
    return 'The video could not be loaded inside Knots. It may be unavailable or region-restricted.';
  })();

  return (
    <div className={`relative w-full ${className}`}>
      {playerState === 'error' ? (
        /* ── Neo-Brutalist Error Fallback Card ── */
        <div className="c bg-pink p-6 sm:p-8 flex flex-col gap-3 items-start">
          <span className="tag bg-card text-xs">Video unavailable</span>
          <h3 className="font-display font-bold text-2xl text-ink">
            This video cannot play inside Knots
          </h3>
          <p className="text-sm sm:text-base text-ink/85">{errorMessage}</p>
          <div className="flex gap-3 flex-wrap pt-2">
            <a
              href={watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="bt bg-sage text-sm px-5 py-2.5 min-h-[42px] gap-2"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z" />
              </svg>
              Watch on YouTube
            </a>
          </div>
        </div>
      ) : (
        /* ── 16:9 Neo-Brutalist Video Frame ── */
        <div className="c relative w-full aspect-video bg-lilac overflow-hidden">
          {playerState === 'loading' && (
            <div className="absolute inset-0 flex items-center justify-center bg-lilac z-10 pointer-events-none">
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-card border-3 border-ink shadow-[3px_3px_0_#2A2528]">
                <span className="dt" />
                <span className="dt" />
                <span className="dt" />
              </div>
            </div>
          )}

          <iframe
            ref={iframeRef}
            src={embedUrl}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            onLoad={handleIframeLoad}
            onError={handleIframeError}
            className="w-full h-full border-0"
          />
        </div>
      )}
    </div>
  );
}
