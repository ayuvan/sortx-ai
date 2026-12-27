import {
  calculateItemImpact,
  EPA_EQUIVALENCY_FACTORS,
  type ComputedItemImpact,
} from '../data/impactFactors';
import type { MaterialStream, WasteCategory, WasteItem } from '../data/wasteCatalog';

export interface MetricEstimate {
  /** Sum of modeled estimates across items with a documented factor, or null if unavailable. */
  value: number | null;
  /** Number of sorted items that had a documented factor for this metric. */
  modeledCount: number;
  /** Number of sorted items lacking a reliable documented factor for this metric. */
  unavailableCount: number;
}

export interface StreamBreakdown {
  stream: MaterialStream;
  category: WasteCategory;
  count: number;
  weightGrams: number;
  /** Estimated CO2e avoided for items in this stream with documented factors, or null if unavailable. */
  co2AvoidedKg: number | null;
  co2ModeledCount: number;
}

export interface ItemImpactEntry {
  item: WasteItem;
  impact: ComputedItemImpact;
}

export interface ImpactSummary {
  /** Exact recorded count of sorted items in the session. */
  totalItems: number;
  dryCount: number;
  wetCount: number;
  sanitaryCount: number;
  specialCount: number;
  /** Estimated total segregated mass based on typical single-item reference weights (or user-provided weights). */
  totalWeightGrams: number;
  dryWeightGrams: number;
  wetWeightGrams: number;
  sanitaryWeightGrams: number;
  specialWeightGrams: number;
  drySharePercent: number;
  wetSharePercent: number;
  sanitarySharePercent: number;
  specialSharePercent: number;

  /** Separate modeled environmental metrics (null when no reliable documented factor exists for sorted items). */
  co2AvoidedKg: MetricEstimate;
  energySavedKwh: MetricEstimate;
  waterSavedLiters: MetricEstimate;
  compostYieldGrams: MetricEstimate;
  methanePreventedGrams: MetricEstimate;

  /** Illustrative EPA equivalency comparisons (null when underlying metric is unavailable). */
  kmDrivingAvoided: number | null;
  smartphoneChargesEquivalent: number | null;

  /** Stream-level breakdown sorted by estimated weight descending. */
  streams: StreamBreakdown[];
  /** Per-item computed scientific estimates in input order. */
  itemImpacts: ItemImpactEntry[];
}

export interface QuizScore {
  attempted: number;
  correct: number;
  accuracyPercent: number;
}

