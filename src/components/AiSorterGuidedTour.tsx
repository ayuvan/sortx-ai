import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Compass, X } from 'lucide-react';
import {
  AI_SORTER_TOUR_STEPS,
  computeScrollTargetY,
  computeTooltipPosition,
  expandRect,
  type RectBox,
  type TooltipPositionResult,
  type TourStepDefinition,
} from '../utils/aiSorterTour';

interface AiSorterGuidedTourProps {
  open: boolean;
  phase: 'steps' | 'complete';
  stepIndex: number;
  steps?: readonly TourStepDefinition[];
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
  onComplete: () => void;
}

const DEFAULT_TOOLTIP_SIZE = { width: 340, height: 224 };

function toRectBox(domRect: DOMRect): RectBox {
  return {
    top: domRect.top,
    left: domRect.left,
    width: domRect.width,
    height: domRect.height,
    right: domRect.right,
    bottom: domRect.bottom,
  };
}

function findStepTarget(step: TourStepDefinition | undefined): HTMLElement | null {
  if (!step || typeof document === 'undefined') return null;
  const primary = document.querySelector<HTMLElement>(step.targetSelector);
  if (primary && primary.getBoundingClientRect().width > 0 && primary.getBoundingClientRect().height > 0) {
    return primary;
  }
  if (step.fallbackSelector) {
    const fallback = document.querySelector<HTMLElement>(step.fallbackSelector);
    if (fallback && fallback.getBoundingClientRect().width > 0 && fallback.getBoundingClientRect().height > 0) {
      return fallback;
    }
  }
  return primary;
}

function getStickyTopOffset(): number {
  if (typeof document !== 'undefined') {
    const header = document.querySelector<HTMLElement>('header');
    if (header) {
      const h = header.getBoundingClientRect().height;
      if (h > 0) return Math.round(h + 12);
    }
  }
  return typeof window !== 'undefined' && window.innerWidth < 640 ? 128 : 76;
}

