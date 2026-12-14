export type TutorialPlace = {
  slug: string;
  tutorialKey: string;
  stepId: string;
  finished: boolean;
};

const routePart = /^[\w-]{1,150}$/;
export function parseTutorialPlace(input: unknown): TutorialPlace | null {
  if (!input || typeof input !== 'object') return null;
  const { slug, tutorialKey, stepId, finished } = input as Partial<TutorialPlace>;
  if (typeof slug !== 'string' || !routePart.test(slug)
    || typeof tutorialKey !== 'string' || !routePart.test(tutorialKey)
    || typeof stepId !== 'string' || !stepId || stepId.length > 250
    || typeof finished !== 'boolean') return null;
  return { slug, tutorialKey, stepId, finished };
}

export function resolveTutorialPlace(
  place: TutorialPlace,
  steps: readonly { id: string; stepNumber: number }[],
) {
  const ordered = [...steps].sort((a, b) => a.stepNumber - b.stepNumber);
  const index = ordered.findIndex((step) => step.id === place.stepId);
  if (index === -1) return null;
  const step = index + 1;
  const total = ordered.length;
  const finished = place.finished && step === total;
  const params = new URLSearchParams({ view: 'guided', step: String(step) });
  return {
    step, total, finished,
    href: `/projects/${encodeURIComponent(place.slug)}/tutorials/${encodeURIComponent(place.tutorialKey)}?${params}`,
  };
}
