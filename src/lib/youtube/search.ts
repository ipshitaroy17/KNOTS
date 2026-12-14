import { matchStarterVideos, normalizeVideoQuery, parseCreatorChapters, type CrochetVideo, type SearchResults } from './discovery.ts';
import { parseYouTubeVideoId } from './parseVideoId.ts';

const globalSearchLimit = 10;
const cacheMs = 60 * 60 * 1000;
const cache = new Map<string, { expires: number; value: SearchResults }>();
const inFlight = new Map<string, Promise<SearchResults>>();
let recentCalls: number[] = [];

const pageTokenPattern = /^[A-Za-z0-9_-]{1,180}$/;
export function isVideoSearchPageToken(value: string): boolean {
  return pageTokenPattern.test(value);
}

export function parseVideoSearch(params: URLSearchParams) {
  const raw = params.get('q') ?? '';
  const query = normalizeVideoQuery(raw);
  const page = params.get('page') ?? '';
  if (raw.length > 160 || query.length < 2 || !/[\p{L}\p{N}]/u.test(query) || (page && !isVideoSearchPageToken(page))) return null;
  return { query, page };
}

export const invalidVideoSearch = { error: 'Enter a crochet topic with at least two characters.' };

function plainText(text: string): string {
  const entities: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
  return text.replace(/&(#(?:x[\da-f]+|\d+)|amp|quot|apos|lt|gt|nbsp);/gi, (match, key: string) => {
    if (!key.startsWith('#')) return entities[key.toLowerCase()] ?? match;
    const hex = key[1].toLowerCase() === 'x';
    const code = parseInt(key.slice(hex ? 2 : 1), hex ? 16 : 10);
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : match;
  });
}

type YoutubeResponse = {
  nextPageToken?: unknown;
  items?: {
    id?: { videoId?: unknown };
    snippet?: { title?: unknown; channelTitle?: unknown; description?: unknown };
  }[];
};

export function starterSearch(query: string, reason: 'disabled' | 'unavailable'): SearchResults {
  return { videos: matchStarterVideos(query), source: 'starter', nextPageToken: null, reason };
}

async function requestVideos(query: string, pageToken: string, key: string): Promise<SearchResults> {
  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.search = new URLSearchParams({
    part: 'snippet', type: 'video', videoEmbeddable: 'true', videoSyndicated: 'true',
    safeSearch: 'moderate', maxResults: '18',
    q: `${query.replace(/[|-]/g, ' ')} crochet tutorial`,
    fields: 'nextPageToken,items(id/videoId,snippet(title,channelTitle,description))',
  }).toString();
  if (pageToken) url.searchParams.set('pageToken', pageToken);
  const response = await fetch(url, {
    headers: { 'x-goog-api-key': key },
    signal: AbortSignal.timeout(6500),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('YouTube search failed');
  const data: YoutubeResponse = await response.json();
  const videos: CrochetVideo[] = [];
  const seen = new Set<string>();
  for (const item of Array.isArray(data.items) ? data.items : []) {
    const id = item?.id?.videoId;
    const { title, channelTitle, description } = item?.snippet ?? {};
    if (typeof id !== 'string' || parseYouTubeVideoId(`https://youtu.be/${id}`) !== id
      || seen.has(id) || typeof title !== 'string' || typeof channelTitle !== 'string') continue;
    seen.add(id);
    videos.push({
      id, title: plainText(title), channel: plainText(channelTitle),
      chapters: typeof description === 'string' ? parseCreatorChapters(plainText(description)) : [],
    });
  }
  const nextPageToken = typeof data.nextPageToken === 'string'
    && data.nextPageToken !== pageToken && isVideoSearchPageToken(data.nextPageToken)
    ? data.nextPageToken : null;
  return { videos, source: 'youtube', nextPageToken };
}

export async function searchCrochetVideos(input: string, pageToken: string): Promise<SearchResults> {
  const query = normalizeVideoQuery(input);
  const key = process.env.YOUTUBE_DATA_API_KEY?.trim();
  if (!key) return starterSearch(query, 'disabled');
  const cacheKey = JSON.stringify([query, pageToken]);
  const saved = cache.get(cacheKey);
  const now = Date.now();
  if (saved && saved.expires > now) return saved.value;
  const queued = inFlight.get(cacheKey);
  if (queued) return queued;
  recentCalls = recentCalls.filter((time) => now - time < 60_000);
  if (recentCalls.length >= globalSearchLimit) return starterSearch(query, 'unavailable');
  recentCalls.push(now);
  const task = requestVideos(query, pageToken, key)
    .then((value) => {
      if (cache.size >= 256) {
        const oldest = cache.keys().next().value;
        if (oldest !== undefined) cache.delete(oldest);
      }
      cache.set(cacheKey, { expires: Date.now() + cacheMs, value });
      return value;
    })
    .catch(() => starterSearch(query, 'unavailable'))
    .finally(() => inFlight.delete(cacheKey));
  inFlight.set(cacheKey, task);
  return task;
}
