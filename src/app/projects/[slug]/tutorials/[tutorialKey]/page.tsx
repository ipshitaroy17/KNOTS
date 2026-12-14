import { notFound } from 'next/navigation';
import Link from 'next/link';
import { connection } from 'next/server';
import { getProjectBySlug } from '@/lib/catalogue/queries';
import { getVerifiedTutorial, getVerifiedTutorialsByProjectId } from '@/lib/tutorials/queries';
import { isProjectSavedByUser } from '@/lib/catalogue/saved-projects';
import SaveButton from '@/components/catalogue/SaveButton';
import RememberedVideo from '@/components/tutorial/RememberedVideo';
import WrittenInstructions from '@/components/tutorial/WrittenInstructions';
import GuidedSteps from '@/components/tutorial/GuidedSteps';
import TutorialViewSwitcher from '@/components/tutorial/TutorialViewSwitcher';
import WorkspaceCounters from '@/components/workspace/WorkspaceCounters';
import { parseYouTubeVideoId, buildWatchUrl } from '@/lib/youtube/parseVideoId';

export const instant = false;

interface TutorialDetailPageProps {
  params: Promise<{ slug: string; tutorialKey: string }>;
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function TutorialDetailPage({ params, searchParams }: TutorialDetailPageProps) {
  await connection();
  const { slug, tutorialKey } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};

  const queryParams = new URLSearchParams();
  for (const [key, val] of Object.entries(resolvedSearchParams)) {
    if (typeof val === 'string' && val.trim() && key !== 'view') {
      queryParams.set(key, val.trim());
    }
  }

  const project = await getProjectBySlug(slug);
  if (!project || !project.published) {
    notFound();
  }
  const currentProject = project;

  const tutorial = await getVerifiedTutorial(slug, tutorialKey);
  if (!tutorial || tutorial.reviewStatus !== 'verified_published') {
    notFound();
  }
  const currentTutorial = tutorial;

  const siblingTutorials = await getVerifiedTutorialsByProjectId(currentProject.id);
  const isSaved = await isProjectSavedByUser(currentProject.id);

  const videoId = parseYouTubeVideoId(currentTutorial.videoUrl);
  const watchUrl = videoId ? buildWatchUrl(videoId) : null;

  const hasVideo = Boolean(videoId && currentTutorial.videoEmbedAllowed);
  const hasVideoUrlButNotAllowed =
    currentTutorial.videoUrl != null && currentTutorial.videoEmbedAllowed === false;
  const steps = currentTutorial.steps || [];
  const hasSteps = steps.length > 0;
  const videoChapters = steps.flatMap((step) => (
    step.timestampVerified && step.videoTimestampSeconds !== null
      && Number.isSafeInteger(step.videoTimestampSeconds) && step.videoTimestampSeconds >= 0
      ? [{ seconds: step.videoTimestampSeconds, label: step.title }]
      : []
  ));

  const rawView = typeof resolvedSearchParams.view === 'string' ? resolvedSearchParams.view : '';
  const activeView: 'video' | 'written' | 'guided' =
    rawView === 'guided'
      ? 'guided'
      : rawView === 'written'
      ? 'written'
      : rawView === 'video'
      ? 'video'
      : hasVideo
      ? 'video'
      : 'written';

  function buildViewHref(targetView: 'video' | 'written' | 'guided') {
    const p = new URLSearchParams(queryParams);
    p.set('view', targetView);
    return `/projects/${currentProject.slug}/tutorials/${currentTutorial.tutorialKey}?${p.toString()}`;
  }

  function buildSiblingHref(siblingKey: string) {
    const p = new URLSearchParams(queryParams);
    if (siblingKey !== currentTutorial.tutorialKey) p.delete('step');
    if (activeView !== 'video') {
      p.set('view', activeView);
    }
    return `/projects/${currentProject.slug}/tutorials/${siblingKey}${p.toString() ? `?${p.toString()}` : ''}`;
  }

