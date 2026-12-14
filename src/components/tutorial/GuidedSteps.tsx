'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { MaterialItem, PatternStep } from '@/lib/tutorials/types';
import { saveTutorialPlace } from '@/app/projects/tutorial-place-actions';

export interface GuidedStepsProps {
  steps: PatternStep[];
  terminology: string;
  abbreviations?: Record<string, string>;
  materialsDetails?: MaterialItem[];
  saveContext?: { slug: string; tutorialKey: string };
  className?: string;
}

export default function GuidedSteps({
  steps,
  terminology,
  abbreviations = {},
  materialsDetails = [],
  saveContext,
  className = '',
}: GuidedStepsProps) {
  const searchParams = useSearchParams();

  const sortedSteps = [...steps].sort((a, b) => a.stepNumber - b.stepNumber);
  const totalSteps = sortedSteps.length;

  const getInitialIndex = () => {
    const stepParam = searchParams?.get('step');
    if (stepParam) {
      const parsed = Number(stepParam);
      if (Number.isInteger(parsed) && parsed >= 1 && parsed <= sortedSteps.length) {
        return parsed - 1;
      }
    }
    return 0;
  };

  const [activeIndex, setActiveIndex] = useState(getInitialIndex);

  const [materialsOpen, setMaterialsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [finished, setFinished] = useState(false);

  if (totalSteps === 0) {
    return (
      <section
        className={`c bg-lilac p-6 sm:p-8 text-ink ${className}`}
        aria-label="Guided steps status"
      >
        <span className="tag bg-card text-xs mb-3">Coming soon</span>
        <h2 className="font-display text-2xl font-bold text-ink mb-1">
          Guided steps coming soon
        </h2>
        <p className="font-body text-base text-ink/80">
          Step-by-step guided instructions for this lesson are currently in preparation.
        </p>
      </section>
    );
  }

  const safeIndex = Math.min(Math.max(activeIndex, 0), totalSteps - 1);
  const currentStep = sortedSteps[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === totalSteps - 1;
  const progressPercent = Math.round(((safeIndex + 1) / totalSteps) * 100);

  const updateStepIndex = (newIndex: number) => {
    setSaveMessage('');
    setFinished(false);
    setActiveIndex(newIndex);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('step', String(newIndex + 1));
      window.history.replaceState(null, '', url.toString());
    }
  };

  async function remember(index: number, complete: boolean) {
    if (!saveContext || saving) return;
    setSaving(true);
    setSaveMessage('');
    try {
      const result = await saveTutorialPlace({ ...saveContext, stepId: sortedSteps[index].id, finished: complete });
      setSaveMessage(result.message);
      if (result.ok && complete) setFinished(true);
    } catch {
      setSaveMessage('Could not save your place. Try again in a moment.');
    } finally {
      setSaving(false);
    }
  }

  function nextOrFinish() {
    if (isLast) {
      void remember(safeIndex, true);
      return;
    }
    updateStepIndex(safeIndex + 1);
    void remember(safeIndex + 1, false);
  }

  const hasMaterials = materialsDetails.length > 0;
  const hasAbbreviations = Object.keys(abbreviations).length > 0;

  return (
    <div className={`flex flex-col gap-5 ${className}`}>
      {/* ── Progress Header ── */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="tag bg-butter text-xs">
            Step {safeIndex + 1} of {totalSteps}
          </span>
          <span className="font-display font-bold text-xs text-ink/75">
            {finished ? 'Tutorial finished' : 'Guided tutorial'}
          </span>
        </div>
        <div className="pl w-full">
          <b style={{ width: `${progressPercent}%` }} />
        </div>
      </div>

      {/* ── Main Step Card ── */}
      <div className="c bg-card p-6 sm:p-8 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="tag bg-lilac text-xs">
            {currentStep.stepIdentifier || `Step ${currentStep.stepNumber}`}
          </span>
          {currentStep.stitchCount && (
            <span className="tag bg-butter text-xs">
              {currentStep.stitchCount}
            </span>
          )}
        </div>

        {currentStep.title && (
          <h3 className="font-display font-bold text-2xl text-ink">
            {currentStep.title}
          </h3>
        )}

        <p className="text-xl font-medium text-ink leading-relaxed">
          {currentStep.instruction}
        </p>

        {currentStep.notes && (
          <div className="c bg-butter shadow-[4px_4px_0_#2A2528] p-4 flex flex-col gap-1 mt-1">
            <span className="font-display font-bold text-xs uppercase text-ink/75">
              Maker tip
            </span>
            <p className="text-sm font-medium text-ink">{currentStep.notes}</p>
          </div>
        )}
      </div>

      {/* ── Navigation Buttons ── */}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => updateStepIndex(safeIndex - 1)}
          disabled={isFirst || saving}
          className="bt bg-card px-5 py-2.5 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          ← Previous
        </button>

        <button
          type="button"
          onClick={nextOrFinish}
          disabled={saving || finished || (isLast && !saveContext)}
          className="bt bg-sage flex-1 py-2.5 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isLast ? (finished ? 'Tutorial finished ✓' : saveContext ? 'Finish tutorial' : 'Final step reached ✓') : 'Done, next step →'}
        </button>
      </div>

      {saveContext && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="tb bg-card text-xs" disabled={saving || finished}
            onClick={() => void remember(safeIndex, false)}>Save my place</button>
          <span className="text-sm text-ink/80" role="status">{saving ? 'Saving…' : saveMessage}</span>
        </div>
      )}

      {/* ── Collapsible Materials & Abbreviations Drawer ── */}
      {(hasMaterials || hasAbbreviations) && (
        <div className="c bg-lilac p-4 sm:p-5">
          <button
            type="button"
            onClick={() => setMaterialsOpen(!materialsOpen)}
            aria-expanded={materialsOpen}
            className="w-full flex items-center justify-between font-display font-bold text-base text-ink cursor-pointer"
          >
            <span>Materials, Tools &amp; Abbreviations ({terminology} terms)</span>
            <span className="tag bg-card text-xs px-2.5 py-0.5">
              {materialsOpen ? 'Hide' : 'Show'}
            </span>
          </button>

          {materialsOpen && (
            <div className="mt-4 pt-4 border-t-3 border-dashed border-ink flex flex-col gap-4">
              {hasMaterials && (
                <div>
                  <h4 className="font-display font-bold text-sm mb-2">Materials</h4>
                  <ul className="flex flex-col gap-1.5 text-sm">
                    {materialsDetails.map((mat, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="font-bold">•</span>
                        <span>
                          <strong>{mat.item}</strong>
                          {mat.quantity ? ` (${mat.quantity})` : ''}
                          {mat.notes ? ` — ${mat.notes}` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {hasAbbreviations && (
                <div>
                  <h4 className="font-display font-bold text-sm mb-2">
                    Abbreviations ({terminology})
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(abbreviations).map(([abbr, meaning]) => (
                      <span key={abbr} className="tag bg-card text-xs">
                        <strong>{abbr}</strong>: {meaning}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
