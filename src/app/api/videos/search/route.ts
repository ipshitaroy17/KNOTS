import { invalidVideoSearch, parseVideoSearch, searchCrochetVideos, starterSearch } from '@/lib/youtube/search';

const cacheHeaders = { 'Cache-Control': 'private, no-store' };

function searchServiceUrl(origin: string, query: string, page: string) {
  const url = new URL(origin);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:'))
    || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Invalid YouTube search service origin');
  }
  url.pathname = '/search';
  url.searchParams.set('q', query);
  if (page) url.searchParams.set('page', page);
  return url;
}

export async function GET(request: Request) {
  const input = parseVideoSearch(new URL(request.url).searchParams);
  if (!input) return Response.json(invalidVideoSearch, { status: 400, headers: cacheHeaders });

  const { query, page } = input;
  const origin = process.env.YOUTUBE_SEARCH_SERVICE_URL?.trim();
  const token = process.env.YOUTUBE_SEARCH_SERVICE_TOKEN?.trim();
  if (!origin && !token) {
    return Response.json(await searchCrochetVideos(query, page), { headers: cacheHeaders });
  }

  if (origin && token) {
    try {
      const response = await fetch(searchServiceUrl(origin, query, page), {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8500),
      });
      if (response.ok) {
        const result = await response.json();
        if (Array.isArray(result?.videos) && (result.source === 'youtube' || result.source === 'starter')) {
          return Response.json(result, { headers: cacheHeaders });
        }
      }
    } catch {
      // Serve the existing starter catalogue while the search service is unavailable.
    }
  }
  return Response.json(starterSearch(query, 'unavailable'), { headers: cacheHeaders });
}
