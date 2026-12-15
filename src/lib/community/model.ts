import { parseYouTubeVideoId } from '../youtube/parseVideoId';

export const postKinds = { make: 'Show & Tell', help: 'Stitch Help' } as const;
export type PostKind = keyof typeof postKinds;
export const makeStages = { finished: 'Finished make', progress: 'Work in progress' } as const;
export type MakeStage = keyof typeof makeStages;
export const avatars = { initials: 'Initials', yarn: 'Yarn', flower: 'Flower', heart: 'Heart' } as const;
export type MakerAvatar = keyof typeof avatars;
export const reportReasons = ['Spam', 'Harassment', 'Inappropriate content', 'Something else'] as const;

export type Maker = { id: string; name: string; avatar: MakerAvatar; bio: string; tags: string[] };
export type TutorialChoice = { video: string } | { slug: string; key: string };
export type Post = {
  id: string; author: Pick<Maker, 'id' | 'name' | 'avatar'>; kind: PostKind; stage: MakeStage | null;
  caption: string; photo: boolean; tutorial: TutorialChoice | null; createdAt: string;
  likes: number; liked: boolean; replyCount: number; owner: boolean; reported: boolean;
};
export type PostReply = { id: string; author: Pick<Maker, 'id' | 'name' | 'avatar'>; text: string; createdAt: string };

export function validId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,120}$/.test(value);
}

export function publicText(value: unknown, max: number) {
  if (typeof value !== 'string') return null;
  const text = value.replace(/\r\n?/g, '\n').trim();
  if (text.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)
    || /[\w.%+-]+@[\w.-]+\.[a-z]{2,}/i.test(text)) return null;
  return text;
}

export function parseAccountDisplayName(value: unknown) {
  const name = publicText(value, 50);
  return name && !/[\r\n\t]/.test(name) ? name : null;
}

export function makerPortfolioPath(makerId: string) {
  return `/community/makers/${encodeURIComponent(makerId)}`;
}

export function parseMaker(form: FormData) {
  const name = publicText(form.get('name'), 50);
  const bio = publicText(form.get('bio'), 200);
  const avatar = form.get('avatar');
  const rawTags = publicText(form.get('tags'), 140);
  if (!name || bio === null || rawTags === null || typeof avatar !== 'string' || !Object.hasOwn(avatars, avatar)) return null;
  const tags = [...new Set(rawTags.split(',').map(tag => tag.trim()).filter(Boolean))];
  if (tags.length > 6 || tags.some(tag => tag.length > 22)) return null;
  return { name, bio, avatar: avatar as MakerAvatar, tags };
}

export function parseTutorialLink(value: unknown): TutorialChoice | null {
  if (typeof value !== 'string' || value.length > 400) return null;
  const link = value.trim();
  const lesson = /^\/projects\/([A-Za-z0-9_-]{1,120})\/tutorials\/([A-Za-z0-9_-]{1,120})$/.exec(link);
  if (lesson && !lesson[1].startsWith('make-')) return { slug: lesson[1], key: lesson[2] };
  if (!link.startsWith('https://')) return null;
  const video = parseYouTubeVideoId(link);
  return video ? { video } : null;
}

export function tutorialPath(tutorial: TutorialChoice) {
  return 'video' in tutorial ? `/community/video/${tutorial.video}` : `/projects/${tutorial.slug}/tutorials/${tutorial.key}`;
}

export function parsePost(form: FormData) {
  const kind = form.get('kind');
  const stage = form.get('stage');
  const caption = publicText(form.get('caption'), 1000);
  const link = form.get('tutorial');
  const source = form.get('sourceProject');
  if (kind !== 'make' && kind !== 'help') return { error: 'Choose a community tab.' };
  if (!caption) return { error: 'Write a caption or question of up to 1,000 characters without email addresses.' };
  if (kind === 'make' && stage !== 'finished' && stage !== 'progress') return { error: 'Choose the stage of your make.' };
  if (source && (!validId(source) || kind !== 'make')) return { error: 'Choose a saved project to share.' };
  const tutorial = link ? parseTutorialLink(link) : null;
  if (link && !tutorial) return { error: 'Use a YouTube video link or a published KNOTS lesson link.' };
  const photo = form.get('photo');
  const file = photo instanceof File && photo.size ? photo : null;
  if (kind === 'make' && !file) return { error: 'Choose a photo for Show & Tell.' };
  return { input: { kind, stage: kind === 'make' ? stage as MakeStage : null, caption, tutorial, file, source: source || null } };
}
