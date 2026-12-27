export const SORTX_INTRO_SEEN_KEY = 'sortx_ai_intro_seen_v1';

export const SORTX_INTRO_CAPTION =
  'AI-powered 4-bin waste sorting and real-time environmental impact insights.';

export const TYPEWRITER_CHAR_MS = 38;
export const CURSOR_BLINK_AFTER_TYPE_MS = 2200;
export const AUTO_SORT_AFTER_CURSOR_MS = 550;

export type IntroVisitMode = 'full' | 'repeat';

export interface StorageReadLike {
  getItem(key: string): string | null;
}

/**
 * Determines whether the SortX AI page should wait for manual "Sort Now"/scroll
 * ('full' mode: redirected from landing page OR very first visit) or automatically
 * trigger "Sort Now" after the welcome intro ('repeat' mode: subsequent visits).
 */
export function resolveIntroVisitMode(
  fromLanding: boolean,
  storage?: StorageReadLike | null
): IntroVisitMode {
  if (fromLanding) return 'full';
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null;
    if (!store) return 'full';
    return store.getItem(SORTX_INTRO_SEEN_KEY) === '1' ? 'repeat' : 'full';
  } catch {
    return 'full';
  }
}

export function markIntroSeen(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SORTX_INTRO_SEEN_KEY, '1');
  } catch {
    // Ignore storage quota/privacy restrictions
  }
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function rangeProgress(progress: number, start: number, end: number): number {
  if (end <= start) return progress >= end ? 1 : 0;
  return clamp01((progress - start) / (end - start));
}

export interface IntroScrollChoreography {
  /** Normalized scroll progress across the sticky intro track (0..1). */
  progress: number;
  /** 0..1 progress of Welcome overlay fading out & title flying to top-left corner. */
  welcomeExit: number;
  /** Opacity of DotField welcome background (1 -> 0 over p = 0..0.28). */
  welcomeBgOpacity: number;
  /** Opacity of caption and Sort Now button (1 -> 0 over p = 0..0.20). */
  welcomeControlsOpacity: number;
  /** Vertical drift (px) for caption and Sort Now button as they exit. */
  welcomeControlsShiftY: number;
  /** 0..1 progress of the morphing title moving & shrinking into header top-left. */
  titleMorph: number;
  /** 0..1 progress of transitioning full-screen 3D stage -> elevated theater screen. */
  theaterProgress: number;
  /** Header bar chrome opacity (fades in smoothly during theater settle). */
  headerChromeOpacity: number;
  /** Header nav & right controls opacity (hidden during welcome/full-screen hold). */
  headerControlsOpacity: number;
  /** Whether the 3D stage overlays (badges/4-bin counters) should be visible. */
  stageOverlayOpacity: number;
  /** Whether the welcome DotField layer still intercepts pointer events. */
  welcomeInteractive: boolean;
  /** Whether the main header SORTX text can take over seamlessly (p >= 0.30). */
  headerLogoSettled: boolean;
  /** Whether the user has finished the intro transition into the theater/search workspace. */
  inWorkspace: boolean;
}

/**
 * Pure scroll choreography curve for the 250vh sticky welcome -> full-screen 3D -> theater track.
 * - p = 0.00..0.28: Welcome morphs out; glitching SORTX shrinks & moves to upper-left corner.
 * - p = 0.28..0.64: Full-screen 3D stage holds steady for 1–2 scroll steps (wheel zoom disabled).
 * - p = 0.64..1.00: Full-screen 3D stage transitions up into theater screen; header & search rise.
 */
export function computeIntroScrollChoreography(rawProgress: number): IntroScrollChoreography {
  const progress = clamp01(rawProgress);

  const welcomeExit = easeInOutCubic(rangeProgress(progress, 0.0, 0.28));
  const welcomeBgOpacity = 1 - easeOutCubic(rangeProgress(progress, 0.02, 0.28));

  const controlsExit = easeOutCubic(rangeProgress(progress, 0.0, 0.18));
  const welcomeControlsOpacity = 1 - controlsExit;
  const welcomeControlsShiftY = -28 * controlsExit;

  const titleMorph = easeInOutCubic(rangeProgress(progress, 0.0, 0.28));
  const theaterProgress = easeInOutCubic(rangeProgress(progress, 0.64, 1.0));

  const headerChromeOpacity = easeOutCubic(rangeProgress(progress, 0.72, 0.96));
  const headerControlsOpacity = easeOutCubic(rangeProgress(progress, 0.76, 1.0));
  const stageOverlayOpacity = easeOutCubic(rangeProgress(progress, 0.34, 0.56));

  return {
    progress,
    welcomeExit,
    welcomeBgOpacity,
    welcomeControlsOpacity,
    welcomeControlsShiftY,
    titleMorph,
    theaterProgress,
    headerChromeOpacity,
    headerControlsOpacity,
    stageOverlayOpacity,
    welcomeInteractive: progress < 0.16,
    headerLogoSettled: progress >= 0.28,
    inWorkspace: progress >= 0.92,
  };
}
