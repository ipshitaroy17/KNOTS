export type Chapter = { label: string; seconds: number };
export type CrochetVideo = { id: string; title: string; channel: string; chapters: Chapter[] };
export type SearchResults = {
  videos: CrochetVideo[];
  source: 'youtube' | 'starter';
  nextPageToken: string | null;
  reason?: 'disabled' | 'unavailable';
};

export const starterVideos: CrochetVideo[] = [
  {
    id: 'h1iXqDpZNo4', title: 'Crochet Lily of the Valley ❤️ Step by Step Tutorial for Beginners', channel: 'vvw.studio',
    chapters: [{ label: 'Flower', seconds: 37 }, { label: 'Leaf', seconds: 848 }, { label: 'Stem', seconds: 1231 }, { label: 'Showcase', seconds: 1457 }],
  },
  { id: 'OEqUUawZHD8', title: 'How to Crochet Lily of the Valley | Step by Step Crochet Flower Tutorial', channel: 'Knitting Love', chapters: [] },
  { id: 'GALGQdP_POw', title: 'CROCHET: How to Crochet a Granny Square | Absolute Beginners | Bella Coco', channel: 'Bella Coco', chapters: [] },
  { id: 'LLiAJg0CyJE', title: 'LEFT HANDED CROCHET: How to crochet a granny square for beginners | Bella Coco', channel: 'Bella Coco', chapters: [] },
];

export function normalizeVideoQuery(query: string): string {
  return query.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase().slice(0, 80).trim();
}

const starterTags: Record<string, string> = {
  h1iXqDpZNo4: 'flowers beginner easy',
  OEqUUawZHD8: 'flowers beginner easy',
  GALGQdP_POw: 'home decor beginner easy',
  LLiAJg0CyJE: 'home decor beginner easy',
};

export function matchStarterVideos(query: string): CrochetVideo[] {
  const words = normalizeVideoQuery(query).match(/[\p{L}\p{N}]+/gu) ?? [];
  return starterVideos.filter(({ id, title, channel }) =>
    words.every((word) => `${title} ${channel} ${starterTags[id] ?? ''}`.toLowerCase().includes(word))
  );
}

export function parseCreatorChapters(description: string): Chapter[] {
  const chapters: Chapter[] = [];
  for (const line of description.split(/\r?\n/)) {
    const match = /^\s*(?:[-•]\s*)?(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)\s+(?:[-–—|]\s*)?(.{1,80}?)\s*$/.exec(line);
    if (!match) continue;
    const [, hours, minutes, seconds, label] = match;
    if (hours && Number(minutes) > 59) continue;
    const total = Number(hours ?? 0) * 3600 + Number(minutes) * 60 + Number(seconds);
    if (!label.trim() || label.includes('http') || total <= (chapters.at(-1)?.seconds ?? -1)) continue;
    chapters.push({ label, seconds: total });
    if (chapters.length >= 24) break;
  }
  return chapters.length > 1 ? chapters : [];
}

export function chapterTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const remainder = String(seconds % 60).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${remainder}` : `${minutes}:${remainder}`;
}
