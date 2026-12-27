import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import {
  WARNING_TOAST_EXIT_MS,
  WARNING_TOAST_VISIBLE_MS,
  type SpecialWasteWarningToast,
} from '../utils/warningToastQueue';

interface SpecialWasteToastProps {
  toast: SpecialWasteWarningToast | null;
  queuedCount: number;
  onDismissComplete: () => void;
}

export function SpecialWasteToast({
  toast,
  queuedCount,
  onDismissComplete,
}: SpecialWasteToastProps) {
  const [exiting, setExiting] = useState(false);
  const dismissTimerRef = useRef<number | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const onDismissCompleteRef = useRef(onDismissComplete);
  onDismissCompleteRef.current = onDismissComplete;

  const clearTimers = () => {
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
  };

  const triggerExit = () => {
    clearTimers();
    setExiting(true);
    exitTimerRef.current = window.setTimeout(() => {
      exitTimerRef.current = null;
      onDismissCompleteRef.current();
    }, WARNING_TOAST_EXIT_MS);
  };

  useEffect(() => {
    clearTimers();
    setExiting(false);

    if (!toast) return;

    dismissTimerRef.current = window.setTimeout(() => {
      dismissTimerRef.current = null;
      setExiting(true);
      exitTimerRef.current = window.setTimeout(() => {
        exitTimerRef.current = null;
        onDismissCompleteRef.current();
      }, WARNING_TOAST_EXIT_MS);
    }, WARNING_TOAST_VISIBLE_MS);

    return clearTimers;
  }, [toast?.id]);

  if (!toast) return null;

  return (
    <div
      className="fixed top-[calc(env(safe-area-inset-top)+126px)] sm:top-[calc(env(safe-area-inset-top)+72px)] left-1/2 -translate-x-1/2 z-50 w-[min(92vw,440px)] pointer-events-none"
      aria-live="polite"
      aria-atomic="true"
    >
      <div
        key={toast.id}
        role="status"
        data-testid="special-waste-toast"
        data-toast-item={toast.itemName}
        data-toast-queued={queuedCount}
        className={`pointer-events-auto relative overflow-hidden rounded-xl border border-amber-400/50 bg-[#0d1914]/94 backdrop-blur-xl px-4 py-3 text-[#f5f3ea] shadow-[0_18px_46px_-8px_rgba(0,0,0,0.62),0_0_0_1px_rgba(245,158,11,0.14),inset_0_1px_0_rgba(253,230,138,0.18)] ${
          exiting ? 'sortx-toast-exit' : 'sortx-toast-enter'
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className="w-8 h-8 rounded-lg bg-amber-400/18 border border-amber-400/45 flex items-center justify-center shrink-0 mt-0.5"
            aria-hidden="true"
          >
            <AlertTriangle className="w-4 h-4 text-amber-300" />
          </div>

          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                Special Handling
              </span>
              {queuedCount > 0 && (
                <span
                  data-testid="special-waste-toast-queued"
                  className="text-[10px] font-mono font-medium text-amber-200/85 tabular-nums"
                >
                  +{queuedCount} queued
                </span>
              )}
            </div>
            <p className="text-sm font-bold text-white leading-snug truncate">
              {toast.itemName}
            </p>
            <p className="text-xs text-[#d2dfd7] leading-relaxed">
              {toast.message}
            </p>
          </div>

          <button
            type="button"
            onClick={triggerExit}
            data-testid="special-waste-toast-close"
            aria-label={`Dismiss warning for ${toast.itemName}`}
            className="p-1 rounded-md text-[#9bb3a6] hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Subtle amber countdown progress bar synced to WARNING_TOAST_VISIBLE_MS */}
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/8 overflow-hidden"
        >
          <div
            className="h-full bg-gradient-to-r from-amber-400/85 via-yellow-300/90 to-emerald-300/80 origin-left sortx-toast-progress"
            style={{ animationDuration: `${WARNING_TOAST_VISIBLE_MS}ms` }}
          />
        </div>
      </div>
    </div>
  );
}
