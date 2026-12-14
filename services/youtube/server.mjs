import { timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { invalidVideoSearch, parseVideoSearch, searchCrochetVideos } from '../../src/lib/youtube/search.ts';

function json(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(body));
}

function allowed(header, token) {
  if (!token || typeof header !== 'string') return false;
  const actual = Buffer.from(header);
  const expected = Buffer.from(`Bearer ${token}`);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function createYouTubeServer() {
  const token = process.env.YOUTUBE_SEARCH_SERVICE_TOKEN?.trim();
  return createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://localhost');
      if (url.pathname !== '/healthz' && url.pathname !== '/search') return json(response, 404, { error: 'Not found.' });
      if (request.method !== 'GET') {
        response.setHeader('Allow', 'GET');
        return json(response, 405, { error: 'Method not allowed.' });
      }
      if (url.pathname === '/healthz') {
        const ready = Boolean(token && process.env.YOUTUBE_DATA_API_KEY?.trim());
        return json(response, ready ? 200 : 503, { ok: ready });
      }
      if (!allowed(request.headers.authorization, token)) return json(response, 401, { error: 'Unauthorized.' });
      const input = parseVideoSearch(url.searchParams);
      if (!input) return json(response, 400, invalidVideoSearch);
      return json(response, 200, await searchCrochetVideos(input.query, input.page));
    } catch {
      return json(response, 500, { error: 'Video search is unavailable.' });
    }
  });
}

if (import.meta.main) {
  const port = Number(process.env.PORT ?? 10000);
  createYouTubeServer().listen(port, '0.0.0.0', () => console.log('YouTube search service listening'));
}
