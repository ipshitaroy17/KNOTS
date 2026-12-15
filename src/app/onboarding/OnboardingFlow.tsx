'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  ONBOARDING_QUESTIONS,
  TOTAL_QUESTIONS,
} from '@/lib/onboarding/questions';
import type {
  OnboardingAnswers,
  OnboardingPreferences,
  QuestionDefinition,
  SingleAnswer,
  MultipleAnswer,
} from '@/lib/onboarding/types';
import {
  saveOnboardingStepAction,
  completeOnboardingAction,
} from './actions';
import Logo from '@/components/Logo';
import gsap from 'gsap';

interface OnboardingFlowProps {
  initialPreferences: OnboardingPreferences | null;
  isEditMode: boolean;
  userDisplayName?: string | null;
}

const PASTEL_COLORS = ['bg-pink', 'bg-butter', 'bg-lilac', 'bg-sage'];

export default function OnboardingFlow({
  initialPreferences,
  isEditMode,
  userDisplayName,
}: OnboardingFlowProps) {
  const startingStep = !isEditMode && initialPreferences?.current_step
    ? Math.max(1, Math.min(initialPreferences.current_step, TOTAL_QUESTIONS))
    : 1;

  const [currentStep, setCurrentStep] = useState<number>(startingStep);
  const [answers, setAnswers] = useState<OnboardingAnswers>(
    initialPreferences?.answers || {}
  );

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCompletedScreen, setIsCompletedScreen] = useState(false);

  const questionContainerRef = useRef<HTMLDivElement>(null);
  const completionCardRef = useRef<HTMLDivElement>(null);

  const currentQuestion: QuestionDefinition = ONBOARDING_QUESTIONS[currentStep - 1];
  const currentSavedAnswer = answers[currentQuestion?.id];

  const getSelectedSingle = (): string => {
    if (!currentSavedAnswer || 'skipped' in currentSavedAnswer) return '';
    return (currentSavedAnswer as SingleAnswer).value || '';
  };

  const getSelectedMultiple = (): string[] => {
    if (!currentSavedAnswer || 'skipped' in currentSavedAnswer) return [];
    return (currentSavedAnswer as MultipleAnswer).values || [];
  };

  const handleSingleSelect = (optionId: string, optionLabel: string) => {
    setErrorMessage(null);
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: { value: optionId, label: optionLabel },
    }));
  };

  const handleMultipleToggle = (optionId: string, optionLabel: string) => {
    setErrorMessage(null);
    setAnswers((prev) => {
      const saved = prev[currentQuestion.id];
      const existing = saved && !('skipped' in saved) && 'values' in saved ? saved.values : [];
      const existingLabels = saved && !('skipped' in saved) && 'labels' in saved ? saved.labels : [];

      let nextValues: string[];
      let nextLabels: string[];

      if (existing.includes(optionId)) {
        nextValues = existing.filter((id) => id !== optionId);
        nextLabels = existingLabels.filter((lbl) => lbl !== optionLabel);
      } else {
        nextValues = [...existing, optionId];
        nextLabels = [...existingLabels, optionLabel];
      }

      if (nextValues.length === 0) {
        const copy = { ...prev };
        delete copy[currentQuestion.id];
        return copy;
      }

      return {
        ...prev,
        [currentQuestion.id]: { values: nextValues, labels: nextLabels },
      };
    });
  };

  // GSAP animation on step change
  useEffect(() => {
    if (questionContainerRef.current) {
      if (typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        gsap.fromTo(
          questionContainerRef.current,
          { x: 30, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.4, ease: 'back.out(1.5)' }
        );
      }
    }
  }, [currentStep]);

  // GSAP Confetti on completion screen
  useEffect(() => {
    if (isCompletedScreen && completionCardRef.current) {
      if (typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        gsap.from(completionCardRef.current, {
          scale: 0.8,
          rotate: -4,
          opacity: 0,
          duration: 0.7,
          ease: 'elastic.out(1, 0.55)',
        });

        // Spawn confetti dots
        for (let i = 0; i < 24; i++) {
          const dot = document.createElement('i');
          dot.className = 'fixed w-3.5 h-3.5 border-3 border-ink rounded-full pointer-events-none z-50';
          dot.style.left = '50%';
          dot.style.top = '45%';
          dot.style.backgroundColor = ['#F7C4D0', '#FBE9A0', '#D9CCF2', '#BDDBB6'][i % 4];
          document.body.appendChild(dot);

          gsap.to(dot, {
            x: gsap.utils.random(-320, 320),
            y: gsap.utils.random(-220, 260),
            rotation: gsap.utils.random(-360, 360),
            opacity: 0,
            duration: gsap.utils.random(1.2, 2.0),
            ease: 'power3.out',
            onComplete: () => dot.remove(),
          });
        }
      }
    }
  }, [isCompletedScreen]);

  const hasSelectedAnswer = Boolean(
    currentSavedAnswer &&
      !('skipped' in currentSavedAnswer) &&
      (('value' in currentSavedAnswer && currentSavedAnswer.value) ||
        ('values' in currentSavedAnswer && currentSavedAnswer.values.length > 0))
  );

  const handleNext = async () => {
    if (!hasSelectedAnswer) {
      setErrorMessage('Please select an option, or click Skip.');
      return;
    }
    const rawAnswer =
      currentQuestion.type === 'single'
        ? getSelectedSingle()
        : getSelectedMultiple();
    await advanceStep(rawAnswer, false, answers);
  };

  const handleSkip = async () => {
    if (currentQuestion.required) {
      setErrorMessage('This question is required.');
      return;
    }
    const nextAnswers = { ...answers, [currentQuestion.id]: { skipped: true as const } };
    setAnswers(nextAnswers);
    await advanceStep(undefined, true, nextAnswers);
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setErrorMessage(null);
      setCurrentStep((prev) => prev - 1);
    }
  };

  const advanceStep = async (
    rawAnswer: string | string[] | undefined,
    skipped: boolean,
    latestAnswers: OnboardingAnswers
  ) => {
    setIsSaving(true);
    setErrorMessage(null);

    try {
      if (currentStep < TOTAL_QUESTIONS) {
        if (!isEditMode) {
          const result = await saveOnboardingStepAction({ step: currentStep, answer: rawAnswer, skipped });
          if (!result.success) {
            setErrorMessage(result.error || 'Couldn’t save this answer. Try again.');
            return;
          }
        }
        setCurrentStep((prev) => prev + 1);
      } else {
        const result = await completeOnboardingAction({ answers: latestAnswers });
        if (result.success) {
          setIsCompletedScreen(true);
        } else {
          setErrorMessage(result.error || 'Failed to save onboarding responses.');
        }
      }
    } catch {
      setErrorMessage('Network error while saving. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const selectedAnswerSummaries: string[] = [];
  Object.values(answers).forEach((ans) => {
    if ('label' in ans && ans.label) selectedAnswerSummaries.push(ans.label);
    if ('labels' in ans && ans.labels) selectedAnswerSummaries.push(...ans.labels);
  });

  // ── Completion Celebration Screen ──
  if (isCompletedScreen) {
    return (
      <div className="min-h-screen py-12 px-4 flex flex-col items-center justify-center">
        <div
          ref={completionCardRef}
          className="c bg-lilac max-w-[700px] w-full p-8 sm:p-12 text-center flex flex-col items-center gap-5 shadow-[9px_9px_0_#2A2528]"
        >
          <span className="tag bg-butter text-xs">All set!</span>
          <h1 className="dsp text-4xl sm:text-6xl text-ink leading-tight">
            {isEditMode ? 'Your preferences are saved.' : 'Your workspace is ready.'}
          </h1>
          <p className="text-base sm:text-lg text-ink/80 max-w-lg">
            {isEditMode
              ? 'Your recommendations will use your updated learning preferences.'
              : `Welcome to Knots${userDisplayName ? `, ${userDisplayName}` : ''}! We’ve tuned your personalized workspace to your craft preferences:`}
          </p>

          <div className="flex gap-2.5 flex-wrap justify-center py-2 max-w-xl">
            {selectedAnswerSummaries.length > 0 ? (
              selectedAnswerSummaries.map((summary, idx) => (
                <span
                  key={idx}
                  className={`tag text-xs ${PASTEL_COLORS[idx % PASTEL_COLORS.length]}`}
                >
                  {summary}
                </span>
              ))
            ) : (
              <span className="tag bg-card text-xs">Ready for all crochet projects</span>
            )}
          </div>

          <div className="pt-4">
            <Link
              href={isEditMode ? '/settings' : '/dashboard'}
              className="bt bg-sage text-lg px-8 py-3.5 inline-flex items-center gap-2"
            >
              {isEditMode ? 'Back to Settings →' : 'Go to my dashboard →'}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const progressPercent = Math.round(((currentStep - 1) / TOTAL_QUESTIONS) * 100);

  return (
    <div className="min-h-screen py-10 px-4 flex flex-col items-center">
      <div className="w-full max-w-[720px] flex flex-col gap-6">
        {/* Header Logo */}
        <div className="flex justify-center mb-1">
          <Link href="/" aria-label="loop Home">
            <Logo size="md" />
          </Link>
        </div>

        {/* Progress & Navigation Bar */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleBack}
            disabled={currentStep === 1 || isSaving}
            className="tb text-xs disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Back
          </button>

          <div className="pl flex-1">
            <b style={{ width: `${Math.max(8, progressPercent)}%` }} />
          </div>

          <button
            type="button"
            onClick={handleSkip}
            disabled={isSaving || currentQuestion.required}
            className="tb text-xs disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Skip
          </button>
        </div>

        {/* Question Area */}
        <div ref={questionContainerRef} className="flex flex-col gap-4 mt-2">
          <div className="flex items-center justify-between gap-3">
            <span className="tag bg-butter text-xs">
              {currentQuestion.type === 'multiple'
                ? 'Pick as many as you like'
                : 'Pick one'}
            </span>
            <span className="text-xs font-bold font-display text-ink/70">
              Question {currentStep} of {TOTAL_QUESTIONS}
            </span>
          </div>

          <h1 className="font-display font-bold text-3xl sm:text-5xl text-ink leading-tight">
            {currentQuestion.prompt}
          </h1>

          {errorMessage && (
            <div className="tag bg-pink text-xs self-start" role="alert">
              {errorMessage}
            </div>
          )}

          {/* Option Tiles */}
          <div className="flex flex-col gap-3.5 mt-2">
            {currentQuestion.options.map((option, idx) => {
              const bgCol = PASTEL_COLORS[idx % PASTEL_COLORS.length];
              const isSelected =
                currentQuestion.type === 'single'
                  ? getSelectedSingle() === option.id
                  : getSelectedMultiple().includes(option.id);

              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() =>
                    currentQuestion.type === 'single'
                      ? handleSingleSelect(option.id, option.label)
                      : handleMultipleToggle(option.id, option.label)
                  }
                  className={`opt ${bgCol} ${isSelected ? 'on' : ''}`}
                >
                  <span className="text-left font-display text-lg sm:text-xl font-bold text-ink">
                    {option.label}
                  </span>
                  <span className="ck" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          {/* Action Row */}
          <div className="flex justify-end pt-4">
            <button
              type="button"
              onClick={handleNext}
              disabled={isSaving}
              className="bt bg-sage text-lg px-8 py-3 self-end cursor-pointer disabled:opacity-60"
            >
              {isSaving
                ? 'Saving...'
                : currentStep === TOTAL_QUESTIONS
                ? 'Finish'
                : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
