'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { SavedProjectItem } from '@/lib/catalogue/saved-projects';
import ProjectCard from '@/components/catalogue/ProjectCard';
import { savedMakeThumbnailUrl } from '@/lib/make/reference-url';

interface MyLibraryClientProps {
  initialSavedProjects: SavedProjectItem[];
}

export default function MyLibraryClient({ initialSavedProjects }: MyLibraryClientProps) {
  const [activeTab, setActiveTab] = useState<'in_progress' | 'saved' | 'completed'>('in_progress');

  const inProgressProjects = initialSavedProjects.filter(
    (p) => p.status === 'in_progress'
  );
  const plannedProjects = initialSavedProjects.filter(
    (p) => p.status === 'saved'
  );
  const completedProjects = initialSavedProjects.filter(
    (p) => p.status === 'completed'
  );

  const displayedList =
    activeTab === 'in_progress'
      ? inProgressProjects
      : activeTab === 'saved'
      ? plannedProjects
      : completedProjects;

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <span className="tag bg-butter text-xs self-start">My collection</span>
        <h1 className="dsp text-3xl sm:text-5xl text-ink leading-tight">
          My library
        </h1>
      </div>

      {/* ── Tabs ── */}
      <div className="flex gap-2.5 flex-wrap items-center">
        <button
          type="button"
          onClick={() => setActiveTab('in_progress')}
          className={`tb ${activeTab === 'in_progress' ? 'on bg-butter' : 'bg-card'}`}
        >
          In progress ({inProgressProjects.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('saved')}
          className={`tb ${activeTab === 'saved' ? 'on bg-butter' : 'bg-card'}`}
        >
          Planned ({plannedProjects.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('completed')}
          className={`tb ${activeTab === 'completed' ? 'on bg-butter' : 'bg-card'}`}
        >
          Completed ({completedProjects.length})
        </button>
      </div>

      {/* ── Content Grid ── */}
      {displayedList.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
          {displayedList.map((sp, idx) => (
            <div key={sp.userProjectId} className="flex flex-col">
              <ProjectCard
                project={sp.project}
                index={idx}
                initialIsSaved={true}
                privateThumbnailUrl={savedMakeThumbnailUrl(sp.project)}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="c bg-card p-10 sm:p-14 text-center flex flex-col items-center gap-3">
          <span className="tag bg-lilac text-xs">Nothing here yet</span>
          <h3 className="font-display font-bold text-2xl text-ink">
            {activeTab === 'in_progress'
              ? 'No projects currently in progress'
              : activeTab === 'saved'
              ? 'No planned projects saved'
              : 'No projects completed yet'}
          </h3>
          <p className="text-base text-ink/75 max-w-md">
            Explore our crochet pattern collection and save your favorites to follow step-by-step.
          </p>
          <div className="pt-2">
            <Link href="/explore" className="bt bg-sage text-sm inline-flex">
              Explore patterns →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
