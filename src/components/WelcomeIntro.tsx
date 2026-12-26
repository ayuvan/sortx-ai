import { useCallback, useEffect, useRef, useState } from 'react';

export type WelcomePhase = 'backdrop' | 'brand' | 'quote' | 'exiting' | 'done';

const WELCOME_QUOTES = [
  '“Welcome to a cleaner tomorrow — every thoughtful sort restores the earth.”',
  '“Welcome. Small daily habits turn today’s waste into tomorrow’s renewal.”',
  '“Welcome to circular living — where clarity keeps every stream pure.”',
] as const;

export const WELCOME_TIMINGS = {
  brandAtMs: 260,
  quoteAtMs: 820,
  exitAtMs: 2350,
  completeAtMs: 3500,
} as const;

interface WelcomeIntroProps {
  onStartReveal: () => void;
  onComplete: () => void;
}

function DataDynamosMark() {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="w-11 h-11 sm:w-12 sm:h-12"
    >
      <defs>
        <linearGradient id="dd-ring-grad" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ecfdf5" />
          <stop offset="55%" stopColor="#86efac" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
        <linearGradient id="dd-leaf-grad" x1="18" y1="46" x2="46" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a7f3d0" />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
      </defs>

      {/* Outer circular recovery orbit */}
      <circle
        cx="32"
        cy="32"
        r="24"
        stroke="url(#dd-ring-grad)"
        strokeWidth="2.75"
        strokeLinecap="round"
        strokeDasharray="118 34"
        transform="rotate(-48 32 32)"
      />

      {/* Orbital precision dot */}
      <circle cx="51" cy="18" r="3" fill="#ecfdf5" />

      {/* Inner twin-stream leaf emblem */}
      <path
        d="M21 41C21 28.5 29.5 20.5 42.5 20.5C42.5 33.5 34.5 42 21.5 42"
        stroke="url(#dd-leaf-grad)"
        strokeWidth="2.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M21.5 41.5L36.5 26.5"
        stroke="url(#dd-leaf-grad)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function WelcomeIntro({ onStartReveal, onComplete }: WelcomeIntroProps) {
  const [phase, setPhase] = useState<WelcomePhase>('backdrop');
  const [quote] = useState<string>(() => {
    const idx = Math.floor(Math.random() * WELCOME_QUOTES.length);
    return WELCOME_QUOTES[idx];
  });

  const exitedRef = useRef(false);
  const completedRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const onStartRevealRef = useRef(onStartReveal);
  const onCompleteRef = useRef(onComplete);
  onStartRevealRef.current = onStartReveal;
  onCompleteRef.current = onComplete;

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const triggerExit = useCallback(() => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    clearAllTimers();
    setPhase('exiting');
    onStartRevealRef.current();

    const exitDuration = WELCOME_TIMINGS.completeAtMs - WELCOME_TIMINGS.exitAtMs;
    const doneTimer = window.setTimeout(() => {
      if (completedRef.current) return;
      completedRef.current = true;
      setPhase('done');
      onCompleteRef.current();
    }, exitDuration);
    timersRef.current.push(doneTimer);
  }, [clearAllTimers]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const brandDelay = WELCOME_TIMINGS.brandAtMs;
    const quoteDelay = WELCOME_TIMINGS.quoteAtMs - WELCOME_TIMINGS.brandAtMs;
    const exitDelay = WELCOME_TIMINGS.exitAtMs - WELCOME_TIMINGS.quoteAtMs;

    const brandTimer = window.setTimeout(() => {
      if (exitedRef.current) return;
      setPhase('brand');
      const quoteTimer = window.setTimeout(() => {
        if (exitedRef.current) return;
        setPhase('quote');
        const exitTimer = window.setTimeout(triggerExit, exitDelay);
        timersRef.current.push(exitTimer);
      }, quoteDelay);
      timersRef.current.push(quoteTimer);
    }, brandDelay);
    timersRef.current.push(brandTimer);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        triggerExit();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      clearAllTimers();
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [clearAllTimers, triggerExit]);

  useEffect(() => {
    if (phase === 'exiting' || phase === 'done') {
      document.body.style.overflow = '';
    }
  }, [phase]);

  if (phase === 'done') return null;

  const showBrand = phase === 'brand' || phase === 'quote' || phase === 'exiting';
  const showQuote = phase === 'quote' || phase === 'exiting';
  const isExiting = phase === 'exiting';

  return (
    <div
      data-testid="welcome-intro"
      data-phase={phase}
      aria-label="Welcome to Data Dynamos"
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden select-none transition-[opacity,transform,scale] duration-[1150ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isExiting
          ? 'opacity-0 scale-[1.03] pointer-events-none'
          : 'opacity-100 scale-100 pointer-events-auto'
      }`}
    >
      {/* Moving glossy royal green gradient base */}
      <div className="royal-green-surface absolute inset-0" />

      {/* Luminous drifting emerald ambient orbs */}
      <div
        aria-hidden="true"
        className="royal-orb-primary pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[78vw] max-w-[920px] aspect-square rounded-full blur-3xl"
      />
      <div
        aria-hidden="true"
        className="royal-orb-secondary pointer-events-none absolute -bottom-32 -right-24 w-[62vw] max-w-[720px] aspect-square rounded-full blur-3xl"
      />

      {/* Sweeping glossy glass sheen highlight */}
      <div
        aria-hidden="true"
        className="royal-gloss-sheen pointer-events-none absolute -inset-y-1/2 -left-1/4 w-[150%]"
      />

      {/* Subtle lacquered glass top rim + deep vignette for royal depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_32%,rgba(1,16,10,0.52)_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-200/35 to-transparent"
      />

      {/* Centered Brand Lockup & Welcome Quote */}
      <div className="relative z-10 flex flex-col items-center text-center px-6 sm:px-10 max-w-2xl">
        {/* Glossy emerald emblem container */}
        <div
          className={`mb-5 sm:mb-6 flex items-center justify-center w-20 h-20 sm:w-22 sm:h-22 rounded-[26px] border border-emerald-200/30 bg-white/[0.08] backdrop-blur-md shadow-[0_24px_60px_-14px_rgba(0,0,0,0.55),inset_0_1px_1px_rgba(255,255,255,0.38)] transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            showBrand
              ? 'opacity-100 scale-100 translate-y-0'
              : 'opacity-0 scale-85 translate-y-4'
          }`}
        >
          <DataDynamosMark />
        </div>

        {/* Company Name */}
        <h1
          data-testid="welcome-brand-name"
          className={`font-display text-[clamp(2.25rem,6vw,4rem)] font-bold tracking-[-0.035em] leading-[1.06] text-[#f4fbf7] drop-shadow-[0_6px_28px_rgba(2,26,16,0.45)] transition-all duration-700 delay-100 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            showBrand
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-5'
          }`}
        >
          Data Dynamos
        </h1>

        {/* Subtle Brand Descriptor */}
        <p
          className={`mt-2.5 flex flex-col sm:flex-row sm:items-center sm:gap-2 font-mono text-[10px] sm:text-xs uppercase tracking-[0.2em] sm:tracking-[0.24em] text-emerald-100/78 transition-all duration-700 delay-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            showBrand
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-3'
          }`}
        >
          <span className="whitespace-nowrap">Intelligent Waste Segregation</span>
          <span aria-hidden="true" className="hidden sm:inline text-emerald-200/55">
            ·
          </span>
          <span className="whitespace-nowrap mt-1 sm:mt-0 text-emerald-200/90">
            SORTX
          </span>
        </p>

        {/* Fine expanding hairline divider */}
        <div
          aria-hidden="true"
          className={`my-6 sm:my-7 h-px bg-gradient-to-r from-transparent via-emerald-100/50 to-transparent transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            showQuote ? 'w-28 sm:w-36 opacity-100' : 'w-0 opacity-0'
          }`}
        />

        {/* Welcome Quote */}
        <p
          data-testid="welcome-quote"
          className={`font-display text-base sm:text-xl font-medium italic leading-relaxed text-[#e8f7ef]/95 max-w-[34ch] sm:max-w-[44ch] drop-shadow-[0_2px_16px_rgba(2,24,15,0.4)] transition-all duration-700 delay-75 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            showQuote
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-3'
          }`}
        >
          {quote}
        </p>
      </div>
    </div>
  );
}
