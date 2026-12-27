import { ArrowLeft, Compass } from 'lucide-react';
import { formatInvalidRouteLabel } from '../utils/appRoutes';
import { SortxLogo } from './SortxLogo';

interface NotFoundPageProps {
  onGoHome: () => void;
  onOpenAiLab: () => void;
}

export function NotFoundPage({ onGoHome, onOpenAiLab }: NotFoundPageProps) {
  const invalidRoute =
    typeof window !== 'undefined'
      ? formatInvalidRouteLabel(window.location.pathname, window.location.hash)
      : '/unknown';

  return (
    <div
      data-testid="not-found-page"
      className="relative min-h-screen w-full overflow-hidden flex items-center justify-center px-4 py-12 bg-[#09100d]"
    >
      {/* Animated repeating pixel-404 background adapted from error 404.jsx */}
      <div className="sortx-404-pattern" aria-hidden="true" />

      {/* Centered glossy frosted-glass eco-tech message card */}
      <main className="relative z-10 w-full max-w-lg overflow-hidden rounded-3xl border border-white/25 bg-gradient-to-br from-white/[0.09] via-[#0e221a]/24 to-[#06110c]/34 backdrop-blur-[9px] backdrop-saturate-150 p-7 sm:p-10 text-center shadow-[0_28px_80px_rgba(0,0,0,0.58),0_0_48px_rgba(78,196,141,0.2),inset_0_1px_1px_rgba(255,255,255,0.42),inset_0_-1px_0_rgba(78,196,141,0.22)]">
        {/* Glossy upper specular sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-b from-white/[0.14] via-white/[0.03] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-16 h-56 w-80 -rotate-12 rounded-full bg-white/[0.12] blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent"
        />

        <div className="relative z-10">
          <div className="flex justify-center mb-3.5">
            <SortxLogo size={42} className="drop-shadow-[0_8px_20px_rgba(0,0,0,0.45)]" />
          </div>
          <p className="font-mono text-xs font-semibold tracking-wider text-[#7ef0bb] tabular-nums drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
            Error 404
          </p>

          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white mt-2 [text-wrap:balance] drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]">
            404 Not Found
          </h1>

          <p className="text-sm sm:text-[15px] text-[#e2f2ea] leading-relaxed mt-3 [text-wrap:balance] drop-shadow-[0_1px_6px_rgba(0,0,0,0.6)]">
            The page you are looking for does not exist or may have been moved. Return to the
            SortX homepage or jump straight into the waste sorting guide.
          </p>

          <p className="mt-4 font-mono text-xs text-[#b5d2c4] break-all drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
            Requested route: <span className="text-white">{invalidRoute}</span>
          </p>

          <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <button
              type="button"
              onClick={onGoHome}
              data-testid="not-found-home-btn"
              className="px-5 py-2.5 text-sm font-semibold rounded-xl bg-[#3ba976]/95 hover:bg-[#4ec48d] text-[#06120c] transition-colors shadow-[0_8px_24px_rgba(59,169,118,0.28),inset_0_1px_0_rgba(255,255,255,0.35)] inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Home</span>
            </button>

            <button
              type="button"
              onClick={onOpenAiLab}
              data-testid="not-found-ai-btn"
              className="px-5 py-2.5 text-sm font-medium rounded-xl border border-white/25 bg-white/10 hover:bg-white/15 hover:border-[#6de0aa]/70 hover:text-white text-[#eef8f3] backdrop-blur-sm transition-colors shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Compass className="w-4 h-4 text-[#7ef0bb]" />
              <span>Open SortX AI</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
