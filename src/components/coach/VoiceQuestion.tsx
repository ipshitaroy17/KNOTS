'use client';

import { useEffect, useRef, useState } from 'react';
import { encodeCoachWav, VOICE_SAMPLE_RATE, VOICE_SECONDS } from '@/lib/coach/voice';

async function renderWav(recording: Blob) {
  const decoder = new AudioContext();
  try {
    const audio = await decoder.decodeAudioData(await recording.arrayBuffer());
    const frames = Math.min(VOICE_SECONDS * VOICE_SAMPLE_RATE, Math.floor(audio.duration * VOICE_SAMPLE_RATE));
    if (frames < VOICE_SAMPLE_RATE / 4) throw new Error('Please record a longer question.');
    const offline = new OfflineAudioContext(1, frames, VOICE_SAMPLE_RATE);
    const source = offline.createBufferSource();
    source.buffer = audio;
    source.connect(offline.destination);
    source.start();
    const mono = await offline.startRendering();
    return encodeCoachWav(mono.getChannelData(0));
  } finally {
    await decoder.close();
  }
}

export default function VoiceQuestion({ disabled, onTranscript }: { disabled: boolean; onTranscript: (text: string) => void }) {
  const recorder = useRef<MediaRecorder | null>(null);
  const tracks = useRef<MediaStream | null>(null);
  const timeout = useRef<number | undefined>(undefined);
  const request = useRef<AbortController | null>(null);
  const alive = useRef(true);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [clip, setClip] = useState<{ blob: Blob; url: string } | null>(null);
  const [status, setStatus] = useState('');

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (recorder.current) recorder.current.onstop = null;
      tracks.current?.getTracks().forEach(track => track.stop());
      window.clearTimeout(timeout.current);
      request.current?.abort();
    };
  }, []);
  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip.url); }, [clip]);

  function stop() {
    if (recorder.current?.state === 'recording') recorder.current.stop();
    window.clearTimeout(timeout.current);
  }

  async function start() {
    if (disabled || busy || recording) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder || !window.AudioContext || !window.OfflineAudioContext) {
      setStatus('Voice recording isn’t available here. You can still type your question.');
      return;
    }
    setBusy(true);
    setStatus('');
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) { media.getTracks().forEach(track => track.stop()); return; }
      tracks.current = media;
      const recorderInstance = new MediaRecorder(media);
      recorder.current = recorderInstance;
      const parts: Blob[] = [];
      recorderInstance.ondataavailable = event => { if (event.data.size) parts.push(event.data); };
      recorderInstance.onerror = () => {
        stop();
        tracks.current?.getTracks().forEach(track => track.stop());
        setRecording(false);
        setStatus('Recording stopped unexpectedly. Please try again.');
      };
      recorderInstance.onstop = () => {
        media.getTracks().forEach(track => track.stop());
        if (!alive.current) return;
        setRecording(false);
        const blob = new Blob(parts, { type: recorderInstance.mimeType });
        if (blob.size) {
          setClip({ blob, url: URL.createObjectURL(blob) });
          setStatus('Review your clip or transcribe it. Nothing has been sent.');
        } else {
          setStatus('No audio was recorded. Try again.');
        }
      };
      recorderInstance.start();
      timeout.current = window.setTimeout(stop, VOICE_SECONDS * 1000);
      setRecording(true);
      setStatus('Recording…');
    } catch {
      tracks.current?.getTracks().forEach(track => track.stop());
      if (alive.current) setStatus('Couldn’t access the microphone. Allow it in your browser or type your question.');
    } finally {
      if (alive.current) setBusy(false);
    }
  }

  async function transcribe() {
    if (!clip || busy || disabled) return;
    setBusy(true);
    setStatus('Transcribing…');
    const controller = new AbortController();
    request.current = controller;
    try {
      const wav = await renderWav(clip.blob);
      const response = await fetch('/api/coach/transcribe', {
        method: 'POST', headers: { 'Content-Type': 'audio/wav' }, body: wav, signal: controller.signal,
      });
      const data = await response.json() as { transcript?: string; error?: string };
      if (!alive.current) return;
      if (!response.ok || !data.transcript) throw new Error(data.error ?? 'Couldn’t transcribe your recording.');
      onTranscript(data.transcript);
      setClip(null);
      setStatus('Transcribed. Check the text, then press Send.');
    } catch (error) {
      if (alive.current) setStatus(error instanceof Error ? error.message : 'Couldn’t transcribe your recording.');
    } finally {
      request.current = null;
      if (alive.current) setBusy(false);
    }
  }

  return <div className="space-y-1">
    {recording
      ? <button className="tb bg-pink text-xs" type="button" onClick={stop}>Stop recording</button>
      : !clip && <button className="tb bg-card text-xs" type="button" disabled={busy || disabled} onClick={() => void start()}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="inline mr-1 h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="9" y="3" width="6" height="12" rx="3" /><path d="M6 10v2a6 6 0 0012 0v-2M12 18v3m-3 0h6" />
          </svg>
          Record voice question
        </button>}
    {clip && <div className="flex flex-wrap items-center gap-2">
      <audio className="w-full" src={clip.url} controls preload="metadata" aria-label="Preview your recording" />
      <p className="w-full text-xs text-ink/75">Audio is sent for transcription only. Your chat saves the text you choose to send, not the recording.</p>
      <button className="tb bg-sage text-xs" type="button" disabled={busy || disabled} onClick={() => void transcribe()}>Transcribe recording</button>
      <button className="tb bg-card text-xs" type="button" disabled={busy} onClick={() => { setClip(null); setStatus('Recording discarded.'); }}>Discard</button>
    </div>}
    {status && <p role="status" className="text-xs text-ink/75">{status}</p>}
  </div>;
}