  return (
    <div className="w-full flex flex-col gap-6 pb-12">
      {/* Back Link */}
      <div>
        <Link
          href={`/projects/${project.slug}${queryParams.toString() ? `?${queryParams.toString()}` : ''}`}
          className="tb text-xs bg-card inline-flex items-center gap-1.5"
        >
          <span aria-hidden="true">&larr;</span>
          <span>Back to {project.title}</span>
        </Link>
      </div>

      {/* Header Card */}
      <div className="c bg-card p-6 sm:p-8 flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="tag bg-sage text-xs">
            {tutorial.terminology} Crochet Terms
          </span>
          {tutorial.videoCreatorName && (
            <span className="tag bg-butter text-xs">
              Lesson by {tutorial.videoCreatorName}
            </span>
          )}
        </div>

        <h1 className="font-display font-bold text-3xl sm:text-4xl text-ink leading-tight">
          {tutorial.title}
        </h1>

        {tutorial.learningObjective && (
          <p className="text-base text-ink/80 leading-relaxed">
            {tutorial.learningObjective}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <SaveButton
            projectId={project.id}
            initialIsSaved={isSaved}
            projectTitle={project.title}
            variant="detail"
          />

          {watchUrl && (
            <a
              href={watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="bt bg-card text-sm px-5 py-2.5 min-h-[44px]"
            >
              Watch on YouTube ↗
            </a>
          )}
        </div>
      </div>

      {/* Sibling Lessons Switcher */}
      {siblingTutorials.length > 1 && (
        <div className="flex flex-wrap gap-2 items-center">
          <span className="font-display font-bold text-xs uppercase text-ink/70 mr-1">
            Lessons:
          </span>
          {siblingTutorials.map((sib) => (
            <Link
              key={sib.id}
              href={buildSiblingHref(sib.tutorialKey)}
              className={`tb text-xs ${
                sib.tutorialKey === tutorial.tutorialKey ? 'on bg-butter' : 'bg-card'
              }`}
            >
              {sib.title}
            </Link>
          ))}
        </div>
      )}

      {/* Main Workspace Split */}
      <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-7 items-start">
        {/* Left: Mode Switcher & Active View */}
        <div className="flex flex-col gap-5">
          <TutorialViewSwitcher
            activeView={activeView}
            videoHref={buildViewHref('video')}
            writtenHref={buildViewHref('written')}
            guidedHref={buildViewHref('guided')}
            hasVideo={hasVideo}
            hasSteps={hasSteps}
            stepsCount={steps.length}
          />

          {activeView === 'video' && (
            <div id="panel-video" role="tabpanel" aria-labelledby="tab-video">
              {hasVideo && videoId ? (
                <RememberedVideo key={videoId} video={{ id: videoId, title: tutorial.title, channel: tutorial.videoCreatorName ?? '', chapters: videoChapters }}
                  chapterHeading="Jump to a pattern step" tutorial={{ slug: currentProject.slug, key: currentTutorial.tutorialKey }} />
              ) : hasVideoUrlButNotAllowed ? (
                <div className="c bg-pink p-6 flex flex-col gap-3 items-start">
                  <span className="tag bg-card text-xs">Embed disabled</span>
                  <h3 className="font-display font-bold text-2xl text-ink">
                    This video cannot play inside KNOTS
                  </h3>
                  <p className="text-sm text-ink/85">
                    The creator disabled third-party embedding. Use the written pattern or open it directly on YouTube.
                  </p>
                  {watchUrl && (
                    <a
                      href={watchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bt bg-sage text-sm"
                    >
                      Watch on YouTube ↗
                    </a>
                  )}
                </div>
              ) : (
                <div className="c bg-lilac p-6 flex flex-col gap-2">
                  <span className="tag bg-card text-xs self-start">Video coming soon</span>
                  <p className="text-base text-ink/85">
                    A video demonstration for this lesson is not attached yet. Try the Guided or Written pattern tabs!
                  </p>
                </div>
              )}
            </div>
          )}

          {activeView === 'guided' && (
            <div id="panel-guided" role="tabpanel" aria-labelledby="tab-guided">
              <GuidedSteps
                key={tutorial.id}
                saveContext={{ slug: currentProject.slug, tutorialKey: currentTutorial.tutorialKey }}
                steps={steps}
                terminology={tutorial.terminology}
                abbreviations={tutorial.abbreviations}
                materialsDetails={tutorial.materialsDetails}
              />
            </div>
          )}

          {activeView === 'written' && (
            <div id="panel-written" role="tabpanel" aria-labelledby="tab-written">
              <WrittenInstructions
                terminology={tutorial.terminology}
                materialsDetails={tutorial.materialsDetails}
                abbreviations={tutorial.abbreviations}
                steps={steps}
                patternSourceTitle={tutorial.patternSourceTitle}
                patternSourceAuthor={tutorial.patternSourceAuthor}
                patternLicense={tutorial.patternLicense}
              />
            </div>
          )}
        </div>

        {/* Right: Counters & Notes */}
        <WorkspaceCounters />
      </div>
    </div>
  );
}