export function calculateImpactSummary(items: WasteItem[]): ImpactSummary {
  let dryCount = 0;
  let wetCount = 0;
  let sanitaryCount = 0;
  let specialCount = 0;
  let dryWeightGrams = 0;
  let wetWeightGrams = 0;
  let sanitaryWeightGrams = 0;
  let specialWeightGrams = 0;

  let co2Sum = 0;
  let co2Modeled = 0;
  let energySum = 0;
  let energyModeled = 0;
  let waterSum = 0;
  let waterModeled = 0;
  let compostSum = 0;
  let compostModeled = 0;
  let methaneSum = 0;
  let methaneModeled = 0;

  const streamMap = new Map<
    MaterialStream,
    {
      stream: MaterialStream;
      category: WasteCategory;
      count: number;
      weightGrams: number;
      co2Sum: number;
      co2ModeledCount: number;
    }
  >();

  const itemImpacts: ItemImpactEntry[] = [];

  for (const item of items) {
    const safeWeight = Number.isFinite(item.weightGrams) && item.weightGrams > 0 ? item.weightGrams : 0;

    if (item.category === 'dry') {
      dryCount += 1;
      dryWeightGrams += safeWeight;
    } else if (item.category === 'wet') {
      wetCount += 1;
      wetWeightGrams += safeWeight;
    } else if (item.category === 'sanitary') {
      sanitaryCount += 1;
      sanitaryWeightGrams += safeWeight;
    } else {
      specialCount += 1;
      specialWeightGrams += safeWeight;
    }

    // Always recompute deterministically from documented material-specific factors and actual mass
    const impact = calculateItemImpact(item);
    itemImpacts.push({ item, impact });

    if (impact.co2AvoidedKg !== null) {
      co2Sum += impact.co2AvoidedKg;
      co2Modeled += 1;
    }
    if (impact.energySavedKwh !== null) {
      energySum += impact.energySavedKwh;
      energyModeled += 1;
    }
    if (impact.waterSavedLiters !== null) {
      waterSum += impact.waterSavedLiters;
      waterModeled += 1;
    }
    if (impact.compostYieldGrams !== null) {
      compostSum += impact.compostYieldGrams;
      compostModeled += 1;
    }
    if (impact.methanePreventedGrams !== null) {
      methaneSum += impact.methanePreventedGrams;
      methaneModeled += 1;
    }

    const existing = streamMap.get(item.stream);
    if (existing) {
      existing.count += 1;
      existing.weightGrams += safeWeight;
      if (impact.co2AvoidedKg !== null) {
        existing.co2Sum += impact.co2AvoidedKg;
        existing.co2ModeledCount += 1;
      }
    } else {
      streamMap.set(item.stream, {
        stream: item.stream,
        category: item.category,
        count: 1,
        weightGrams: safeWeight,
        co2Sum: impact.co2AvoidedKg ?? 0,
        co2ModeledCount: impact.co2AvoidedKg !== null ? 1 : 0,
      });
    }
  }

  const totalItems = items.length;
  const totalWeightGrams =
    dryWeightGrams + wetWeightGrams + sanitaryWeightGrams + specialWeightGrams;
  const drySharePercent =
    totalItems === 0 ? 0 : Math.round((dryCount / totalItems) * 100);
  const wetSharePercent =
    totalItems === 0 ? 0 : Math.round((wetCount / totalItems) * 100);
  const sanitarySharePercent =
    totalItems === 0 ? 0 : Math.round((sanitaryCount / totalItems) * 100);
  const specialSharePercent =
    totalItems === 0
      ? 0
      : Math.max(0, 100 - drySharePercent - wetSharePercent - sanitarySharePercent);

  const co2Value = co2Modeled > 0 ? Number(co2Sum.toFixed(3)) : null;
  const energyValue = energyModeled > 0 ? Number(energySum.toFixed(2)) : null;
  const waterValue = waterModeled > 0 ? Number(waterSum.toFixed(1)) : null;
  const compostValue = compostModeled > 0 ? Math.round(compostSum) : null;
  const methaneValue = methaneModeled > 0 ? Number(methaneSum.toFixed(1)) : null;

  const kmDrivingAvoided =
    co2Value !== null
      ? Number((co2Value / EPA_EQUIVALENCY_FACTORS.passengerVehicleKgCo2ePerKm).toFixed(1))
      : null;

  const smartphoneChargesEquivalent =
    energyValue !== null
      ? Math.round(energyValue / EPA_EQUIVALENCY_FACTORS.smartphoneChargeKwh)
      : null;

  const streams: StreamBreakdown[] = Array.from(streamMap.values())
    .map((entry) => ({
      stream: entry.stream,
      category: entry.category,
      count: entry.count,
      weightGrams: entry.weightGrams,
      co2AvoidedKg: entry.co2ModeledCount > 0 ? Number(entry.co2Sum.toFixed(3)) : null,
      co2ModeledCount: entry.co2ModeledCount,
    }))
    .sort((a, b) => b.weightGrams - a.weightGrams);

  return {
    totalItems,
    dryCount,
    wetCount,
    sanitaryCount,
    specialCount,
    totalWeightGrams,
    dryWeightGrams,
    wetWeightGrams,
    sanitaryWeightGrams,
    specialWeightGrams,
    drySharePercent,
    wetSharePercent,
    sanitarySharePercent,
    specialSharePercent,
    co2AvoidedKg: {
      value: co2Value,
      modeledCount: co2Modeled,
      unavailableCount: totalItems - co2Modeled,
    },
    energySavedKwh: {
      value: energyValue,
      modeledCount: energyModeled,
      unavailableCount: totalItems - energyModeled,
    },
    waterSavedLiters: {
      value: waterValue,
      modeledCount: waterModeled,
      unavailableCount: totalItems - waterModeled,
    },
    compostYieldGrams: {
      value: compostValue,
      modeledCount: compostModeled,
      unavailableCount: totalItems - compostModeled,
    },
    methanePreventedGrams: {
      value: methaneValue,
      modeledCount: methaneModeled,
      unavailableCount: totalItems - methaneModeled,
    },
    kmDrivingAvoided,
    smartphoneChargesEquivalent,
    streams,
    itemImpacts,
  };
}

export function calculateQuizScore(
  attempts: Array<{ guessed: WasteCategory; actual: WasteCategory }>
): QuizScore {
  const attempted = attempts.length;
  if (attempted === 0) {
    return { attempted: 0, correct: 0, accuracyPercent: 0 };
  }
  const correct = attempts.filter((a) => a.guessed === a.actual).length;
  return {
    attempted,
    correct,
    accuracyPercent: Math.round((correct / attempted) * 100),
  };
}

export function formatWeight(grams: number): string {
  if (grams >= 1000) {
    return `${(grams / 1000).toFixed(2)} kg`;
  }
  return `${Math.round(grams)} g`;
}
