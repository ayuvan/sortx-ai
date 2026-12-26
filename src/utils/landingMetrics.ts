export interface ImpactMetricInput {
  landfillDays: number;
  recoveryDays: number;
  co2SavedKgPerKg: number;
}

export interface ImpactBarMetrics {
  /** Normalized visual percentage (14–100) representing landfill persistence on a log scale. */
  landfillBarPct: number;
  /** Normalized visual percentage (6–32) representing closed-loop recovery turnaround on the same log scale. */
  recoveryBarPct: number;
  /** Normalized visual percentage (10–100) representing CO₂e avoided relative to the highest saver. */
  co2BarPct: number;
}

/**
 * Computes a clamped [0, 1] viewport scroll progress fraction.
 */
export function computeScrollProgress(
  scrollY: number,
  scrollHeight: number,
  innerHeight: number
): number {
  const maxScroll = scrollHeight - innerHeight;
  if (!Number.isFinite(scrollY) || !Number.isFinite(maxScroll) || maxScroll <= 0) {
    return 0;
  }
  return Math.min(1, Math.max(0, scrollY / maxScroll));
}

/**
 * Computes logarithmic timeline comparison bar widths and linear CO₂e comparison widths
 * so multi-century landfill persistence (e.g., 450 years) and multi-week recovery (e.g., 6 weeks)
 * read with clear, honest visual contrast inside slim editorial bars.
 */
export function computeImpactBarMetrics(
  rows: readonly ImpactMetricInput[]
): ImpactBarMetrics[] {
  if (rows.length === 0) return [];

  const maxLogDays = Math.max(
    1,
    ...rows.map((row) => Math.log10(Math.max(1, row.landfillDays) + 1))
  );
  const maxCo2 = Math.max(
    0.01,
    ...rows.map((row) => Math.max(0, row.co2SavedKgPerKg))
  );

  return rows.map((row) => {
    const landfillLog = Math.log10(Math.max(1, row.landfillDays) + 1);
    const recoveryLog = Math.log10(Math.max(1, row.recoveryDays) + 1);

    const landfillBarPct = Math.round(
      Math.min(100, Math.max(18, (landfillLog / maxLogDays) * 100))
    );
    const recoveryBarPct = Math.round(
      Math.min(
        Math.max(8, landfillBarPct - 10),
        Math.max(8, (recoveryLog / maxLogDays) * 100)
      )
    );
    const co2BarPct = Math.round(
      Math.min(100, Math.max(10, (Math.max(0, row.co2SavedKgPerKg) / maxCo2) * 100))
    );

    return {
      landfillBarPct,
      recoveryBarPct,
      co2BarPct,
    };
  });
}
