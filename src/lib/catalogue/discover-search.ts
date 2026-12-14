import { sanitizeCategoryFilter, sanitizeDifficultyFilter } from './categories';

const topics: Record<string, [string, RegExp]> = {
  'home-decor': ['home decor', /\bhome[ -]decor\b/],
  flowers: ['flowers', /\bflowers?\b/],
  keychains: ['keychains', /\bkey[ -]?chains?\b/],
  accessories: ['accessories', /\baccessor(?:y|ies)\b/],
  bags: ['bags', /\bbags?\b/],
  amigurumi: ['amigurumi', /\bamigurumi\b/],
  clothes: ['clothes', /\b(?:clothes|clothing|wearables?)\b/],
};
const normalize = (input: string) => input.normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ');

export function discoverVideoQuery(search = '', category?: string, difficulty?: string): string {
  const topic = topics[sanitizeCategoryFilter(category) ?? ''];
  const level = sanitizeDifficultyFilter(difficulty);
  const terms = normalize(search).slice(0, 80);
  const suffix = [topic && !topic[1].test(terms) ? topic[0] : '',
    level && !terms.split(/[^\p{L}\p{N}]+/u).some(word => word === level || word === level + 's') ? level : '']
    .filter(Boolean).join(' ');
  return [terms.slice(0, 80 - suffix.length - (suffix ? 1 : 0)).trim(), suffix].filter(Boolean).join(' ');
}

const stop = new Set(['a', 'an', 'the', 'for', 'to', 'how', 'crochet', 'crocheted', 'tutorial', 'tutorials', 'pattern', 'patterns']);
const words = (text: string) => normalize(text).match(/[\p{L}\p{N}]+/gu) ?? [];
function singular(word: string) {
  if (word.length > 4 && word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.length > 3 && /(?:ch|sh|x|z|ss)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

export function matchesCatalogueSearch(project: { title: string; description: string | null; category: string; skills: string[] }, search = '') {
  const terms = words(search.slice(0, 80)).filter(word => !stop.has(word));
  if (!terms.length) return true;
  const available = new Set(words([project.title, project.description ?? '', project.category, ...project.skills].join(' ')).map(singular));
  return terms.every(term => available.has(singular(term)));
}
