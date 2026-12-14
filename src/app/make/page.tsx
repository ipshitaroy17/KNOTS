'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import YarnMascot from '@/components/coach/YarnMascot';
import type {
  MakeProposalRecord,
  StashComparisonResult,
} from '@/lib/make/types';

const STYLE_OPTIONS = [
  'Closest match',
  'Easier version',
  'Small toy',
  'Granny square',
] as const;

const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp';
const ALLOWED_TYPES = new Set(IMAGE_ACCEPT.split(','));
const MAX_BYTES = 5 * 1024 * 1024;

export default function MakeThisPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const captureInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const activeStreamRef = useRef<MediaStream | null>(null);
  const cameraRequestRef = useRef(0);
  const [cameraState, setCameraState] = useState<'closed' | 'opening' | 'preview' | 'capturing'>('closed');
  const [cameraReady, setCameraReady] = useState(false);
  const [selectedOption, setSelectedOption] = useState<string>(STYLE_OPTIONS[0]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [details, setDetails] = useState('');

  const [status, setStatus] = useState<'idle' | 'analyzing' | 'done'>('idle');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [proposal, setProposal] = useState<MakeProposalRecord | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Interactive adjustment controls
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const [colorInput, setColorInput] = useState('');
  const [sizePickerOpen, setSizePickerOpen] = useState(false);
  const [stashComparison, setStashComparison] =
    useState<StashComparisonResult | null>(null);

  useEffect(() => () => {
    cameraRequestRef.current += 1;
    activeStreamRef.current?.getTracks().forEach(track => track.stop());
    activeStreamRef.current = null;
  }, []);
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const closeCamera = () => {
    cameraRequestRef.current += 1;
    activeStreamRef.current?.getTracks().forEach(track => track.stop());
    activeStreamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraReady(false);
    setCameraState('closed');
  };

  const acceptFile = (file: File | undefined) => {
    if (!file) return false;
    if (!ALLOWED_TYPES.has(file.type)) {
      setErrorMsg('Please choose a JPEG, PNG, or WebP image. Documents aren’t supported.');
      return false;
    }
    if (file.size <= 0 || file.size > MAX_BYTES) {
      setErrorMsg('Image must be 5 MB or smaller.');
      return false;
    }
    closeCamera();
    setErrorMsg(null);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    return true;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const image = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    acceptFile(image);
  };

  const openCamera = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      captureInputRef.current?.click();
      return;
    }
    const request = ++cameraRequestRef.current;
    setCameraState('opening');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' } },
      });
      if (request !== cameraRequestRef.current || !videoRef.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      activeStreamRef.current = stream;
      videoRef.current.srcObject = stream;
      setCameraState('preview');
    } catch {
      if (request !== cameraRequestRef.current) return;
      closeCamera();
      setErrorMsg('Couldn’t open your camera. Check camera permissions or choose Gallery or Files instead.');
    }
  };

  const takePhoto = () => {
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight || cameraState !== 'preview') return;
    const request = cameraRequestRef.current;
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setErrorMsg('Couldn’t capture a photo. Try Gallery or Files instead.');
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    setCameraState('capturing');
    canvas.toBlob((blob) => {
      if (request !== cameraRequestRef.current) return;
      if (!blob) {
        setCameraState('preview');
        setErrorMsg('Couldn’t capture a photo. Please try again.');
        return;
      }
      if (!acceptFile(new File([blob], 'camera-photo.jpg', { type: 'image/jpeg' }))) setCameraState('preview');
    }, 'image/jpeg', 0.85);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (status !== 'analyzing') acceptFile(e.dataTransfer.files?.[0]);
  };

  const handleRemoveImage = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setErrorMsg(null);
  };

  const handleGenerate = async () => {
    if (!selectedFile) {
      setErrorMsg('Choose or drop an inspiration image first!');
      return;
    }
    setErrorMsg(null);
    setActionNotice(null);
    setStashComparison(null);
    setStatus('analyzing');

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('option', selectedOption);
      formData.append('details', details);

      const res = await fetch('/api/make/generate', {
        method: 'POST',
        body: formData,
      });

      const data = (await res.json().catch(() => ({}))) as {
        proposal?: MakeProposalRecord;
        error?: string;
      };

      if (!res.ok || !data.proposal) {
        setStatus(proposal ? 'done' : 'idle');
        setErrorMsg(data.error || `Failed to analyse image (HTTP ${res.status}).`);
        return;
      }

      setProposal(data.proposal);
      setStatus('done');
    } catch {
      setStatus(proposal ? 'done' : 'idle');
      setErrorMsg('Network error sending image for analysis. Please try again.');
    }
  };

  const handleAdjust = async (
    action: 'regenerate' | 'easier' | 'colors' | 'size',
    value?: string
  ) => {
    if (!proposal || busyAction) return;
    setBusyAction(action);
    setErrorMsg(null);
    setActionNotice(null);

    try {
      const res = await fetch('/api/make/adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proposalId: proposal.id,
          action,
          value,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        proposal?: MakeProposalRecord;
        error?: string;
      };
      if (!res.ok || !data.proposal) {
        setErrorMsg(data.error || 'Could not update pattern.');
        return;
      }
      setProposal(data.proposal);
      setStashComparison(null);
      setColorPickerOpen(false);
      setSizePickerOpen(false);
      setActionNotice(
        action === 'easier'
          ? 'Simplified pattern for beginners!'
          : action === 'colors'
          ? 'Updated project colours!'
          : action === 'size'
          ? `Adjusted project size (${value})!`
          : 'Generated a fresh pattern variation!'
      );
    } catch {
      setErrorMsg('Network error updating pattern.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUseMyStash = async () => {
    if (!proposal || busyAction) return;
    setBusyAction('stash');
    setErrorMsg(null);
    try {
      const res = await fetch('/api/make/stash-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proposalId: proposal.id }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        comparison?: StashComparisonResult;
        error?: string;
      };
      if (!res.ok || !data.comparison) {
        setErrorMsg(data.error || 'Could not check your stash.');
        return;
      }
      setStashComparison(data.comparison);
    } catch {
      setErrorMsg('Network error checking stash.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveToProjects = async () => {
    if (!proposal || busyAction) return;
    setBusyAction('save');
    setErrorMsg(null);
    try {
      const res = await fetch('/api/make/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proposalId: proposal.id }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        slug?: string;
        error?: string;
      };
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Could not save to My Projects.');
        return;
      }
      setProposal((prev) =>
        prev ? { ...prev, saved_to_library: true, status: 'saved' } : prev
      );
      setActionNotice('Saved to My Projects!');
    } catch {
      setErrorMsg('Network error saving project.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="w-full flex flex-col gap-6 pb-12">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="tag bg-butter text-xs">AI Pattern Builder</span>
          <span className="tag bg-pink text-xs">JPEG · PNG · WebP (max 5 MB)</span>
        </div>
        <h1 className="dsp text-3xl sm:text-5xl text-ink leading-tight">
          I want to make this
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Left: Upload & Options */}
        <div className="flex flex-col gap-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`c min-h-[220px] flex flex-col items-center justify-center gap-3 text-center p-6 transition-colors ${isDragging ? 'bg-butter' : 'bg-pink'}`}
          >
            <input ref={galleryInputRef} type="file" accept="image/*" onChange={handleFileChange} hidden />
            <input ref={fileInputRef} type="file" accept={IMAGE_ACCEPT} onChange={handleFileChange} hidden />
            <input ref={captureInputRef} type="file" accept="image/*" capture="environment" onChange={handleFileChange} hidden />

            <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Choose a photo source">
              <button type="button" className="tb bg-sage text-xs" disabled={cameraState !== 'closed' || status === 'analyzing'} onClick={() => void openCamera()}>
                Camera
              </button>
              <button type="button" className="tb bg-card text-xs" disabled={status === 'analyzing'} onClick={() => { closeCamera(); galleryInputRef.current?.click(); }}>
                Gallery
              </button>
              <button type="button" className="tb bg-card text-xs" disabled={status === 'analyzing'} onClick={() => { closeCamera(); fileInputRef.current?.click(); }}>
                Files
              </button>
            </div>

            <div hidden={cameraState === 'closed'} className="w-full">
              <video ref={videoRef} autoPlay playsInline muted onCanPlay={() => setCameraReady(true)}
                aria-label="Camera preview" className="mx-auto max-h-[300px] max-w-full rounded-[12px] bg-ink" />
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <button type="button" className="tb bg-sage text-xs" disabled={cameraState !== 'preview' || !cameraReady} onClick={takePhoto}>
                  {cameraState === 'capturing' ? 'Capturing…' : 'Take photo'}
                </button>
                <button type="button" className="tb bg-card text-xs" onClick={closeCamera}>Cancel camera</button>
              </div>
              {cameraState === 'opening' && <p role="status" className="mt-2 text-xs text-ink/75">Opening camera…</p>}
            </div>

            {cameraState === 'closed' && (previewUrl ? (
              <>
                <span className="max-w-full break-all font-display font-bold text-ink">{selectedFile?.name}</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previewUrl} alt="Preview of your uploaded inspiration photo"
                  className="max-w-full max-h-[200px] border-3 border-ink rounded-[12px]" />
              </>
            ) : (
              <span className="text-xs text-ink/75">Or drag and drop a photo of something you want to crochet.</span>
            ))}
          </div>

          {previewUrl && cameraState === 'closed' && (
            <div className="flex gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleRemoveImage}
                className="tb text-xs px-3 py-1 min-h-[34px] bg-pink"
              >
                Remove photo
              </button>
            </div>
          )}

          <div className="flex gap-2 flex-wrap">
            {STYLE_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setSelectedOption(opt)}
                className={`tb text-xs px-3.5 py-1.5 min-h-[38px] ${
                  selectedOption === opt ? 'on bg-butter' : 'bg-card'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={details}
            maxLength={400}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Optional: describe size, colours, or yarn you want"
            aria-label="Extra details"
            className="in"
          />

          {errorMsg && (
            <div className="c bg-pink p-3 text-xs font-medium text-ink" role="alert">
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            disabled={status === 'analyzing' || cameraState !== 'closed' || Boolean(busyAction)}
            onClick={() => void handleGenerate()}
            className="bt bg-sage text-lg disabled:opacity-60"
          >
            {status === 'analyzing' ? 'Analysing image...' : 'Generate my pattern'}
          </button>
        </div>

        {/* Right: Result Area */}
        <div className="flex flex-col gap-4">
          {status === 'idle' && (
            <div className="c bg-card p-6 flex flex-col gap-2">
              <h2 className="font-display font-bold text-xl text-ink">
                Your crochet project appears here
              </h2>
              <p className="text-sm sm:text-base text-ink/80">
                Upload any inspiration photo. Knots&apos;s AI analyses visible stitches, shape, and colours, states what is estimated vs. unknown, and writes a practical crochet pattern.
              </p>
            </div>
          )}

          {(status === 'analyzing' || busyAction === 'regenerate' || busyAction === 'easier' || busyAction === 'colors' || busyAction === 'size') && (
            <div className="c bg-card p-6 flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <YarnMascot expression="thinking" size={48} />
                <div>
                  <h2 className="font-display font-bold text-xl text-ink">
                    {status === 'analyzing'
                      ? 'Analysing shape, stitches & colours...'
                      : 'Updating your crochet pattern...'}
                  </h2>
                  <p className="text-xs text-ink/70">
                    Gemini Vision is inspecting your inspiration photo.
                  </p>
                </div>
              </div>
              <div className="pl w-full">
                <b style={{ width: '78%' }} />
              </div>
            </div>
          )}

          {status === 'done' && proposal && (
            <div className="c bg-lilac p-5 sm:p-6 flex flex-col gap-4">
              {actionNotice && (
                <span className="tag bg-sage text-xs self-start">{actionNotice}</span>
              )}

              {/* Unsuitable Image State */}
              {!proposal.analysis.suitableForCrochet || !proposal.project ? (
                <div className="c bg-card p-5 flex flex-col gap-2">
                  <span className="tag bg-pink text-xs self-start">
                    Not suitable for crochet recreation
                  </span>
                  <h2 className="font-display font-bold text-xl">
                    {proposal.analysis.objectIdentified}
                  </h2>
                  <p className="text-sm text-ink/85">
                    {proposal.analysis.unsuitableReason ||
                      'We could not identify a clear crochet or textile structure in this image. Try a clearer photo of the item you want to make.'}
                  </p>
                </div>
              ) : (
                <>
                  {/* Overview Header */}
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="flex-1 min-w-[200px]">
                      <div className="flex gap-2 flex-wrap mb-1.5">
                        <span className="tag bg-butter text-xs capitalize">
                          {proposal.project.overview.difficulty}
                        </span>
                        <span className="tag bg-sage text-xs">
                          {proposal.project.overview.estimatedTime}
                        </span>
                        <span className="tag bg-card text-xs capitalize">
                          {proposal.analysis.craftType.replace('_', ' ')}
                        </span>
                      </div>
                      <h2 className="font-display font-bold text-2xl text-ink">
                        {proposal.project.overview.name}
                      </h2>
                      <p className="text-sm text-ink/85 mt-1">
                        {proposal.project.overview.description}
                      </p>
                      <p className="text-xs text-ink/75 mt-1">
                        <b>Approx. size:</b> {proposal.project.overview.approximateDimensions}
                      </p>
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element -- the private image uses the browser session. */}
                    <img
                      src={`/api/make/${encodeURIComponent(proposal.id)}/image`}
                      alt="Uploaded inspiration"
                      className="w-20 h-20 object-cover border-3 border-ink rounded-[12px] shrink-0"
                    />
                  </div>

                  {/* Interactive Action Bar */}
                  <div className="flex gap-2 flex-wrap">
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => void handleAdjust('regenerate')}
                      className="tb text-xs px-3 py-1.5 min-h-[36px] bg-card"
                    >
                      Regenerate pattern
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => void handleAdjust('easier')}
                      className="tb text-xs px-3 py-1.5 min-h-[36px] bg-butter"
                    >
                      Make it easier
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => setColorPickerOpen((v) => !v)}
                      className="tb text-xs px-3 py-1.5 min-h-[36px] bg-pink"
                    >
                      Change colours
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => setSizePickerOpen((v) => !v)}
                      className="tb text-xs px-3 py-1.5 min-h-[36px] bg-card"
                    >
                      Adjust project size
                    </button>
                  </div>

                  {colorPickerOpen && (
                    <div className="c bg-card p-3 flex gap-2 flex-wrap items-center">
                      <input
                        value={colorInput}
                        onChange={(e) => setColorInput(e.target.value)}
                        placeholder="e.g. Sage green, cream & blush pink"
                        className="in flex-1 min-w-[180px] min-h-[38px] py-1 text-xs"
                      />
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => void handleAdjust('colors', colorInput)}
                        className="bt bg-sage text-xs px-4 py-1 min-h-[38px]"
                      >
                        Apply colours
                      </button>
                    </div>
                  )}

                  {sizePickerOpen && (
                    <div className="c bg-card p-3 flex gap-2 flex-wrap items-center">
                      {(['Smaller / Mini', 'Standard', 'Larger / Oversized'] as const).map(
                        (sz) => (
                          <button
                            key={sz}
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => void handleAdjust('size', sz)}
                            className="tb text-xs px-3 py-1 min-h-[34px] bg-butter"
                          >
                            {sz}
                          </button>
                        )
                      )}
                    </div>
                  )}

                  {/* AI Analysis Notes & Assumptions */}
                  <div className="c bg-card p-4 flex flex-col gap-2 text-xs">
                    <h3 className="font-display font-bold text-sm text-ink">
                      AI Analysis &amp; Assumptions
                    </h3>
                    {proposal.analysis.clearlyVisible.length > 0 && (
                      <p>
                        <b>Visible:</b> {proposal.analysis.clearlyVisible.join('; ')}
                      </p>
                    )}
                    {proposal.analysis.reasonableEstimates.length > 0 && (
                      <p>
                        <b>Estimated:</b> {proposal.analysis.reasonableEstimates.join('; ')}
                      </p>
                    )}
                    {proposal.analysis.cannotBeDetermined.length > 0 && (
                      <p>
                        <b>Cannot be determined from photo:</b>{' '}
                        {proposal.analysis.cannotBeDetermined.join('; ')}
                      </p>
                    )}
                    {proposal.project.pattern.assumptions.length > 0 && (
                      <p>
                        <b>Pattern assumptions:</b>{' '}
                        {proposal.project.pattern.assumptions.join('; ')}
                      </p>
                    )}
                  </div>

                  {/* Materials Checklist */}
                  <div className="c bg-card p-4 flex flex-col gap-2 text-sm">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h3 className="font-display font-bold text-base">
                        Materials Checklist
                      </h3>
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => void handleUseMyStash()}
                        className="tb text-xs px-3 py-1 min-h-[34px] bg-butter"
                      >
                        {busyAction === 'stash' ? 'Checking...' : 'Use my yarn stash'}
                      </button>
                    </div>
                    <ul className="list-disc pl-5 text-xs sm:text-sm flex flex-col gap-1">
                      <li>
                        <b>Yarn:</b> {proposal.project.materials.yarnWeight} —{' '}
                        {proposal.project.materials.yarnType} (
                        {proposal.project.materials.estimatedQuantity})
                      </li>
                      {proposal.project.materials.requiredColors.length > 0 && (
                        <li>
                          <b>Colours:</b>{' '}
                          {proposal.project.materials.requiredColors.join(', ')}
                        </li>
                      )}
                      <li>
                        <b>Hook:</b> {proposal.project.materials.hookSize}
                      </li>
                      {proposal.project.materials.additionalTools.map((t, idx) => (
                        <li key={idx}>{t}</li>
                      ))}
                    </ul>

                    {stashComparison && (
                      <div className="mt-2 p-3 bg-butter/60 border-2 border-ink rounded-[12px] text-xs flex flex-col gap-1.5">
                        <b>{stashComparison.summary}</b>
                        {stashComparison.owned.length > 0 && (
                          <p>
                            <b>Already in your stash:</b>{' '}
                            {stashComparison.owned.join(' · ')}
                          </p>
                        )}
                        {stashComparison.missing.length > 0 && (
                          <p>
                            <b>Still needed:</b> {stashComparison.missing.join(' · ')}
                          </p>
                        )}
                        {stashComparison.substitutions.length > 0 && (
                          <p>
                            <b>Possible substitutions:</b>{' '}
                            {stashComparison.substitutions.join(' ')}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Stitch & Technique Guide */}
                  <div className="c bg-card p-4 flex flex-col gap-2 text-xs sm:text-sm">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h3 className="font-display font-bold text-base">
                        Stitches &amp; Techniques
                      </h3>
                      <span className="tag bg-lilac text-xs">
                        {proposal.project.stitchesAndTechniques.terminology} Terms
                      </span>
                    </div>
                    <p className="text-xs text-ink/75">
                      {proposal.project.stitchesAndTechniques.terminologyNote}
                    </p>
                    <div className="flex gap-1.5 flex-wrap">
                      {proposal.project.stitchesAndTechniques.abbreviations.map(
                        (a) => (
                          <span key={a.abbr} className="tag bg-cream text-xs">
                            <b>{a.abbr}</b>: {a.meaning}
                          </span>
                        )
                      )}
                    </div>
                    {proposal.project.stitchesAndTechniques.unfamiliarExplanations
                      .length > 0 && (
                      <ul className="list-disc pl-5 text-xs flex flex-col gap-1 mt-1">
                        {proposal.project.stitchesAndTechniques.unfamiliarExplanations.map(
                          (u, i) => (
                            <li key={i}>
                              <b>{u.technique}:</b> {u.explanation}
                            </li>
                          )
                        )}
                      </ul>
                    )}
                  </div>

                  {/* Step-by-Step Crochet Pattern */}
                  <div className="c bg-card p-4 flex flex-col gap-2.5">
                    <h3 className="font-display font-bold text-base">
                      Step-by-Step Pattern
                    </h3>
                    {proposal.project.pattern.preparation.length > 0 && (
                      <div className="text-xs">
                        <b>Preparation:</b>{' '}
                        {proposal.project.pattern.preparation.join(' ')}
                      </div>
                    )}
                    <ol className="flex flex-col gap-2">
                      {proposal.project.pattern.roundsOrRows.map((step) => (
                        <li
                          key={step.stepNumber}
                          className="p-2.5 bg-cream border-2 border-ink rounded-[10px] text-xs sm:text-sm"
                        >
                          <div className="flex justify-between gap-2 font-bold mb-0.5">
                            <span>{step.label}</span>
                            <span className="tag bg-butter text-[11px] px-2 py-0">
                              {step.stitchCount}
                            </span>
                          </div>
                          <p>{step.instruction}</p>
                        </li>
                      ))}
                    </ol>
                    {proposal.project.pattern.assembly.length > 0 && (
                      <div className="text-xs">
                        <b>Assembly:</b>{' '}
                        {proposal.project.pattern.assembly.join(' ')}
                      </div>
                    )}
                    {proposal.project.pattern.finishing.length > 0 && (
                      <div className="text-xs">
                        <b>Finishing:</b>{' '}
                        {proposal.project.pattern.finishing.join(' ')}
                      </div>
                    )}
                  </div>

                  {/* Save & Ask AI Coach */}
                  <div className="flex gap-3 flex-wrap pt-1">
                    {proposal.saved_to_library ? (
                      <Link
                        href={`/projects/${proposal.slug}`}
                        className="bt bg-sage text-sm"
                      >
                        Open in My Projects →
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => void handleSaveToProjects()}
                        className="bt bg-sage text-sm"
                      >
                        {busyAction === 'save' ? 'Saving...' : 'Save to My Projects'}
                      </button>
                    )}

                    <Link
                      href={`/coach?proposalId=${encodeURIComponent(proposal.id)}`}
                      className="bt bg-butter text-sm inline-flex items-center gap-2"
                    >
                      <YarnMascot expression="happy" size={24} />
                      <span>Ask AI Coach</span>
                    </Link>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