export function AiSorterGuidedTour({
  open,
  phase,
  stepIndex,
  steps = AI_SORTER_TOUR_STEPS,
  onNext,
  onBack,
  onSkip,
  onComplete,
}: AiSorterGuidedTourProps) {
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const [spotlightRect, setSpotlightRect] = useState<RectBox | null>(null);
  const [tooltipSize, setTooltipSize] = useState(DEFAULT_TOOLTIP_SIZE);
  const [viewport, setViewport] = useState(() =>
    typeof window !== 'undefined'
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 1440, height: 900 }
  );

  const activeStep = phase === 'steps' ? steps[stepIndex] : undefined;

  const measureTarget = useCallback(() => {
    if (!open || phase !== 'steps' || !activeStep) {
      setSpotlightRect(null);
      return;
    }
    const el = findStepTarget(activeStep);
    if (!el) {
      setSpotlightRect(null);
      return;
    }
    const raw = toRectBox(el.getBoundingClientRect());
    const pad = activeStep.padding ?? 6;
    setSpotlightRect(expandRect(raw, pad));
    setViewport({ width: window.innerWidth, height: window.innerHeight });
  }, [open, phase, activeStep]);

  // Auto-scroll smoothly whenever the active step changes so the highlighted element
  // and its non-overlapping tooltip both have comfortable breathing room.
  useEffect(() => {
    if (!open || phase !== 'steps' || !activeStep) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let frames = 0;
    let didScroll = false;

    const getIntroTravel = (): number => {
      const track = document.querySelector<HTMLElement>('[data-testid="sortx-intro-track"]');
      return track ? Math.max(0, track.offsetHeight - window.innerHeight) : 0;
    };

    const track = () => {
      const el = findStepTarget(activeStep);
      if (el) {
        const rect = el.getBoundingClientRect();
        // Wait until tabpanel unhides and target has real layout bounds before scrolling.
        if (rect.width > 0 && rect.height > 0 && !didScroll) {
          didScroll = true;
          const travel = getIntroTravel();
          let desiredScrollY = window.scrollY;

          if (el.closest('header')) {
            // Fixed top header control: keep workspace scrolled >= travel so header stays opaque.
            desiredScrollY = Math.max(window.scrollY, travel);
          } else if (el.closest('[data-testid="sortx-intro-track"]')) {
            // Sticky 3D stage control: scroll directly to settled theater frame offset.
            desiredScrollY = travel;
          } else {
            const targetDocTop = rect.top + window.scrollY;
            desiredScrollY = computeScrollTargetY(
              targetDocTop,
              rect.height,
              window.innerHeight,
              document.documentElement.scrollHeight,
              activeStep.preferredPlacement,
              getStickyTopOffset()
            );
            // Keep scrollY >= travel so the theater stage never morphs back toward the intro overlay.
            if (travel > 0) {
              desiredScrollY = Math.max(desiredScrollY, travel);
            }
          }

          if (Math.abs(window.scrollY - desiredScrollY) > 18) {
            window.scrollTo({
              top: desiredScrollY,
              behavior: prefersReducedMotion ? 'auto' : 'smooth',
            });
          }
        }
      }

      measureTarget();
      frames += 1;
      if (frames < 90) {
        rafId = window.requestAnimationFrame(track);
      }
    };

    track();

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [open, phase, stepIndex, activeStep, measureTarget]);

  // Keep spotlight and tooltip locked onto target on scroll, resize, or layout changes.
  useEffect(() => {
    if (!open) return;

    let rafPending = false;
    const scheduleMeasure = () => {
      if (rafPending) return;
      rafPending = true;
      window.requestAnimationFrame(() => {
        rafPending = false;
        measureTarget();
      });
    };

    window.addEventListener('scroll', scheduleMeasure, { passive: true, capture: true });
    window.addEventListener('scrollend', measureTarget, { passive: true, capture: true });
    window.addEventListener('resize', scheduleMeasure, { passive: true });

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && activeStep && phase === 'steps') {
      const targetEl = findStepTarget(activeStep);
      if (targetEl) {
        observer = new ResizeObserver(scheduleMeasure);
        observer.observe(targetEl);
      }
    }

    scheduleMeasure();

    return () => {
      window.removeEventListener('scroll', scheduleMeasure, { capture: true });
      window.removeEventListener('scrollend', measureTarget, { capture: true });
      window.removeEventListener('resize', scheduleMeasure);
      observer?.disconnect();
    };
  }, [open, phase, activeStep, measureTarget]);

  // Measure actual rendered tooltip box so placement math stays exact.
  useLayoutEffect(() => {
    if (!open || !tooltipRef.current) return;
    const node = tooltipRef.current;

    const updateSize = () => {
      const r = node.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setTooltipSize((prev) =>
          Math.abs(prev.width - r.width) > 1 || Math.abs(prev.height - r.height) > 1
            ? { width: Math.round(r.width), height: Math.round(r.height) }
            : prev
        );
      }
    };

    updateSize();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateSize);
      ro.observe(node);
      return () => ro.disconnect();
    }
    return undefined;
  }, [open, phase, stepIndex]);

  // Keyboard navigation (Escape to skip/close, ArrowLeft/ArrowRight to step)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (phase === 'complete') onComplete();
        else onSkip();
      } else if (e.key === 'ArrowRight' && phase === 'steps') {
        e.preventDefault();
        onNext();
      } else if (e.key === 'ArrowLeft') {
        if (phase === 'complete' || stepIndex > 0) {
          e.preventDefault();
          onBack();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, phase, stepIndex, onNext, onBack, onSkip, onComplete]);

  if (!open || typeof document === 'undefined') return null;

  const isLastStep = stepIndex >= steps.length - 1;
  const progressPct =
    phase === 'complete' ? 100 : Math.round(((stepIndex + 1) / steps.length) * 100);

  const stickyTopOffset = getStickyTopOffset();
  const tooltipPos: TooltipPositionResult | null =
    phase === 'steps' && spotlightRect && activeStep
      ? computeTooltipPosition(
          spotlightRect,
          tooltipSize,
          viewport,
          activeStep.preferredPlacement,
          { stickyTopOffset }
        )
      : null;

  const overlay = (
    <div
      data-testid="ai-sorter-tour-overlay"
      data-tour-phase={phase}
      data-tour-step={activeStep?.id ?? 'complete'}
      className="fixed inset-0 z-[70] pointer-events-none"
    >
      {/* Dimmed Backdrop with Spotlight Cutout (SVG mask keeps highlighted element crisp) */}
      <svg
        aria-hidden="true"
        className="fixed inset-0 w-full h-full pointer-events-auto"
        width={viewport.width}
        height={viewport.height}
      >
        <defs>
          <mask id="sortx-tour-spotlight-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {phase === 'steps' && spotlightRect && (
              <rect
                x={Math.max(0, spotlightRect.left)}
                y={Math.max(0, spotlightRect.top)}
                width={Math.max(0, spotlightRect.width)}
                height={Math.max(0, spotlightRect.height)}
                rx="12"
                ry="12"
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(4, 11, 8, 0.72)"
          mask="url(#sortx-tour-spotlight-mask)"
        />
      </svg>

      {/* Subtle Highlight Frame around Active Control */}
      {phase === 'steps' && spotlightRect && (
        <div
          aria-hidden="true"
          data-testid="ai-sorter-tour-spotlight"
          style={{
            top: `${spotlightRect.top}px`,
            left: `${spotlightRect.left}px`,
            width: `${spotlightRect.width}px`,
            height: `${spotlightRect.height}px`,
          }}
          className="tour-spotlight-ring fixed rounded-xl border-[1.5px] border-[#5cd69d]/90 pointer-events-none shadow-[0_0_0_4px_rgba(59,169,118,0.18),0_0_28px_rgba(59,169,118,0.28)]"
        />
      )}

      {/* Contextual Glassmorphism Tooltip (Steps Phase) */}
      {phase === 'steps' && activeStep && (
        <div
          ref={tooltipRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ai-sorter-tour-title"
          aria-describedby="ai-sorter-tour-desc"
          data-testid="ai-sorter-tour-card"
          data-placement={tooltipPos?.placement ?? 'center'}
          style={
            tooltipPos
              ? {
                  top: `${tooltipPos.top}px`,
                  left: `${tooltipPos.left}px`,
                  width: `min(340px, calc(100vw - 24px))`,
                }
              : {
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: `min(340px, calc(100vw - 24px))`,
                }
          }
          className="tour-card-enter fixed pointer-events-auto rounded-2xl border border-[#4ec48d]/35 bg-[#0c1b15]/92 backdrop-blur-xl p-4 sm:p-5 text-[#edf4f0] shadow-[0_22px_54px_rgba(0,0,0,0.62),inset_0_1px_0_rgba(167,243,208,0.16)]"
        >
          {/* Directional Caret Pointer */}
          {tooltipPos && tooltipPos.placement === 'bottom' && (
            <span
              aria-hidden="true"
              style={{ left: `${tooltipPos.arrowOffset - 6}px` }}
              className="absolute -top-[6px] w-3 h-3 rotate-45 bg-[#0c1b15] border-l border-t border-[#4ec48d]/35"
            />
          )}
          {tooltipPos && tooltipPos.placement === 'top' && (
            <span
              aria-hidden="true"
              style={{ left: `${tooltipPos.arrowOffset - 6}px` }}
              className="absolute -bottom-[6px] w-3 h-3 rotate-45 bg-[#0c1b15] border-r border-b border-[#4ec48d]/35"
            />
          )}
          {tooltipPos && tooltipPos.placement === 'right' && (
            <span
              aria-hidden="true"
              style={{ top: `${tooltipPos.arrowOffset - 6}px` }}
              className="absolute -left-[6px] w-3 h-3 rotate-45 bg-[#0c1b15] border-l border-b border-[#4ec48d]/35"
            />
          )}
          {tooltipPos && tooltipPos.placement === 'left' && (
            <span
              aria-hidden="true"
              style={{ top: `${tooltipPos.arrowOffset - 6}px` }}
              className="absolute -right-[6px] w-3 h-3 rotate-45 bg-[#0c1b15] border-r border-t border-[#4ec48d]/35"
            />
          )}

          {/* Header Metadata Row */}
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#8fe5bc] tabular-nums">
              <Compass className="w-3.5 h-3.5 text-[#5cd69d] shrink-0" />
              <span>
                Step {stepIndex + 1} of {steps.length}
              </span>
              <span className="text-white/30" aria-hidden="true">
                ·
              </span>
              <span className="text-[#9bb5a7]">Try SortX AI</span>
            </div>

            <button
              type="button"
              onClick={onSkip}
              aria-label="Close guided tour"
              data-testid="tour-close-btn"
              className="p-1 rounded-lg text-[#9bb5a7] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <h2
            id="ai-sorter-tour-title"
            className="font-display text-[15px] sm:text-base font-bold text-white leading-snug"
          >
            {activeStep.title}
          </h2>

          <p
            id="ai-sorter-tour-desc"
            className="mt-1.5 text-[13px] text-[#cfe0d7] leading-relaxed"
          >
            {activeStep.description}
          </p>

          {/* Slim Progress Track */}
          <div className="mt-3.5 h-1 rounded-full bg-white/10 overflow-hidden" aria-hidden="true">
            <div
              className="h-full bg-[#4ec48d] transition-[width] duration-300 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Controls: Skip Tour + Back + Next/Finish */}
          <div className="mt-3.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onSkip}
              data-testid="tour-skip-btn"
              className="px-2 py-1.5 text-xs font-medium text-[#9eb7aa] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              Skip Tour
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onBack}
                disabled={stepIndex === 0}
                data-testid="tour-back-btn"
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-white/15 bg-white/5 text-[#e2efe8] hover:bg-white/12 hover:border-white/25 transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={onNext}
                data-testid="tour-next-btn"
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#3ba976] text-[#07130d] hover:bg-[#4ec48d] transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <span>{isLastStep ? 'Finish' : 'Next'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Completion Message Card */}
      {phase === 'complete' && (
        <div className="fixed inset-0 flex items-center justify-center p-4 pointer-events-none">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ai-sorter-tour-complete-title"
            aria-describedby="ai-sorter-tour-complete-desc"
            data-testid="ai-sorter-tour-complete-card"
            className="tour-card-enter pointer-events-auto w-full max-w-sm rounded-2xl border border-[#4ec48d]/40 bg-[#0c1b15]/94 backdrop-blur-xl p-6 text-[#edf4f0] shadow-[0_24px_60px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(167,243,208,0.18)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#153125] border border-[#3a7c5e] flex items-center justify-center text-[#6de0aa] shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <button
                type="button"
                onClick={onComplete}
                aria-label="Close tour completion dialog"
                className="p-1.5 rounded-lg text-[#9bb5a7] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="mt-4 text-[11px] font-medium text-[#8fe5bc]">
              Walkthrough Complete · Try SortX AI
            </p>
            <h2
              id="ai-sorter-tour-complete-title"
              className="mt-1 font-display text-lg font-bold text-white leading-snug"
            >
              You&apos;re ready to start sorting
            </h2>
            <p
              id="ai-sorter-tour-complete-desc"
              className="mt-2 text-[13px] text-[#cfe0d7] leading-relaxed"
            >
              Search any item, capture or upload waste photos, or batch-import a list to sort across all four bins. You can restart this guide anytime using the{' '}
              <strong className="text-white font-semibold">Replay Guide</strong> button on this page.
            </p>

            <div className="mt-5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onBack}
                data-testid="tour-complete-back-btn"
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-white/15 bg-white/5 text-[#e2efe8] hover:bg-white/12 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>

              <button
                type="button"
                onClick={onComplete}
                data-testid="tour-complete-done-btn"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3ba976] text-[#07130d] hover:bg-[#4ec48d] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <span>Start Sorting</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return createPortal(overlay, document.body);
}
