'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import RememberedVideo from '@/components/tutorial/RememberedVideo';
import { chapterTime, type CrochetVideo } from '@/lib/youtube/discovery';
import { askAboutVideo } from '@/lib/coach/watch-events';
import { activeSyncStep, type SyncStep, type TutorialRef, type VideoNote } from '@/lib/workspace/video-steps';
import { updateVideoNote } from '@/app/workspace/actions';

export default function VideoWorkspace({ video, startAt, steps, tutorial, writtenSteps, noteItems }: {
  video: CrochetVideo; startAt: number; steps: SyncStep[];
  tutorial?: TutorialRef; writtenSteps: boolean; noteItems: VideoNote[];
}) {
  const [position, setPosition] = useState(startAt);
  const [seek, setSeek] = useState({ seconds: startAt, revision: 0 });
  const [notes, setNotes] = useState(noteItems);
  const [draft, setDraft] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const current = activeSyncStep(steps, position);

  function jump(seconds: number) {
    setPosition(seconds);
    setSeek(previous => ({ seconds, revision: previous.revision + 1 }));
  }
  async function editNote(id: string, note: VideoNote | null) {
    setBusy(true);
    try {
      const result = await updateVideoNote(video.id, id, note);
      setMessage(result.message);
      if (result.ok) {
        setNotes(old => (note ? [...old, note] : old.filter(item => item.id !== id)).sort((a,b) => a.seconds-b.seconds));
        if (note) setDraft('');
      }
    } catch {
      setMessage('Couldn’t save this change. Try again.');
    } finally {
      setBusy(false);
    }
  }
  function addNote(event: FormEvent) {
    event.preventDefault();
    if (!draft.trim() || busy || notes.length >= 24) return;
    const note = { id: crypto.randomUUID(), title: draft.trim(), seconds: position };
    void editNote(note.id, note);
  }

  return <div className="space-y-5 min-w-0">
    <header className="c bg-lilac p-5 sm:p-7 space-y-3">
      <span className="tag bg-card text-xs">Main workspace video</span>
      <h1 className="dsp text-2xl sm:text-4xl">{video.title}</h1>
      <p className="text-sm">Watch, follow the steps, or ask the coach without leaving Workspace.</p>
      <Link href="/explore" className="tb inline-flex bg-butter text-xs">Find a different video →</Link>
    </header>
    <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="space-y-3 min-w-0">
        <RememberedVideo video={{ ...video, chapters: [] }} canPin={false}
          tutorial={tutorial} seek={seek} position={position} onPosition={setPosition} />
      </div>
      <aside className={`c p-4 sm:p-5 space-y-4 min-w-0 text-ink ${writtenSteps ? 'bg-card' : 'bg-lilac/65'}`} aria-labelledby="workspace-steps">
        <div>
          <h2 id="workspace-steps" className="dsp text-xl">{writtenSteps ? 'Step by step' : 'Creator chapters'}</h2>
          <p className="text-xs text-ink/75">
            {writtenSteps ? 'Verified timestamps jump to the matching part of the video.'
              : steps.length ? 'These are the creator’s chapter titles, not a written pattern. Ask the coach if you’re stuck.'
                : 'This video has no published chapters or linked written steps. Add your own timestamp notes below.'}
          </p>
        </div>
        {steps.length > 0 && <ol className="space-y-3 max-h-[620px] overflow-y-auto pr-1">
          {steps.map(step => <li key={step.id} aria-current={current?.id === step.id ? 'step' : undefined}
            className={`c p-3 space-y-2 ${current?.id === step.id ? 'bg-sage' : 'bg-card'}`}>
            <p className="font-bold">{step.title}</p>
            {step.instruction && <p className="text-sm whitespace-pre-wrap">{step.instruction}</p>}
            {step.stitchCount && <p className="text-xs font-bold">{step.stitchCount}</p>}
            <div className="flex flex-wrap gap-2">
              {step.seconds !== null && <button className="tb bg-butter text-xs" type="button" onClick={() => jump(step.seconds!)}>
                Jump to {chapterTime(step.seconds)}
              </button>}
              <button className="tb bg-pink text-xs" type="button" onClick={() => {
                const seconds = step.seconds ?? position;
                askAboutVideo({ videoId: video.id, title: video.title, seconds, tutorial },
                  `Can you help me with “${step.title}”${step.seconds === null && step.instruction ? `? The written step says: ${step.instruction.slice(0, 650)}` : '?'}`);
              }}>Explain this part</button>
            </div>
          </li>)}
        </ol>}
        <section className="space-y-2 border-t-2 border-dashed border-ink/30 pt-3" aria-label="My timestamp notes">
          <h3 className="font-bold">My timestamp notes</h3>
          <form onSubmit={addNote} className="flex flex-wrap items-center gap-2">
            <input className="in w-full" aria-label="Timestamp note" placeholder="What should I remember here?"
              maxLength={160} value={draft} onChange={e => setDraft(e.target.value)} />
            <button className="tb bg-butter text-xs" disabled={busy || !draft.trim() || notes.length >= 24}>
              Save note at {chapterTime(position)}
            </button>
          </form>
          <p className="text-xs text-ink/75" role="status">{message}</p>
          {notes.length > 0 && <ul className="space-y-2">
            {notes.map(note => <li key={note.id} className="flex flex-wrap items-center gap-2 text-sm">
              <button className="tb bg-card text-xs" type="button" onClick={() => jump(note.seconds)}>{chapterTime(note.seconds)}</button>
              <span className="min-w-0 break-words">{note.title}</span>
              <button className="underline text-xs" type="button" disabled={busy}
                onClick={() => void editNote(note.id, null)} aria-label={`Delete note: ${note.title}`}>Remove</button>
            </li>)}
          </ul>}
        </section>
      </aside>
    </div>
  </div>;
}
