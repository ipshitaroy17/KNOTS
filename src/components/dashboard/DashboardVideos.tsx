'use client';

import Link from 'next/link';
import { useState } from 'react';
import VideoDiscovery from '@/components/tutorial/VideoDiscovery';
import type { VideoTopic } from '@/lib/youtube/recommendations';

export default function DashboardVideos({ topics, personalised }: { topics: VideoTopic[]; personalised: boolean }) {
  const [selected, setSelected] = useState('');
  const topic = topics.find((item) => item.query === selected) ?? topics[0];
  if (!topic) return null;

  return (
    <section className="c bg-card p-4 sm:p-6 space-y-4" aria-labelledby="dashboard-videos-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="tag bg-lilac text-xs">{personalised ? 'Picked for you' : 'Starter picks'}</span>
          <h2 id="dashboard-videos-title" className="dsp mt-2 text-2xl sm:text-3xl text-ink">
            {personalised ? 'Videos for you' : 'Crochet videos to get started'}
          </h2>
        </div>
        <Link href="/onboarding?edit=true" className="tb bg-card text-xs">Edit preferences</Link>
      </div>

      {topics.length > 1 && (
        <div role="group" aria-label="Recommended topics" className="flex flex-wrap gap-2">
          {topics.map((item) => (
            <button key={item.query} type="button" aria-pressed={topic.query === item.query}
              className={`tb text-xs ${topic.query === item.query ? 'bg-pink' : 'bg-card'}`}
              onClick={() => setSelected(item.query)}>
              {item.label}
            </button>
          ))}
        </div>
      )}

      <VideoDiscovery key={topic.query} query={topic.query} recommendation={{ title: topic.label, reason: topic.reason, limit: 3 }} />
      <Link href={`/explore?${new URLSearchParams({ q: topic.query })}#crochet-videos`} className="tb bg-butter text-xs">
        Find more in Discover <span aria-hidden="true">→</span>
      </Link>
    </section>
  );
}
