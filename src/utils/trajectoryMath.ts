export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Evaluates a quadratic Bezier parabolic throw trajectory from start -> control -> end.
 * Clamps normalized progress t to [0, 1].
 */
export function computeThrowPosition(
  rawT: number,
  start: Vec3,
  peak: Vec3,
  end: Vec3
): Vec3 {
  const t = Math.max(0, Math.min(1, rawT));
  const inv = 1 - t;
  return {
    x: inv * inv * start.x + 2 * inv * t * peak.x + t * t * end.x,
    y: inv * inv * start.y + 2 * inv * t * peak.y + t * t * end.y,
    z: inv * inv * start.z + 2 * inv * t * peak.z + t * t * end.z,
  };
}

/**
 * Smooth ease-in-out curve for the optical lid swing animation.
 */
export function computeLidAngle(phase: 'closed' | 'opening' | 'open' | 'closing', localT: number): number {
  const maxOpenAngle = 1.18; // radians (~67 deg)
  const t = Math.max(0, Math.min(1, localT));
  if (phase === 'closed') return 0;
  if (phase === 'open') return maxOpenAngle;
  if (phase === 'opening') {
    // Crisp springy ease-out
    const eased = 1 - Math.pow(1 - t, 3);
    const overshoot = Math.sin(t * Math.PI) * 0.08 * t;
    return Math.min(maxOpenAngle * 1.06, eased * maxOpenAngle + overshoot);
  }
  // Smooth ease-in-out closing
  const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  return maxOpenAngle * (1 - eased);
}

/**
 * Exponential damping factor independent of frame rate.
 */
export function dampFactor(lambda: number, dt: number): number {
  return 1 - Math.exp(-lambda * Math.max(0, dt));
}

export type PaceMode = 'normal' | 'auto';

/**
 * Computes the live sorting animation speed multiplier:
 * - Always slows down substantially (0.46x) when the active item carries a disposal warning
 * - In 'normal' mode: constant 1.0x so every non-warning item takes equal time
 * - In 'auto' mode: starts slow (0.58x) and gradually speeds up (up to 2.15x) as consecutive items sort
 */
export function computeSortingSpeedMultiplier(
  rampStreak: number,
  hasWarning: boolean,
  paceMode: PaceMode = 'auto'
): number {
  if (hasWarning) return 0.46;
  if (paceMode === 'normal') return 1.0;
  return Number(Math.min(2.15, 0.58 + Math.max(0, rampStreak) * 0.22).toFixed(3));
}

/**
 * Smoothly moves current wind speed toward target wind speed at a bounded rate
 * so wind increases/decreases gradually and never jumps discretely.
 */
export function stepGradualWind(
  currentWind: number,
  targetWind: number,
  dt: number,
  ratePerSec = 0.14
): number {
  const maxStep = Math.max(0, ratePerSec) * Math.max(0, dt);
  const diff = targetWind - currentWind;
  if (Math.abs(diff) <= maxStep) return targetWind;
  return currentWind + Math.sign(diff) * maxStep;
}

/**
 * Evaluates a cannon-style FOV recoil delta (degrees) over normalized time [0, 1].
 * Quickly punches inward (negative FOV = zoom in), rebounds outward (positive FOV = zoom out),
 * and settles smoothly back to 0.
 */
export function computeCannonRecoilFovOffset(rawT: number): number {
  const t = Math.max(0, Math.min(1, rawT));
  if (t <= 0 || t >= 1) return 0;
  return -Math.sin(Math.pow(t, 0.72) * Math.PI * 2.35) * Math.exp(-t * 2.6) * 9.5;
}

/**
 * Evaluates a crisp damped camera kick offset along the launch axis over normalized time [0, 1].
 */
export function computeCannonKickOffset(rawT: number): number {
  const t = Math.max(0, Math.min(1, rawT));
  if (t <= 0 || t >= 1) return 0;
  return Math.sin(t * Math.PI * 2.5) * Math.exp(-t * 4.2) * 0.28;
}

export type SakuraTourView = 'pathway' | 'hilltop' | 'lantern';
export type VoxelTourView = 'walk' | 'orbit';

export interface IdleTourState {
  theme: 'sakura' | 'voxel';
  view: SakuraTourView | VoxelTourView;
  isNight: boolean;
  localElapsed: number;
  stepIndex: number;
  stepDuration: number;
  label: string;
}

const SAKURA_VIEW_ORDER: SakuraTourView[] = ['pathway', 'hilltop', 'lantern'];
const SAKURA_VIEW_LABELS: Record<SakuraTourView, string> = {
  pathway: 'Pathway',
  hilltop: 'Hilltop',
  lantern: 'Lantern',
};

/**
 * Computes the idle showcase camera tour state for the 3D garden backgrounds:
 * - Sakura: Day (Pathway -> Hilltop -> Lantern, 2.5s each), then Night (same cycle), repeating.
 * - Voxel: Walk -> Orbit -> Walk (6s each), repeating.
 */
export function getIdleTourState(
  theme: 'sakura' | 'voxel',
  idleElapsed: number
): IdleTourState {
  const safeElapsed = Math.max(0, idleElapsed);
  if (theme === 'sakura') {
    const stepDuration = 2.5;
    const stepIndex = Math.floor(safeElapsed / stepDuration);
    const view = SAKURA_VIEW_ORDER[stepIndex % SAKURA_VIEW_ORDER.length];
    const isNight = Math.floor(stepIndex / SAKURA_VIEW_ORDER.length) % 2 === 1;
    const modeLabel = isNight ? 'Night' : 'Day';
    return {
      theme,
      view,
      isNight,
      localElapsed: safeElapsed - stepIndex * stepDuration,
      stepIndex,
      stepDuration,
      label: `${modeLabel} · ${SAKURA_VIEW_LABELS[view]}`,
    };
  }

  const stepDuration = 6.0;
  const stepIndex = Math.floor(safeElapsed / stepDuration);
  const view: VoxelTourView = stepIndex % 2 === 0 ? 'walk' : 'orbit';
  return {
    theme,
    view,
    isNight: false,
    localElapsed: safeElapsed - stepIndex * stepDuration,
    stepIndex,
    stepDuration,
    label: view === 'walk' ? 'Walk View' : 'Orbit View',
  };
}
