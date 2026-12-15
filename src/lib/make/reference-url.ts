/** Library cards request an authenticated thumbnail, never a public Storage URL. */
export function savedMakeThumbnailUrl(project: { category: string; slug: string }) {
  if (project.category !== 'custom-make') return undefined;
  const match = /^make-([\w-]{1,120})$/.exec(project.slug);
  return match ? `/api/make/${encodeURIComponent(match[1])}/image?size=thumb` : undefined;
}
