'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState } from 'react';
import type { Project } from '@/lib/catalogue/types';
import { getCategoryLabel, getDifficultyLabel } from '@/lib/catalogue/categories';
import SaveButton from './SaveButton';

const PASTEL_BGS = ['bg-pink', 'bg-sage', 'bg-lilac', 'bg-butter'];

function ProjectMotif({ index }: { index: number }) {
  const idx = index % 4;
  if (idx === 0) {
    return (
      <svg viewBox="0 0 120 120" width="120" height="120" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true">
        <g stroke="#2A2528" strokeWidth="3" fill="#FFFDF6">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <ellipse key={a} cx="60" cy="26" rx="12" ry="20" transform={`rotate(${a} 60 60)`} />
          ))}
          <circle cx="60" cy="60" r="13" fill="#FBE9A0" />
        </g>
      </svg>
    );
  }
  if (idx === 1) {
    return (
      <svg viewBox="0 0 120 120" width="120" height="120" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true">
        <g stroke="#2A2528" strokeWidth="3" fill="#FFFDF6">
          <ellipse cx="44" cy="28" rx="10" ry="24" />
          <ellipse cx="76" cy="28" rx="10" ry="24" />
          <circle cx="60" cy="76" r="32" />
          <circle cx="48" cy="72" r="3" fill="#2A2528" />
          <circle cx="72" cy="72" r="3" fill="#2A2528" />
          <circle cx="60" cy="84" r="5" fill="#F7C4D0" />
        </g>
      </svg>
    );
  }
  if (idx === 2) {
    return (
      <svg viewBox="0 0 120 120" width="120" height="120" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true">
        <g stroke="#2A2528" strokeWidth="3" fill="none">
          <path d="M40 50c0-34 40-34 40 0" />
          <rect x="24" y="48" width="72" height="56" rx="12" fill="#FBE9A0" />
          <path d="M24 70h72M24 88h72" strokeDasharray="6 6" />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 120" width="120" height="120" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true">
      <g stroke="#2A2528" strokeWidth="3">
        {['#F7C4D0', '#FFFDF6', '#D9CCF2', '#FFFDF6', '#BDDBB6', '#FFFDF6', '#D9CCF2', '#FFFDF6', '#F7C4D0'].map((f, k) => (
          <rect key={k} x={10 + 35 * (k % 3)} y={10 + 35 * Math.floor(k / 3)} width="30" height="30" rx="5" fill={f} />
        ))}
      </g>
    </svg>
  );
}

interface ProjectCardProps {
  project: Project;
  index?: number;
  priority?: boolean;
  initialIsSaved?: boolean;
  searchQueryString?: string;
  privateThumbnailUrl?: string;
}

export default function ProjectCard({
  project,
  index = 0,
  priority = false,
  initialIsSaved = false,
  searchQueryString,
  privateThumbnailUrl,
}: ProjectCardProps) {
  const [hasImgError, setHasImgError] = useState(false);
  const [failedPrivateUrl, setFailedPrivateUrl] = useState<string>();
  const bgClass = PASTEL_BGS[index % PASTEL_BGS.length];

  const projectHref = searchQueryString
    ? `/projects/${project.slug}?${searchQueryString}`
    : `/projects/${project.slug}`;

  const hasRealImage = project.thumbnail_url && !hasImgError;

  return (
    <article className="c pc flex flex-col h-full bg-card hover:-translate-y-1 hover:shadow-[11px_11px_0_#2A2528] transition-all duration-200">
      {/* ── Header Thumbnail Area ── */}
      <div className={`th relative w-full h-[140px] border-b-3 border-ink ${bgClass} overflow-hidden flex items-center justify-center`}>
        {privateThumbnailUrl && failedPrivateUrl !== privateThumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- Only the browser can send the owner’s session directly to the image route.
          <img
            src={privateThumbnailUrl}
            alt={`Reference photo for ${project.title}`}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-contain"
            onError={() => setFailedPrivateUrl(privateThumbnailUrl)}
          />
        ) : hasRealImage ? (
          <Image
            src={project.thumbnail_url!}
            alt={project.title}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            priority={priority}
            className="object-cover"
            onError={() => setHasImgError(true)}
          />
        ) : (
          <ProjectMotif index={index} />
        )}

        {/* Top Left: Save Pill */}
        <div className="absolute top-2.5 left-2.5 z-10">
          <SaveButton
            projectId={project.id}
            initialIsSaved={initialIsSaved}
            projectTitle={project.title}
            variant="card"
          />
        </div>

        {/* Top Right: Tutorial Pill */}
        <div className="absolute top-2.5 right-2.5 z-10">
          <span className="tag text-xs bg-card px-2.5 py-0.5">
            {privateThumbnailUrl ? 'Make This' : 'Tutorial coming soon'}
          </span>
        </div>

        {/* Bottom Left: Category Pill */}
        <div className="absolute bottom-2.5 left-2.5 z-10">
          <span className="tag text-xs bg-card px-2.5 py-0.5">
            {getCategoryLabel(project.category)}
          </span>
        </div>
      </div>

      {/* ── Content Body ── */}
      <div className="b p-4 flex flex-col flex-1 gap-2">
        <div className="flex items-center gap-2">
          <span className="tag text-xs bg-sage px-2 py-0.5">
            {getDifficultyLabel(project.difficulty)}
          </span>
          {project.estimated_minutes && (
            <span className="text-xs font-semibold text-ink/70">
              ~{project.estimated_minutes} mins
            </span>
          )}
        </div>

        <h3 className="font-display font-bold text-xl text-ink leading-snug line-clamp-1">
          {project.title}
        </h3>

        {project.description && (
          <p className="text-sm text-ink/80 line-clamp-2 leading-relaxed flex-1">
            {project.description}
          </p>
        )}

        <div className="pt-2 mt-auto">
          <Link
            href={projectHref}
            className="tag bg-sage text-xs inline-flex items-center gap-1 hover:bg-sage/80 transition-colors"
          >
            Open workspace →
          </Link>
        </div>
      </div>
    </article>
  );
}
