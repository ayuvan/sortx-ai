import { Check, ChevronLeft, ChevronRight } from 'lucide-react';

export type WalkthroughStep = 'tap' | 'tap_done' | 'swipe' | 'swipe_done' | 'done';

export const FLASHCARD_WALKTHROUGH_STORAGE_KEY = 'sortx_flashcard_walkthrough_done';

export function hasCompletedFlashcardWalkthrough(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(FLASHCARD_WALKTHROUGH_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markFlashcardWalkthroughCompleted() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FLASHCARD_WALKTHROUGH_STORAGE_KEY, '1');
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

const GESTURE_FINGER_IMG =
  '/assets/aistudio/default-pink-pixel-custom-cursor_2b70b013.png';

function GestureFingerImage({ className = '' }: { className?: string }) {
  return (
    <img
      src={GESTURE_FINGER_IMG}
      alt=""
      aria-hidden="true"
      draggable={false}
      data-testid="walkthrough-finger-img"
      className={`pixel-art-cursor select-none pointer-events-none object-contain ${className}`}
    />
  );
}

interface FlashcardGestureWalkthroughProps {
  step: WalkthroughStep;
  onSkip: () => void;
}

export function FlashcardGestureWalkthrough({
  step,
  onSkip,
}: FlashcardGestureWalkthroughProps) {
  if (step === 'done') return null;

  return (
    <div
      data-testid="flashcard-gesture-walkthrough"
      data-step={step}
      className="lg:hidden pointer-events-none absolute inset-0 z-20 rounded-2xl overflow-hidden flex flex-col items-center justify-between p-4 sm:p-5 bg-gradient-to-b from-[#071510]/82 via-[#071510]/64 to-[#071510]/88 backdrop-blur-[2.5px] transition-opacity duration-300"
    >
      {/* Top Walkthrough Bar: Step Indicator & Skip Button */}
      <div className="w-full flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#071611]/92 border border-emerald-300/40 text-[11px] font-mono font-semibold uppercase tracking-wider text-emerald-200 shadow-sm">
          <span>Guide</span>
          <span className="text-white/50">·</span>
          <span>{step === 'tap' || step === 'tap_done' ? '1 / 2' : '2 / 2'}</span>
        </span>

        {(step === 'tap' || step === 'swipe') && (
          <button
            type="button"
            data-testid="walkthrough-skip-btn"
            onClick={(e) => {
              e.stopPropagation();
              onSkip();
            }}
            className="pointer-events-auto px-2.5 py-1 rounded-md bg-[#071611]/88 hover:bg-[#113124] border border-white/25 text-white text-xs font-semibold backdrop-blur-sm transition-colors cursor-pointer"
          >
            Skip
          </button>
        )}
      </div>

      {/* Center Animated Interactive Gesture Stage */}
      <div className="flex flex-col items-center justify-center text-center my-auto px-3">
        {step === 'tap' && (
          <>
            <div className="relative w-32 h-32 flex items-center justify-center mb-2">
              {/* Target hotspot & double concentric emerald tap ripples directly beneath the pixel fingertip */}
              <span
                aria-hidden="true"
                className="absolute top-[33%] left-[46%] -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#34d399] shadow-[0_0_12px_rgba(52,211,153,0.9)]"
              />
              <span
                aria-hidden="true"
                className="walkthrough-tap-ripple absolute top-[33%] left-[46%] -ml-7 -mt-7 w-14 h-14 rounded-full border-2 border-[#34d399] bg-[#34d399]/18"
              />
              <span
                aria-hidden="true"
                style={{ animationDelay: '0.18s' }}
                className="walkthrough-tap-ripple absolute top-[33%] left-[46%] -ml-7 -mt-7 w-14 h-14 rounded-full border border-white/80"
              />
              {/* Animated tapping pixelated finger cursor */}
              <div className="relative z-10 translate-x-2.5 translate-y-2">
                <GestureFingerImage className="walkthrough-tap-hand w-20 h-[106px] drop-shadow-[0_0_10px_rgba(255,255,255,0.28)] drop-shadow-[0_12px_18px_rgba(0,0,0,0.62)]" />
              </div>
            </div>

            <div className="px-4 py-2 rounded-xl bg-[#071611]/92 border border-emerald-300/45 shadow-[0_14px_30px_-8px_rgba(0,0,0,0.55)]">
              <p className="font-display text-lg sm:text-xl font-bold tracking-tight text-white uppercase">
                Tap Card to Flip
              </p>
              <p className="text-xs text-emerald-100/90 mt-0.5">
                Tap anywhere on this card now to reveal prep steps
              </p>
            </div>
          </>
        )}

        {step === 'tap_done' && (
          <div className="flex flex-col items-center gap-2.5 px-5 py-4 rounded-2xl bg-[#103828]/95 border border-emerald-300/60 shadow-[0_16px_36px_-10px_rgba(0,0,0,0.55)]">
            <div className="w-11 h-11 rounded-full bg-[#34d399] text-[#071912] flex items-center justify-center shadow-[0_0_24px_rgba(52,211,153,0.65)]">
              <Check className="w-6 h-6 stroke-[2.8]" />
            </div>
            <p className="font-display text-lg font-bold text-white uppercase tracking-tight">
              Nice! Card Flipped
            </p>
          </div>
        )}

        {step === 'swipe' && (
          <>
            <div className="relative w-60 h-28 flex items-center justify-center mb-2">
              {/* Glowing horizontal gesture rail aligned with the pixel fingertip */}
              <div
                aria-hidden="true"
                className="absolute top-[30%] inset-x-6 h-1.5 rounded-full bg-gradient-to-r from-emerald-300/20 via-emerald-300/80 to-emerald-300/20 shadow-[0_0_12px_rgba(52,211,153,0.45)]"
              />

              {/* Pulsing left chevrons */}
              <div
                aria-hidden="true"
                className="walkthrough-chevron-left absolute top-[30%] -translate-y-1/2 left-0 flex items-center text-emerald-300 drop-shadow-[0_0_8px_rgba(52,211,153,0.8)]"
              >
                <ChevronLeft className="w-6 h-6 -mr-3" />
                <ChevronLeft className="w-6 h-6" />
              </div>

              {/* Pulsing right chevrons */}
              <div
                aria-hidden="true"
                className="walkthrough-chevron-right absolute top-[30%] -translate-y-1/2 right-0 flex items-center text-emerald-300 drop-shadow-[0_0_8px_rgba(52,211,153,0.8)]"
              >
                <ChevronRight className="w-6 h-6" />
                <ChevronRight className="w-6 h-6 -ml-3" />
              </div>

              {/* Gliding pixelated finger cursor riding the swipe track */}
              <div className="relative z-10 translate-x-3 translate-y-3">
                <GestureFingerImage className="walkthrough-swipe-hand w-20 h-[106px] drop-shadow-[0_0_10px_rgba(255,255,255,0.28)] drop-shadow-[0_12px_18px_rgba(0,0,0,0.62)]" />
              </div>
            </div>

            <div className="px-4 py-2 rounded-xl bg-[#071611]/92 border border-emerald-300/45 shadow-[0_14px_30px_-8px_rgba(0,0,0,0.55)]">
              <p className="font-display text-lg sm:text-xl font-bold tracking-tight text-white uppercase">
                Swipe Left or Right
              </p>
              <p className="text-xs text-emerald-100/90 mt-0.5">
                Swipe across the card now to switch waste bins
              </p>
            </div>
          </>
        )}

        {step === 'swipe_done' && (
          <div className="flex flex-col items-center gap-2.5 px-5 py-4 rounded-2xl bg-[#103828]/95 border border-emerald-300/60 shadow-[0_16px_36px_-10px_rgba(0,0,0,0.55)]">
            <div className="w-11 h-11 rounded-full bg-[#34d399] text-[#071912] flex items-center justify-center shadow-[0_0_24px_rgba(52,211,153,0.65)]">
              <Check className="w-6 h-6 stroke-[2.8]" />
            </div>
            <p className="font-display text-lg font-bold text-white uppercase tracking-tight">
              Awesome! You&apos;re Ready
            </p>
          </div>
        )}
      </div>

      {/* Bottom Interactive Prompt */}
      <div className="min-h-[26px] flex items-center justify-center">
        {(step === 'tap' || step === 'swipe') && (
          <span className="px-3 py-1 rounded-md bg-[#071611]/92 border border-white/15 text-[11px] font-medium text-emerald-100/95 tracking-wide shadow-sm">
            {step === 'tap' ? 'Tap the flashcard to try it →' : '← Swipe horizontally to try it →'}
          </span>
        )}
      </div>
    </div>
  );
}
