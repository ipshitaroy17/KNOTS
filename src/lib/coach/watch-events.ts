import type { CoachWatchContext } from './watch-context';

export const ASK_VIDEO_COACH = 'knots:ask-video-coach';
export type VideoCoachRequest = { context: CoachWatchContext; draft?: string };

export function askAboutVideo(context: CoachWatchContext, draft?: string) {
  window.dispatchEvent(new CustomEvent<VideoCoachRequest>(ASK_VIDEO_COACH, { detail: { context, draft } }));
}
