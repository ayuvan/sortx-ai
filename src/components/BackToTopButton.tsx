import { useEffect, useRef, useState, type RefObject } from 'react';
import { ArrowUp } from 'lucide-react';
import { shouldShowLabBackToTop } from '../utils/warningToastQueue';

interface BackToTopButtonProps {
  /** Optional root container ref so inner scroll containers work seamlessly alongside window scroll. */
  containerRef?: RefObject<HTMLElement | null>;
  /** Hide temporarily when a modal or guided tour overlay is active. */
  suppressed?: boolean;
}

function getActiveScrollTarget(container: HTMLElement | null): HTMLElement | Window {
  if (
    container &&
    container.scrollHeight > container.clientHeight + 2 &&
    ['auto', 'scroll', 'overlay'].includes(window.getComputedStyle(container).overflowY)
  ) {
    return container;
  }
  return window;
}

function readScrollMetrics(target: HTMLElement | Window): { scrollTop: number; maxScroll: number } {
  if (target instanceof Window) {
    const scrollTop = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    return { scrollTop, maxScroll };
  }
  return {
    scrollTop: Math.max(0, target.scrollTop),
    maxScroll: Math.max(0, target.scrollHeight - target.clientHeight),
  };
}

export function BackToTopButton({ containerRef, suppressed = false }: BackToTopButtonProps) {
  const [showBackToTop, setShowBackToTop] = useState(false);
  const activeTargetRef = useRef<HTMLElement | Window | null>(null);
  const lastScrollTopRef = useRef<number>(0);

  useEffect(() => {
    const container = containerRef?.current ?? null;
    const initialTarget = getActiveScrollTarget(container);
    activeTargetRef.current = initialTarget;
    lastScrollTopRef.current = readScrollMetrics(initialTarget).scrollTop;

    const handleScroll = () => {
      const currentContainer = containerRef?.current ?? null;
      const target = getActiveScrollTarget(currentContainer);
      activeTargetRef.current = target;
      const { scrollTop, maxScroll } = readScrollMetrics(target);
      const prevY = lastScrollTopRef.current;
      lastScrollTopRef.current = scrollTop;
      setShowBackToTop((prev) => shouldShowLabBackToTop(scrollTop, prevY, maxScroll, prev));
    };

    handleScroll();

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });
    container?.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      container?.removeEventListener('scroll', handleScroll);
    };
  }, [containerRef]);

  const handleBackToTop = () => {
    setShowBackToTop(false);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = reduced ? 'auto' : 'smooth';
    const container = containerRef?.current ?? null;
    const target = activeTargetRef.current ?? getActiveScrollTarget(container);

    if (target instanceof Window) {
      window.scrollTo({ top: 0, behavior });
    } else {
      target.scrollTo({ top: 0, behavior });
      if (window.scrollY > 0) {
        window.scrollTo({ top: 0, behavior });
      }
    }
  };

  const visible = showBackToTop && !suppressed;

  return (
    <button
      type="button"
      data-testid="back-to-top-btn"
      aria-label="Back to top"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      onClick={handleBackToTop}
      className={`fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] sm:bottom-[max(1.75rem,env(safe-area-inset-bottom))] sm:right-[max(1.75rem,env(safe-area-inset-right))] z-40 inline-flex items-center justify-center gap-1.5 h-11 min-w-[44px] px-3.5 sm:px-4 rounded-full bg-[var(--color-ink)] text-white text-xs sm:text-sm font-semibold border border-white/20 backdrop-blur-md shadow-[0_14px_32px_-8px_rgba(18,32,25,0.52)] hover:bg-[var(--color-wet)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-wet)] focus-visible:ring-offset-2 transition-all duration-200 cursor-pointer ${
        visible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-3 pointer-events-none'
      }`}
    >
      <ArrowUp className="w-4 h-4 shrink-0" />
      <span className="hidden sm:inline">Top</span>
    </button>
  );
}
