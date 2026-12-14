import type { Chapter } from '../youtube/discovery';
import type { PatternStep } from '../tutorials/types';

export type TutorialRef = { slug: string; key: string };
export type WorkspacePin = { id: string; tutorial?: TutorialRef };
export type VideoNote = { id: string; title: string; seconds: number };
export type SyncStep = { id: string; title: string; instruction?: string; seconds: number | null; stitchCount?: string | null };

export function parseWorkspacePin(value: unknown): WorkspacePin | null {
  if (!value || typeof value !== 'object') return null;
  const { id, tutorial } = value as Partial<WorkspacePin>;
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
  if (!tutorial || ![tutorial.slug, tutorial.key].every(x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,120}$/.test(x))) return { id };
  return { id, tutorial: { slug: tutorial.slug, key: tutorial.key } };
}

export function parseVideoNote(value: unknown): VideoNote | null {
  if (!value || typeof value !== 'object') return null;
  const { id, title, seconds } = value as Partial<VideoNote>;
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,60}$/.test(id) || typeof title !== 'string' || !title.trim()
    || typeof seconds !== 'number' || !Number.isSafeInteger(seconds) || seconds < 0 || seconds > 172800) return null;
  return { id, title: title.trim().slice(0, 160), seconds };
}

export function syncedSteps(pattern: readonly PatternStep[], chapters: readonly Chapter[]): SyncStep[] {
  if (pattern.length) return [...pattern].sort((a,b) => a.stepNumber-b.stepNumber).map(step => ({
    id: step.id, title: step.title, instruction: step.instruction, stitchCount: step.stitchCount,
    seconds: step.timestampVerified && step.videoTimestampSeconds !== null
      && Number.isSafeInteger(step.videoTimestampSeconds) && step.videoTimestampSeconds >= 0 ? step.videoTimestampSeconds : null,
  }));
  return chapters.map((chapter, index) => ({ id: `chapter-${index}`, title: chapter.label, seconds: chapter.seconds }));
}

export function activeSyncStep(steps: readonly SyncStep[], seconds: number) {
  let active: SyncStep | undefined;
  for (const step of steps) {
    if (step.seconds !== null && step.seconds <= seconds && (!active || step.seconds > (active.seconds ?? -1))) active = step;
  }
  return active;
}
