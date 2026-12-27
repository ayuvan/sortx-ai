import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Flag, HelpCircle, ImageUp, Leaf, Loader2, Recycle, Shield, Sparkles } from 'lucide-react';
import { BIN_META, type WasteCategory, type WasteItem } from '../data/wasteCatalog';
import {
  classifyWasteItem,
  getWasteGuideResult,
  searchWasteGuide,
  searchWithPhoto,
  submitWasteReport,
} from '../services/wasteAiClient';
import { isUnidentified, type FoundResponse, type GuideSearchResponse } from '../utils/wasteSearch';

const MAX_PHOTO_BYTES = 8 * 1024 * 1024; // the server's limit too

const PHOTO_SIDE_PX = 1024; // plenty for the AI to recognise one item

// Makes a phone photo much smaller, so it uploads quickly. Drawing it again also
// drops hidden details such as where it was taken.
async function shrinkPhoto(photo: File): Promise<File> {
  try {
    const image = await createImageBitmap(photo);
    const scale = Math.min(1, PHOTO_SIDE_PX / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const small = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
    return small ? new File([small], 'photo.jpg', { type: 'image/jpeg' }) : photo;
  } catch {
    return photo; // the browser cannot open it, so let the server check it
  }
}

interface GuideSearchProps {
  // The sorting page uses these to play the 3D animation.
  onFound?: (found: FoundResponse) => void;
  onAiEstimate?: (item: WasteItem) => void;
}

function renderBinIcon(category: WasteCategory, className = 'w-3.5 h-3.5') {
  if (category === 'dry') return <Recycle className={className} />;
  if (category === 'wet') return <Leaf className={className} />;
  if (category === 'sanitary') return <AlertTriangle className={className} />;
  return <Shield className={className} />;
}

// The text search: search box, answer card and report form.
// It has no 3D code, so it works even when the 3D view cannot start.
export function GuideSearch({ onFound, onAiEstimate }: GuideSearchProps) {
  // Guide search + follow-up question + report state
  const [queryInput, setQueryInput] = useState('');
  const [queryLoading, setQueryLoading] = useState(false);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [guideResponse, setGuideResponse] = useState<GuideSearchResponse | null>(null);
  const [aiFallbackLoading, setAiFallbackLoading] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const effectiveSearchFocused = isSearchFocused && !queryLoading;
  const [glowPhase, setGlowPhase] = useState<'active' | 'completing' | 'inactive'>('active');
  const [glowSettled, setGlowSettled] = useState(false);
  const searchPodaRef = useRef<HTMLDivElement | null>(null);
  const filterSpinnerRef = useRef<HTMLSpanElement | null>(null);
  const completionTimerRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const glowPhaseRef = useRef(glowPhase);
  glowPhaseRef.current = glowPhase;

  const clearGlowTimers = useCallback(() => {
    if (completionTimerRef.current !== null) {
      window.clearTimeout(completionTimerRef.current);
      completionTimerRef.current = null;
    }
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  const enterInactiveGlow = useCallback(() => {
    if (completionTimerRef.current !== null) {
      window.clearTimeout(completionTimerRef.current);
      completionTimerRef.current = null;
    }
    setGlowPhase('inactive');
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
    }
    // Pause background spinner only after the opacity fade actually finishes.
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;
      if (glowPhaseRef.current === 'inactive') {
        setGlowSettled(true);
      }
    }, 1200);
  }, []);

  const handleFilterBorderTransitionEnd = useCallback(
    (e: React.TransitionEvent<HTMLDivElement>) => {
      if (e.propertyName !== 'opacity' || e.target !== e.currentTarget) return;
      if (glowPhaseRef.current !== 'inactive') return;
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
      setGlowSettled(true);
    },
    []
  );

  useEffect(() => {
    clearGlowTimers();

    if (!effectiveSearchFocused) {
      // Blur or loading: immediately resume active glow cleanly from current opacity.
      setGlowSettled(false);
      setGlowPhase('active');
      return;
    }

    // Already inactive (e.g., still typing): stay inactive.
    if (glowPhaseRef.current === 'inactive') {
      return;
    }

    // Respect reduced-motion where CSS animation is disabled (no iteration event fires).
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      enterInactiveGlow();
      return;
    }

    // Let the currently running animation cycle finish before fading out smoothly.
    setGlowSettled(false);
    setGlowPhase('completing');

    // Compute remaining time in the active CSS cycle (and any in-flight hover transition)
    // as a reliable fallback in case animationiteration is coalesced by background throttling.
    const cycleMs = 4000;
    let remainingMs = cycleMs;
    const spinnerAnims = filterSpinnerRef.current?.getAnimations?.() ?? [];
    const spinAnim = spinnerAnims[0];
    if (spinAnim && typeof spinAnim.currentTime === 'number') {
      const elapsed = spinAnim.currentTime % cycleMs;
      remainingMs = Math.max(50, cycleMs - elapsed);
    } else if (spinnerAnims.length === 0) {
      remainingMs = 0;
    }

    const podaAnims = searchPodaRef.current?.getAnimations?.({ subtree: true }) ?? [];
    for (const anim of podaAnims) {
      if (anim === spinAnim) continue;
      if (anim.playState !== 'running') continue;
      const timing = anim.effect?.getComputedTiming?.();
      const endTime = typeof timing?.endTime === 'number' ? timing.endTime : 0;
      const current = typeof anim.currentTime === 'number' ? anim.currentTime : 0;
      const left = endTime - current;
      if (Number.isFinite(left) && left > 0 && left <= 2500) {
        remainingMs = Math.max(remainingMs, left);
      }
    }

    completionTimerRef.current = window.setTimeout(() => {
      completionTimerRef.current = null;
      if (glowPhaseRef.current === 'completing') {
        enterInactiveGlow();
      }
    }, Math.ceil(remainingMs) + 40);

    return () => {
      clearGlowTimers();
    };
  }, [effectiveSearchFocused, clearGlowTimers, enterInactiveGlow]);

  useEffect(() => clearGlowTimers, [clearGlowTimers]);

  const handleSpinnerIteration = useCallback(() => {
    if (glowPhaseRef.current !== 'completing') return;
    // If a hover sweep transition is still mid-flight, let the calculated fallback finish it.
    const spinAnim = filterSpinnerRef.current?.getAnimations?.()?.[0];
    const podaAnims = searchPodaRef.current?.getAnimations?.({ subtree: true }) ?? [];
    const hasRunningTransition = podaAnims.some((anim) => {
      if (anim === spinAnim || anim.playState !== 'running') return false;
      if (typeof CSSTransition !== 'undefined' && !(anim instanceof CSSTransition)) return false;
      const timing = anim.effect?.getComputedTiming?.();
      const endTime = typeof timing?.endTime === 'number' ? timing.endTime : 0;
      const current = typeof anim.currentTime === 'number' ? anim.currentTime : 0;
      return Number.isFinite(endTime) && endTime > 0 && endTime < 3000 && endTime - current > 60;
    });
    if (!hasRunningTransition) {
      enterInactiveGlow();
    }
  }, [enterInactiveGlow]);

  // Report inline form state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportMode, setReportMode] = useState<'missing' | 'wrong'>('missing');
  const [reportItemText, setReportItemText] = useState('');
  const [reportItemId, setReportItemId] = useState<string | null>(null);
  const [reportNote, setReportNote] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);
  const [aiEstimate, setAiEstimate] = useState<WasteItem | null>(null);

  // Photo search: photoName is what the AI thinks the photo shows
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [photoName, setPhotoName] = useState<string | null>(null);

  const handleGuideResult = (response: GuideSearchResponse) => {
    setGuideResponse(response);
    setAiEstimate(null);
    setReportOpen(false);
    setReportFeedback(null);
    if (response.status === 'found') onFound?.(response);
  };

  const handlePhotoPicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const original = e.target.files?.[0];
    e.target.value = ''; // lets the same photo be picked again
    if (!original) return;
    setGuideResponse(null);
    setPhotoName(null);
    setReportFeedback(null);
    setQueryError(null);
    setQueryLoading(true);
    try {
      const photo = await shrinkPhoto(original);
      if (photo.size > MAX_PHOTO_BYTES) {
        setQueryError('That photo is larger than 8 MB. Please choose a smaller one.');
        return;
      }
      const result = await searchWithPhoto(photo);
      if (!result.ok || !result.data) {
        setQueryError(result.error || 'We could not read that photo. Please type the item instead.');
        return;
      }
      const { name, guide } = result.data;
      if (!name) {
        setQueryError(guide.status === 'unknown' ? guide.message : 'We could not tell what this is.');
        return;
      }
      setPhotoName(name);
      setQueryInput(name); // so it can be corrected and searched again
      handleGuideResult(guide);
    } finally {
      setQueryLoading(false);
    }
  };

  const handleQuerySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = queryInput.trim();
    if (!trimmed || trimmed.length < 2) {
      setQueryError('Enter a waste item name (at least 2 characters).');
      return;
    }
    if (trimmed.length > 80) {
      setQueryError('Query must be 80 characters or fewer.');
      return;
    }
    setQueryLoading(true);
    setQueryError(null);
    setPhotoName(null);
    setReportFeedback(null);
    setReportOpen(false);
    try {
      const result = await searchWasteGuide(trimmed);
      if (!result.ok || !result.data) {
        setQueryError(result.error || 'Could not search the waste guide right now.');
        return;
      }
      handleGuideResult(result.data);
    } finally {
      setQueryLoading(false);
    }
  };

  const handlePickQuestionAnswer = async (itemId: string, answer: string) => {
    setQueryLoading(true);
    setQueryError(null);
    try {
      const result = await getWasteGuideResult(itemId, answer);
      if (!result.ok || !result.data) {
        setQueryError(result.error || 'Could not resolve your answer.');
        return;
      }
      handleGuideResult(result.data);
    } finally {
      setQueryLoading(false);
    }
  };

  const handlePickChooseMatch = async (itemId: string) => {
    setQueryLoading(true);
    setQueryError(null);
    try {
      const result = await getWasteGuideResult(itemId);
      if (!result.ok || !result.data) {
        setQueryError(result.error || 'Could not load that item.');
        return;
      }
      handleGuideResult(result.data);
    } finally {
      setQueryLoading(false);
    }
  };

  const handleAiEstimateFallback = async (itemName: string) => {
    setAiFallbackLoading(true);
    setQueryError(null);
    try {
      const result = await classifyWasteItem(itemName);
      if (!result.ok || !result.data) {
        setQueryError(result.error || 'The AI estimate is not available right now.');
        return;
      }
      setAiEstimate(result.data);
      onAiEstimate?.(result.data);
    } finally {
      setAiFallbackLoading(false);
    }
  };

  const openReportForm = (type: 'missing' | 'wrong', text: string, itemId: string | null) => {
    setReportMode(type);
    setReportItemText(text.slice(0, 80));
    setReportItemId(itemId);
    setReportNote('');
    setReportFeedback(null);
    setReportOpen(true);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportSubmitting(true);
    setQueryError(null);
    try {
      const res = await submitWasteReport({
        type: reportMode,
        item_text: reportItemText.trim(),
        item_id: reportMode === 'wrong' ? reportItemId : null,
        note: reportNote.trim(),
      });
      if (!res.ok) {
        setQueryError(res.error || 'Could not submit report.');
        return;
      }
      setReportOpen(false);
      setReportFeedback(
        `Report submitted for "${reportItemText.trim()}". Once a reviewer approves it, it will appear in search.`
      );
    } finally {
      setReportSubmitting(false);
    }
  };

  return (
    <div>
      {/* Waste Guide Query Form — Emerald Conic-Gradient Search Bar (from search_bar.jsx) */}
      <form
        onSubmit={handleQuerySubmit}
        className="mb-3"
      >
        <div className="sortx-search-wrap">
          <div className="sortx-search-grid" aria-hidden="true" />
          <div
            ref={searchPodaRef}
            className={`sortx-search-poda${effectiveSearchFocused ? ' is-input-focused' : ''}${
              glowPhase === 'completing' ? ' is-glow-completing' : ''
            }${glowPhase === 'inactive' ? ' is-glow-inactive' : ''}${
              glowSettled ? ' is-glow-settled' : ''
            }`}
            data-search-focused={effectiveSearchFocused ? 'true' : 'false'}
            data-glow-state={glowPhase}
          >
            <div className="sortx-search-glow" aria-hidden="true" />
            <div className="sortx-search-dark-bg" aria-hidden="true" />
            <div className="sortx-search-dark-bg" aria-hidden="true" />
            <div className="sortx-search-dark-bg" aria-hidden="true" />
            <div className="sortx-search-white" aria-hidden="true" />
            <div className="sortx-search-border" aria-hidden="true" />

            <div className="sortx-search-main">
              <label htmlFor="custom-waste-input" className="sr-only">
                Search or enter a waste item
              </label>
              <input
                id="custom-waste-input"
                data-tour="waste-search-input"
                type="text"
                maxLength={80}
                value={queryInput}
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => setIsSearchFocused(false)}
                onChange={(e) => {
                  setQueryInput(e.target.value);
                  if (queryError) setQueryError(null);
                }}
                placeholder="Search any waste item (e.g., newspaper, pizza box, used battery, used sanitary pad)..."
                className="sortx-search-input"
                disabled={queryLoading}
              />
              <div className="sortx-search-accent-mask" aria-hidden="true" />

              {/* Left Magnifier Glass Icon (Submit Search) */}
              <div className="group sortx-search-icon-btn">
                <button
                  id="check-bin-search-btn"
                  type="submit"
                  data-tour="check-bin-btn"
                  disabled={queryLoading}
                  aria-label={queryLoading ? 'Checking bin' : 'Check bin — Search waste item'}
                  title={queryLoading ? 'Checking bin…' : 'Check bin — Search waste item'}
                  className="w-full h-full flex items-center justify-center rounded-[10px] cursor-pointer disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4ec48d]"
                >
                  {queryLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin text-[#6ee7b7]" />
                  ) : (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width={22}
                      height={22}
                      viewBox="0 0 24 24"
                      strokeWidth={2}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      fill="none"
                      aria-hidden="true"
                    >
                      <circle stroke="url(#sortx-search-ring)" r={8} cy={11} cx={11} />
                      <line stroke="url(#sortx-search-stem)" y2="16.65" y1={22} x2="16.65" x1={22} />
                      <defs>
                        <linearGradient gradientTransform="rotate(50)" id="sortx-search-ring">
                          <stop stopColor="#e6fbf0" offset="0%" />
                          <stop stopColor="#6ee7b7" offset="55%" />
                          <stop stopColor="#34b17a" offset="100%" />
                        </linearGradient>
                        <linearGradient id="sortx-search-stem">
                          <stop stopColor="#6ee7b7" offset="0%" />
                          <stop stopColor="#26875c" offset="100%" />
                        </linearGradient>
                      </defs>
                    </svg>
                  )}
                </button>
                <span
                  role="tooltip"
                  className="pointer-events-none absolute left-0 top-[calc(100%+12px)] z-30 whitespace-nowrap rounded-md border border-[#2d4f40] bg-[#0a1511]/95 px-2.5 py-1 text-[11px] font-medium text-[#d9f5e6] shadow-lg opacity-0 -translate-y-1 transition-all duration-150 group-hover:opacity-100 group-hover:translate-y-0 group-has-[:focus-visible]:opacity-100 group-has-[:focus-visible]:translate-y-0"
                >
                  {queryLoading ? 'Checking bin…' : 'Check bin — Search waste item'}
                </span>
              </div>

              {/* Right Rotating Border + Image Upload Icon */}
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handlePhotoPicked(e)}
                aria-label="Photo of a waste item"
                data-testid="photo-input"
                className="hidden"
              />
              <div
                className="sortx-search-filter-border"
                aria-hidden="true"
                onTransitionEnd={handleFilterBorderTransitionEnd}
              >
                <span
                  ref={filterSpinnerRef}
                  className="sortx-search-filter-spin"
                  onAnimationIteration={handleSpinnerIteration}
                />
              </div>
              <div className="group absolute top-[8px] right-[8px] z-[4]">
                <div className="sortx-search-upload-btn-inner">
                  <button
                    id="search-photo-upload-btn"
                    type="button"
                    data-tour="quick-photo-upload-btn"
                    disabled={queryLoading}
                    onClick={() => photoInputRef.current?.click()}
                    aria-label="Upload photo — Identify item with AI"
                    title="Upload photo — Identify item with AI"
                    className="w-full h-full flex items-center justify-center rounded-[10px] text-[#b9e8d2] hover:text-white cursor-pointer disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4ec48d]"
                  >
                    <ImageUp className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
                  </button>
                </div>
                <span
                  role="tooltip"
                  className="pointer-events-none absolute right-0 top-[calc(100%+12px)] z-30 whitespace-nowrap rounded-md border border-[#2d4f40] bg-[#0a1511]/95 px-2.5 py-1 text-[11px] font-medium text-[#d9f5e6] shadow-lg opacity-0 -translate-y-1 transition-all duration-150 group-hover:opacity-100 group-hover:translate-y-0 group-has-[:focus-visible]:opacity-100 group-has-[:focus-visible]:translate-y-0"
                >
                  Upload photo — Identify item with AI
                </span>
              </div>
            </div>
          </div>
        </div>
      </form>
      <p className="mb-4 px-1 text-xs text-[var(--color-lab-muted)]">
        This guide is for Chennai. Rules in other cities may be different.
        Photos are sent to Google to name the item. We do not save them. Please keep people and
        addresses out of the photo.
      </p>

      {photoName && (
        <p data-testid="photo-name" className="mb-3 px-1 text-sm text-white">
          Your photo looks like: <strong>{photoName}</strong>. If that is wrong, type the right name above.
        </p>
      )}

      {queryError && (
        <div
          role="alert"
          className="mb-4 px-4 py-3 rounded-lg bg-[#2e1b18] border border-[#6e372d] text-xs text-[#f2b8ad]"
        >
          {queryError}
        </div>
      )}

      {reportFeedback && (
        <div
          role="status"
          data-testid="report-feedback"
          className="mb-4 px-4 py-3 rounded-lg bg-[#10241b] border border-[#26543e] text-xs text-[#8fe5bc]"
        >
          {reportFeedback}
        </div>
      )}

      {/* Guide Response Card: found | question | choose | unknown */}
      {guideResponse && (
        <div
          data-testid={`guide-result-${guideResponse.status}`}
          className="mb-6 p-5 rounded-xl bg-[var(--color-lab-surface-elevated)] border border-[var(--color-lab-border)]"
        >
          {guideResponse.status === 'found' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border"
                    style={{
                      backgroundColor: BIN_META[guideResponse.result.bin].bgCss,
                      borderColor: BIN_META[guideResponse.result.bin].borderCss,
                      color: BIN_META[guideResponse.result.bin].textCss,
                    }}
                  >
                    {renderBinIcon(guideResponse.result.bin)}
                    <span>
                      {BIN_META[guideResponse.result.bin].label} ({BIN_META[guideResponse.result.bin].colourName})
                    </span>
                  </span>
                  <h3 className="text-base font-bold text-white">{guideResponse.item.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    openReportForm('wrong', guideResponse.item.name, guideResponse.item.id)
                  }
                  className="text-xs text-[var(--color-lab-muted)] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>Report wrong bin</span>
                </button>
              </div>
              <p className="text-sm text-[#e0ece5]">{guideResponse.result.reason}</p>
              <p className="text-xs text-[var(--color-lab-muted)]">
                <strong className="text-white">Prepare:</strong> {guideResponse.result.prepare}
              </p>
              {guideResponse.result.warning && (
                <p className="text-xs text-[#f2a65a] font-medium">
                  Warning: {guideResponse.result.warning}
                </p>
              )}
              <p className="text-[11px] text-[var(--color-lab-muted)]">
                {guideResponse.item.verified
                  ? 'Verified rule'
                  : 'Not yet checked against an official source'}
                {guideResponse.result.source_name && ` · ${guideResponse.result.source_name}`}
                {guideResponse.result.source_url &&
                guideResponse.result.source_url.startsWith('https://') ? (
                  <>
                    {' · '}
                    <a
                      href={guideResponse.result.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="underline text-[#6dbaf0] hover:text-white"
                    >
                      Source
                    </a>
                  </>
                ) : null}
              </p>
            </div>
          )}

          {guideResponse.status === 'question' && (
            <div className="space-y-3">
              <div className="flex items-start gap-2.5">
                <HelpCircle className="w-4 h-4 text-[#6dbaf0] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-medium text-[#6dbaf0]">
                    {guideResponse.item.name} · Quick follow-up
                  </p>
                  <p className="text-base font-bold text-white mt-0.5">
                    {guideResponse.question}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {guideResponse.options.map((opt) => (
                  <button
                    key={opt.answer}
                    type="button"
                    disabled={queryLoading}
                    onClick={() =>
                      void handlePickQuestionAnswer(guideResponse.item.id, opt.answer)
                    }
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d2e27] border border-[#3a5c4e] text-white hover:bg-[#2a4238] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {guideResponse.status === 'choose' && (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-white">Did you mean one of these?</p>
              <div className="flex flex-wrap gap-2">
                {guideResponse.matches.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled={queryLoading}
                    onClick={() => void handlePickChooseMatch(m.id)}
                    className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#182620] border border-[var(--color-lab-border)] text-white hover:border-[#4ec48d] transition-colors cursor-pointer"
                  >
                    {m.name}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => openReportForm('missing', queryInput.trim(), null)}
                className="text-xs text-[var(--color-lab-muted)] hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>None of these? Report this item</span>
              </button>
            </div>
          )}

          {guideResponse.status === 'unknown' && (
            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold text-[#e6a95c]">Not sure</p>
                <p className="text-sm text-white mt-1">{guideResponse.message}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    openReportForm(
                      // An item we already list is reported as wrong, not missing.
                      guideResponse.item ? 'wrong' : 'missing',
                      guideResponse.item?.name ?? guideResponse.query,
                      guideResponse.item?.id ?? null
                    )
                  }
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3ba976] text-[#0b1410] hover:bg-[#4ec48d] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>Report this item</span>
                </button>
                {/* The AI must not guess a bin for something unidentified. */}
                {!isUnidentified(`${guideResponse.query} ${guideResponse.item?.name ?? ''}`) && (
                  <button
                    type="button"
                    disabled={aiFallbackLoading}
                    onClick={() =>
                      void handleAiEstimateFallback(guideResponse.query || queryInput.trim())
                    }
                    className="px-4 py-2 text-xs font-medium rounded-lg bg-[#1c2b25] border border-[var(--color-lab-border)] text-[#d7e5de] hover:border-[#4ec48d] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {aiFallbackLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>Estimate with AI</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {aiEstimate && (
            <p data-testid="ai-estimate" className="mt-3 text-sm text-white">
              AI estimate, not checked: {aiEstimate.name} goes in{' '}
              {BIN_META[aiEstimate.category].label} ({BIN_META[aiEstimate.category].colourName}).
            </p>
          )}

          {reportOpen && (
            <form
              onSubmit={(e) => void handleSubmitReport(e)}
              className="mt-4 pt-4 border-t border-[var(--color-lab-border)] grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs"
            >
              <div className="sm:col-span-5">
                <label className="block text-[var(--color-lab-muted)] mb-1">
                  Item name ({reportMode === 'wrong' ? 'wrong bin' : 'missing item'})
                </label>
                <input
                  required
                  maxLength={80}
                  value={reportItemText}
                  onChange={(e) => setReportItemText(e.target.value)}
                  className="w-full px-3 py-2 rounded bg-[#0d1512] border border-[var(--color-lab-border)] text-white"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block text-[var(--color-lab-muted)] mb-1">
                  Note (optional). Please do not include personal details.
                </label>
                <input
                  maxLength={300}
                  value={reportNote}
                  onChange={(e) => setReportNote(e.target.value)}
                  placeholder="Any detail to help the reviewer"
                  className="w-full px-3 py-2 rounded bg-[#0d1512] border border-[var(--color-lab-border)] text-white"
                />
              </div>
              <div className="sm:col-span-2 flex items-end gap-2">
                <button
                  type="submit"
                  disabled={reportSubmitting}
                  className="w-full px-3 py-2 rounded font-semibold bg-[#3ba976] text-[#0b1410] hover:bg-[#4ec48d] cursor-pointer disabled:opacity-60"
                >
                  {reportSubmitting ? 'Sending…' : 'Send'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
