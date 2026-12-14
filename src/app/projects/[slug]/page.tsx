import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { connection } from 'next/server';
import { getMakeProposalBySlug, getProjectBySlug } from '@/lib/catalogue/queries';
import { getCategoryLabel, getDifficultyLabel } from '@/lib/catalogue/categories';
import { isProjectSavedByUser } from '@/lib/catalogue/saved-projects';
import { getVerifiedTutorialsByProjectId } from '@/lib/tutorials/queries';
import SaveButton from '@/components/catalogue/SaveButton';
import PlannedImage from '@/components/catalogue/PlannedImage';
import WorkspaceCounters from '@/components/workspace/WorkspaceCounters';

export const instant = false;

interface ProjectDetailPageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function ProjectDetailPage({ params, searchParams }: ProjectDetailPageProps) {
  await connection();
  const { slug } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};

  const queryParams = new URLSearchParams();
  for (const [key, val] of Object.entries(resolvedSearchParams)) {
    if (typeof val === 'string' && val.trim()) {
      queryParams.set(key, val.trim());
    }
  }
  const backHref = queryParams.toString() ? `/explore?${queryParams.toString()}` : '/explore';

  const project = await getProjectBySlug(slug);

  if (!project || !project.published) {
    notFound();
  }

  const isSaved = await isProjectSavedByUser(project.id);
  const makeProposal = slug.startsWith('make-')
    ? await getMakeProposalBySlug(slug)
    : null;
  const tutorials = makeProposal ? [] : await getVerifiedTutorialsByProjectId(project.id);

  const thumbnailSrc =
    project.thumbnail_url || '/illustrations/projects/project-placeholder.svg';

  return (
    <div className="w-full flex flex-col gap-8 pb-12">
      {/* ── Back Link ── */}
      <div>
        <Link
          href={backHref}
          className="tb text-xs bg-card inline-flex items-center gap-1.5"
        >
          <span aria-hidden="true">&larr;</span>
          <span>Back to Discover</span>
        </Link>
      </div>

      {/* ── Main Workspace Grid (2fr / 1fr on desktop) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-7 items-start">
        {/* Left Column: Project Details, Tutorials, Materials, Skills */}
        <div className="flex flex-col gap-7">
          {/* Header Showcase Card */}
          <div className="c bg-card p-6 sm:p-8 flex flex-col md:flex-row gap-6 items-start">
            {makeProposal ? (
              <PlannedImage proposalId={makeProposal.id || slug.slice(5)}
                hasImage={Boolean(makeProposal.image_storage_path || makeProposal.image_file || makeProposal.image_data_url)} />
            ) : <div className="c relative w-full md:w-56 aspect-[4/3] bg-pink overflow-hidden shrink-0">
              <Image
                src={thumbnailSrc}
                alt={`Illustration of ${project.title}`}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 240px"
                className="object-cover"
              />
              <span className="tag bg-card text-xs absolute top-2.5 left-2.5">
                {getCategoryLabel(project.category)}
              </span>
            </div>}

            <div className="flex flex-col gap-3 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="tag bg-sage text-xs">
                  {getDifficultyLabel(project.difficulty)}
                </span>
                {project.estimated_duration && (
                  <span className="tag bg-butter text-xs">
                    {project.estimated_duration}
                  </span>
                )}
              </div>

              <h1 className="font-display font-bold text-3xl sm:text-4xl text-ink leading-tight">
                {project.title}
              </h1>

              {project.description && (
                <p className="text-base text-ink/80 leading-relaxed">
                  {project.description}
                </p>
              )}

              <div className="pt-1">
                <SaveButton
                  projectId={project.id}
                  initialIsSaved={isSaved}
                  projectTitle={project.title}
                  variant="detail"
                />
                {isSaved && <Link href={`/community?${new URLSearchParams({ project: project.id, new: '1' })}`}
                  className="tb mt-2 inline-flex bg-pink text-sm">Share to Community</Link>}
              </div>
            </div>
          </div>

          {/* Tutorials or Generated Make Pattern Section */}
          {makeProposal?.project ? (
            <div className="c bg-lilac p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="tag bg-butter text-xs">
                  AI-Generated Pattern · {makeProposal.project.stitchesAndTechniques.terminology} Terms
                </span>
                <Link
                  href={`/coach?proposalId=${encodeURIComponent(makeProposal.id)}`}
                  className="bt bg-sage text-xs px-4 py-1.5 min-h-[36px]"
                >
                  Ask AI Coach →
                </Link>
              </div>
              <h2 className="font-display font-bold text-2xl text-ink">
                Step-by-Step Pattern
              </h2>
              {makeProposal.project.pattern.preparation.length > 0 && (
                <div>
                  <h3 className="font-display font-bold text-sm mb-1">Preparation</h3>
                  <ul className="list-disc pl-5 text-sm flex flex-col gap-1">
                    {makeProposal.project.pattern.preparation.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              <ol className="flex flex-col gap-2">
                {makeProposal.project.pattern.roundsOrRows.map((step) => (
                  <li key={step.stepNumber} className="c bg-card p-3 shadow-[3px_3px_0_#2A2528] text-sm">
                    <div className="flex justify-between gap-2 font-bold mb-0.5">
                      <span>{step.label}</span>
                      <span className="tag bg-butter text-xs px-2 py-0">{step.stitchCount}</span>
                    </div>
                    <p>{step.instruction}</p>
                  </li>
                ))}
              </ol>
              {makeProposal.project.pattern.finishing.length > 0 && (
                <div>
                  <h3 className="font-display font-bold text-sm mb-1">Assembly &amp; Finishing</h3>
                  <ul className="list-disc pl-5 text-sm flex flex-col gap-1">
                    {[...makeProposal.project.pattern.assembly, ...makeProposal.project.pattern.finishing].map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : tutorials.length > 0 ? (
            <div className="flex flex-col gap-4">
              <h2 className="font-display font-bold text-2xl text-ink">
                Available Tutorials ({tutorials.length})
              </h2>
              {tutorials.map((tut) => (
                <div
                  key={tut.id}
                  className="c bg-sage p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex-1 flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tag bg-card text-xs">
                        {tut.terminology} Terms
                      </span>
                      {tut.videoCreatorName && (
                        <span className="text-xs font-bold text-ink/80">
                          by {tut.videoCreatorName}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display font-bold text-xl text-ink">
                      {tut.title}
                    </h3>
                    {tut.learningObjective && (
                      <p className="text-sm text-ink/80">{tut.learningObjective}</p>
                    )}
                  </div>
                  <Link
                    href={`/projects/${project.slug}/tutorials/${tut.tutorialKey}`}
                    className="bt bg-butter text-sm shrink-0"
                  >
                    Open Lesson →
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <div className="c bg-butter p-6 flex flex-col gap-2">
              <span className="tag bg-card text-xs self-start">
                Tutorial coming soon
              </span>
              <h2 className="font-display font-bold text-xl text-ink">
                Guided &amp; Video Lesson in Preparation
              </h2>
              <p className="text-sm text-ink/85">
                We are preparing synchronized video timestamps and step-by-step instructions for this project. Meanwhile, you can use the stitch counters and notes on the right!
              </p>
            </div>
          )}

          {/* Materials & Skills */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <section className="c bg-card p-5 flex flex-col gap-3">
              <h2 className="font-display font-bold text-lg text-ink">
                Suggested Materials
              </h2>
              {project.materials && project.materials.length > 0 ? (
                <ul className="flex flex-col gap-2 text-sm text-ink">
                  {project.materials.map((mat, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="font-bold">•</span>
                      <span>{mat}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink/70">Standard crochet yarn and suitable hook.</p>
              )}
            </section>

            <section className="c bg-card p-5 flex flex-col gap-3">
              <h2 className="font-display font-bold text-lg text-ink">
                Skills &amp; Stitches
              </h2>
              {project.skills && project.skills.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {project.skills.map((skill, i) => (
                    <span key={i} className="tag bg-lilac text-xs">
                      {skill}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-ink/70">Foundational crochet stitches.</p>
              )}
            </section>
          </div>
        </div>

        {/* Right Column: Interactive Counters & Notes */}
        <div className="flex flex-col gap-5">
          <div className="c bg-sage p-4 flex flex-col gap-1">
            <span className="font-display font-bold text-xs uppercase text-ink/75">
              COACH · Preview
            </span>
            <p className="text-sm text-ink">
              Need help with a stitch on <strong>{project.title}</strong>? Ask the AI Coach!
            </p>
            <Link
              href="/coach"
              className="tb text-xs bg-card self-start mt-2 min-h-[36px] px-3 py-1"
            >
              Open AI Coach →
            </Link>
          </div>

          <WorkspaceCounters projectId={project.id} />
        </div>
      </div>
    </div>
  );
}
