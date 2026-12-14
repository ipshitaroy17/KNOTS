'use client';

import { useEffect, useRef, useState } from 'react';
import RememberedVideo from './RememberedVideo';
import { matchStarterVideos, normalizeVideoQuery, type CrochetVideo, type SearchResults } from '@/lib/youtube/discovery';

type LoadState = { data: SearchResults; pending: boolean; error: string };

type Recommendation = { title: string; reason: string; limit: number };

export default function VideoDiscovery({ query, recommendation }: { query: string; recommendation?: Recommendation }) {
  const headingId = recommendation ? 'dashboard-recommended-topic' : 'crochet-videos';
  const Heading = recommendation ? 'h3' : 'h2';
  const search = normalizeVideoQuery(query);
  const canSearch = search.length >= 2 && /[\p{L}\p{N}]/u.test(search);
  const [state, setState] = useState<LoadState>(() => ({
    data: { videos: search ? [] : matchStarterVideos(''), source: 'starter', nextPageToken: null },
    pending: canSearch,
    error: '',
  }));
  const [selected, setSelected] = useState<CrochetVideo | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const nextRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!canSearch) return;
    const controller = new AbortController();
    fetch(`/api/videos/search?${new URLSearchParams({ q: search })}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Search failed');
        return await response.json() as SearchResults;
      })
      .then((data) => {
        if (!controller.signal.aborted) setState({ data, pending: false, error: '' });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState((current) => ({
          ...current, pending: false, error: 'Live video search is temporarily unavailable.',
        }));
      });
    return () => {
      controller.abort();
      nextRequest.current?.abort();
    };
  }, [canSearch, search]);

  async function loadMore() {
    if (!state.data.nextPageToken || nextRequest.current) return;
    const controller = new AbortController();
    nextRequest.current = controller;
    setState((current) => ({ ...current, pending: true, error: '' }));
    try {
      const params = new URLSearchParams({ q: search, page: state.data.nextPageToken });
      const response = await fetch(`/api/videos/search?${params}`, { signal: controller.signal });
      if (!response.ok) throw new Error('Search failed');
      const result: SearchResults = await response.json();
      if (result.source !== 'youtube') throw new Error('Live search unavailable');
      if (controller.signal.aborted) return;
      setState((current) => {
        const videos = new Map(current.data.videos.map((video) => [video.id, video]));
        for (const video of result.videos) if (!videos.has(video.id)) videos.set(video.id, video);
        return { data: { ...result, videos: [...videos.values()] }, pending: false, error: '' };
      });
    } catch {
      if (!controller.signal.aborted) setState((current) => ({
        ...current, pending: false, error: 'Could not load more videos. Try again in a moment.',
      }));
    } finally {
      nextRequest.current = null;
    }
  }

  function watch(video: CrochetVideo) {
    setSelected(video);
    requestAnimationFrame(() => heading.current?.focus());
  }

  const videos = recommendation ? state.data.videos.slice(0, recommendation.limit) : state.data.videos;

  return (
    <section aria-labelledby={headingId} className={recommendation ? 'space-y-4' : 'mb-10 space-y-5'}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {!recommendation && <span className="tag bg-lilac text-xs">Watch in KNOTS</span>}
          <Heading id={headingId} className={recommendation ? 'font-display text-xl font-bold text-ink' : 'dsp mt-2 text-2xl text-ink sm:text-3xl'}>
            {recommendation?.title ?? (search ? `Crochet videos for “${search}”` : 'Crochet video tutorials')}
          </Heading>
          <p className="text-sm text-ink/75">
            {recommendation?.reason ?? (search ? 'Pick a video to watch here. Videos and playback are provided by YouTube.' : 'Try searching for lily or granny square, or pick a starter video below.')}
          </p>
        </div>
        <a href={`https://www.youtube.com/results?${new URLSearchParams({ search_query: `${search} crochet tutorial`.trim() })}`}
          target="_blank" rel="noopener noreferrer" className="inline-flex rounded bg-white p-2" aria-label="Find these crochet tutorials on YouTube">
          {/* eslint-disable-next-line @next/next/no-img-element -- use the official YouTube brand asset */}
          <img src="/brands/youtube.png" alt="YouTube" width={84} height={19} />
        </a>
      </header>

      {selected && (
        <div className="c space-y-4 bg-card p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h3 ref={heading} tabIndex={-1} className="font-display text-xl font-bold text-ink">{selected.title}</h3>
            <button type="button" className="tb bg-pink" onClick={() => {
              setSelected(null);
              document.getElementById(`watch-${selected.id}`)?.focus();
            }}>Close player</button>
          </div>
          <RememberedVideo key={selected.id} video={selected} />
        </div>
      )}

      {state.pending && <p role="status" className="text-sm">Searching YouTube…</p>}
      {state.error && <p role="status" className="text-sm">{state.error}</p>}
      {state.data.reason && (
        <p className="text-sm text-ink/75">
          {state.data.reason === 'disabled' ? 'Live YouTube search is disabled.' : 'Live YouTube search is unavailable right now.'}
          {videos.length > 0 && ' Showing matches from the starter collection.'}
        </p>
      )}
      {!state.pending && !state.data.videos.length && (
        <p className="c bg-card p-4 text-sm">{recommendation ? 'No videos for this topic right now. Try another topic or browse Discover.' : 'No video matches. Try a broader topic, like crochet flowers.'}</p>
      )}
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {videos.map((video) => (
          <li key={video.id} className="h-full">
            <button type="button" id={`watch-${video.id}`} aria-pressed={selected?.id === video.id}
              onClick={() => watch(video)}
              className="c flex h-full w-full flex-col overflow-hidden bg-card text-left hover:bg-pink">
              {/* eslint-disable-next-line @next/next/no-img-element -- use YouTube’s original thumbnail directly */}
              <img src={`https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`} alt="" loading="lazy"
                className="aspect-video w-full bg-lilac object-contain" width={320} height={180} />
              <span className="flex flex-col gap-1 p-3">
                <span className="font-display font-bold leading-snug">{video.title}</span>
                <span className="text-xs text-ink/75">{video.channel} · YouTube</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!recommendation && state.data.nextPageToken && (
        <button type="button" disabled={state.pending} onClick={loadMore} className="bt bg-sage px-4">
          {state.pending ? 'Loading…' : 'Load more videos'}
        </button>
      )}
    </section>
  );
}
