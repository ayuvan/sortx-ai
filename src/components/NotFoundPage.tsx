import { ArrowLeft, Compass } from 'lucide-react';
import { formatInvalidRouteLabel } from '../utils/appRoutes';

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

      {/* Centered dark emerald eco-tech message card */}
      <main className="relative z-10 w-full max-w-lg rounded-2xl border border-[#4ec48d]/35 bg-[#0b1511]/90 backdrop-blur-md p-7 sm:p-10 text-center shadow-[0_28px_72px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(167,243,208,0.12)]">
        <p className="font-mono text-xs font-semibold tracking-wider text-[#6de0aa] tabular-nums">
          Error 404
        </p>

        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white mt-2 [text-wrap:balance]">
          404 Not Found
        </h1>

        <p className="text-sm sm:text-[15px] text-[#c7d9d0] leading-relaxed mt-3 [text-wrap:balance]">
          The page you are looking for does not exist or may have been moved. Return to the
          SortX homepage or jump straight into the waste sorting guide.
        </p>

        <p className="mt-4 font-mono text-xs text-[#8aa698] break-all">
          Requested route: <span className="text-[#dcebe4]">{invalidRoute}</span>
        </p>

        <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
          <button
            type="button"
            onClick={onGoHome}
            data-testid="not-found-home-btn"
            className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#3ba976] hover:bg-[#4ec48d] text-[#07130d] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>

          <button
            type="button"
            onClick={onOpenAiLab}
            data-testid="not-found-ai-btn"
            className="px-5 py-2.5 text-sm font-medium rounded-lg border border-[#355547] bg-[#11201a] hover:border-[#5cd69d] hover:text-white text-[#d4e6dd] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Compass className="w-4 h-4 text-[#6de0aa]" />
            <span>Open SortX AI</span>
          </button>
        </div>
      </main>
    </div>
  );
}
