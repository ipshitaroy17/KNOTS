'use client';

import { useEffect, type RefObject } from 'react';
import { isPlaybackPause, type PlaybackEvent, type PlaybackSample } from './playback';

const readyScript = 'knots-youtube-iframe-api';
type Player = { getCurrentTime(): number; getDuration(): number; getPlayerState(): number; destroy(): void };
type PlayerEvents = { onReady(event: {target: Player}): void; onStateChange(event: {target: Player; data: number}): void };
type YouTubeAPI = { Player: new (element: HTMLIFrameElement, options: {events: PlayerEvents}) => Player };
type YouTubeWindow = Window & { YT?: YouTubeAPI; onYouTubeIframeAPIReady?: () => void };

let readyPromise: Promise<YouTubeAPI> | undefined;
function youtubeReady() {
  const win = window as YouTubeWindow;
  if (win.YT?.Player) return Promise.resolve(win.YT);
  if (readyPromise) return readyPromise;
  readyPromise = new Promise<YouTubeAPI>((resolve, reject) => {
    const previous = win.onYouTubeIframeAPIReady;
    const ready = () => {
      if (win.YT?.Player) {
        window.clearTimeout(timer);
        if (win.onYouTubeIframeAPIReady === ready) win.onYouTubeIframeAPIReady = previous;
        resolve(win.YT);
      }
      previous?.();
    };
    win.onYouTubeIframeAPIReady = ready;
    const script = document.createElement('script');
    script.id = readyScript;
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    const timer = window.setTimeout(() => fail(), 12000);
    function fail() {
      window.clearTimeout(timer);
      if (win.onYouTubeIframeAPIReady === ready) win.onYouTubeIframeAPIReady = previous;
      script.remove();
      readyPromise = undefined;
      reject(new Error('YouTube tracking not available'));
    }
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return readyPromise;
}

export function useYouTubePlayback(
  iframeRef: RefObject<HTMLIFrameElement | null>,
  onPlayback?: (sample: PlaybackSample, event: PlaybackEvent) => void,
  onUnavailable?: () => void,
) {
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!onPlayback || !iframe) return;
    let active = true;
    let previousState = -1;
    let lastPlaying: PlaybackSample | undefined;
    let lastSample: PlaybackSample | undefined;
    let player: Player | undefined;

    const samplePosition = (finished = false): PlaybackSample | undefined => {
      if (!player) return;
      try {
        const seconds = Math.floor(player.getCurrentTime());
        const duration = Math.floor(player.getDuration()) || 0;
        if (Number.isFinite(seconds) && seconds >= 0) return { seconds, duration, finished };
      } catch {
        // The iframe can disappear while navigating.
      }
    };

    const state = (data: number) => {
      if (!active || data === previousState) return;
      const before = previousState;
      previousState = data;
      if (data !== 1 && (data !== 2 && data !== 0 || !lastPlaying)) return;
      const sample = samplePosition(data === 0);
      if (!sample) return;
      if (data === 1) {
        lastSample = lastPlaying = sample;
        onPlayback(sample, 'play');
      } else if (data === 0) {
        lastSample = sample;
        onPlayback(sample, 'ended');
      } else if (isPlaybackPause(before, sample, lastPlaying)) {
        lastSample = sample;
        onPlayback(sample, 'pause');
      }
    };

    void youtubeReady().then(api => {
      if (!active || !iframe.isConnected) return;
      player = new api.Player(iframe, {
        events: {
          onReady: event => {
            player = event.target;
            state(player.getPlayerState());
          },
          onStateChange: event => {
            player = event.target;
            state(event.data);
          },
        },
      });
    }).catch(() => { if (active) onUnavailable?.(); });

    const tick = window.setInterval(() => {
      const sample = previousState === 1 ? samplePosition() : undefined;
      if (!sample) return;
      lastSample = lastPlaying = sample;
      onPlayback(sample, 'tick');
    }, 1000);
    const hide = () => {
      const sample = (previousState === 1 ? samplePosition() : undefined) ?? lastSample;
      if (sample) onPlayback(sample, 'leave');
    };
    const visibility = () => { if (document.visibilityState === 'hidden') hide(); };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', hide);
    return () => {
      hide();
      active = false;
      window.clearInterval(tick);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', hide);
      // React owns the iframe element; let it finish DOM removal before disposing the SDK object.
      queueMicrotask(() => { if (!iframe.isConnected) { try { player?.destroy(); } catch { /* iframe already removed */ } } });
    };
  }, [iframeRef, onPlayback, onUnavailable]);
}
