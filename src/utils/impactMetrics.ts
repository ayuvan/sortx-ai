import {
  calculateItemImpact,
  EPA_EQUIVALENCY_FACTORS,
  type ComputedItemImpact,
} from '../data/impactFactors';
import type { MaterialStream, WasteCategory, WasteItem } from '../data/wasteCatalog';

export type UnavailableReasonKind =
  | 'no_eligible_waste'
  | 'missing_factor'
  | 'insufficient_info';

export interface MetricUnavailableReason {
  kind: UnavailableReasonKind;
  /** Short category heading distinguishing why the metric is unavailable. */
  categoryLabel: string;
  /** Concise, beginner-friendly explanation rendered below "Unavailable". */
  explanation: string;
}

export interface MetricEstimate {
  /** Sum of modeled estimates across items with a documented factor, or null if unavailable. */
  value: number | null;
  /** Number of sorted items that had a documented factor for this metric. */
  modeledCount: number;
  /** Number of sorted items lacking a reliable documented factor for this metric. */
  unavailableCount: number;
  /** Contextual explanation whenever value is null; null when a modeled estimate exists. */
  unavailableReason: MetricUnavailableReason | null;
}

export interface StreamBreakdown {
  stream: MaterialStream;
  category: WasteCategory;
  count: number;
  weightGrams: number;
  /** Estimated CO2e avoided for items in this stream with documented factors, or null if unavailable. */
  co2AvoidedKg: number | null;
  co2ModeledCount: number;
  /** Contextual explanation whenever stream CO2e is unavailable. */
  co2UnavailableReason: MetricUnavailableReason | null;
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

function makeReason(
  kind: UnavailableReasonKind,
  explanation: string
): MetricUnavailableReason {
  const categoryLabel =
    kind === 'no_eligible_waste'
      ? 'No eligible waste data'
      : kind === 'missing_factor'
        ? 'Missing calculation factor'
        : 'Insufficient information';
  return { kind, categoryLabel, explanation };
}

function hasPositiveWeight(entry: ItemImpactEntry): boolean {
  return Number.isFinite(entry.item.weightGrams) && entry.item.weightGrams > 0;
}

function resolveCo2UnavailableReason(
  entries: ItemImpactEntry[]
): MetricUnavailableReason {
  if (entries.length === 0) {
    return makeReason(
      'no_eligible_waste',
      'Sort eligible dry recyclables or compostable food waste to estimate CO₂e avoided.'
    );
  }

  const eligibleEntries = entries.filter(
    (e) => e.item.category === 'dry' || e.item.category === 'wet'
  );
  if (eligibleEntries.length === 0) {
    return makeReason(
      'no_eligible_waste',
      'Sanitary and hazardous items are safely contained rather than recycled or composted.'
    );
  }

  const knownMaterialEntries = eligibleEntries.filter(
    (e) => e.impact.profile.id !== 'unmatched_dry' && hasPositiveWeight(e)
  );
  if (knownMaterialEntries.length === 0) {
    return makeReason(
      'insufficient_info',
      'Specific material subtype or weight data is needed to match a verified CO₂e factor.'
    );
  }

  return makeReason(
    'missing_factor',
    'A documented material-specific CO₂e calculation factor is unavailable for these sorted materials.'
  );
}

function resolveEnergyUnavailableReason(
  entries: ItemImpactEntry[]
): MetricUnavailableReason {
  if (entries.length === 0) {
    return makeReason(
      'no_eligible_waste',
      'Sort eligible dry recyclables (paper, plastics, glass, or metals) to estimate energy saved.'
    );
  }

  const dryEntries = entries.filter((e) => e.item.category === 'dry');
  if (dryEntries.length === 0) {
    return makeReason(
      'no_eligible_waste',
      'Sort eligible dry recyclables to estimate manufacturing energy saved—composting and sanitary streams do not save net energy.'
    );
  }

  const knownDryEntries = dryEntries.filter(
    (e) => e.impact.profile.id !== 'unmatched_dry' && hasPositiveWeight(e)
  );
  if (knownDryEntries.length === 0) {
    return makeReason(
      'insufficient_info',
      'Specific dry material subtype or weight data is needed before applying an energy-saving factor.'
    );
  }

  return makeReason(
    'missing_factor',
    'A documented material-specific energy calculation factor is unavailable for these sorted dry items.'
  );
}

function resolveWaterUnavailableReason(
  entries: ItemImpactEntry[]
): MetricUnavailableReason {
  if (entries.length === 0) {
    return makeReason(
      'no_eligible_waste',
      'Sort eligible dry recyclables (paper, rigid plastics, or glass) to estimate water preserved.'
    );
  }

  const dryEntries = entries.filter((e) => e.item.category === 'dry');
  if (dryEntries.length === 0) {
    return makeReason(
      'no_eligible_waste',
      'Sort eligible dry recyclables (paper, rigid plastics, or glass) to estimate industrial process water preserved.'
    );
  }

  const knownDryEntries = dryEntries.filter(
    (e) => e.impact.profile.id !== 'unmatched_dry' && hasPositiveWeight(e)
  );
  if (knownDryEntries.length === 0) {
    return makeReason(
      'insufficient_info',
      'Specific dry material subtype or weight data is needed to match a verified water-saving factor.'
    );
  }

  return makeReason(
    'missing_factor',
    'A documented material-specific water calculation factor is unavailable for these sorted materials.'
  );
}

function resolveCompostUnavailableReason(
  entries: ItemImpactEntry[]
): MetricUnavailableReason {
  if (entries.length === 0) {
    return makeReason(
      'no_eligible_waste',
      'Eligible compostable organic waste (such as food scraps or leaves) must be present in the session.'
    );
  }

  const wetEntries = entries.filter((e) => e.item.category === 'wet');
  if (wetEntries.length === 0) {
    return makeReason(
      'no_eligible_waste',
      'Eligible compostable organic waste (such as food scraps or garden leaves) must be present in this sorting session.'
    );
  }

  const compostableOrganics = wetEntries.filter(
    (e) => e.impact.profile.id !== 'eggshells_mineral'
  );
  if (compostableOrganics.length === 0) {
    return makeReason(
      'no_eligible_waste',
      'Eligible compostable organic waste must be present—mineral shells alone do not generate organic compost.'
    );
  }

  const weightedOrganics = compostableOrganics.filter(hasPositiveWeight);
  if (weightedOrganics.length === 0) {
    return makeReason(
      'insufficient_info',
      'Valid organic waste weight data is needed to estimate finished compost yield.'
    );
  }

  return makeReason(
    'missing_factor',
    'A documented compost mass-yield calculation factor is unavailable for the sorted organic waste.'
  );
}

function resolveMethaneUnavailableReason(
  entries: ItemImpactEntry[]
): MetricUnavailableReason {
  if (entries.length === 0) {
    return makeReason(
      'no_eligible_waste',
      'Sufficient organic waste (or paper) and landfill diversion assumptions are required to estimate methane prevented.'
    );
  }

  const divertibleEntries = entries.filter(
    (e) => e.item.category === 'dry' || e.item.category === 'wet'
  );
  if (divertibleEntries.length === 0) {
    return makeReason(
      'no_eligible_waste',
      'Requires eligible biodegradable organic waste or paper—sanitary and hazardous streams are not modeled for landfill methane avoidance.'
    );
  }

  const knownDivertible = divertibleEntries.filter(
    (e) => e.impact.profile.id !== 'unmatched_dry' && hasPositiveWeight(e)
  );
  if (knownDivertible.length === 0) {
    return makeReason(
      'insufficient_info',
      'Sufficient organic waste detail and documented landfill assumptions are unavailable for these unspecified items.'
    );
  }

  return makeReason(
    'missing_factor',
    'Documented organic carbon and landfill methane assumptions are unavailable for these sorted materials.'
  );
}

/**
 * Returns a concise, categorized explanation for why an individual sorted item's
 * CO2e estimate is unavailable (or null if a modeled CO2e estimate is available).
 */
export function getItemCo2UnavailableReason(
  item: WasteItem,
  impact: ComputedItemImpact
): MetricUnavailableReason | null {
  if (impact.co2AvoidedKg !== null) return null;

  if (item.category === 'sanitary') {
    return makeReason(
      'no_eligible_waste',
      'Segregated for safe containment, not recycling or composting.'
    );
  }
  if (item.category === 'special') {
    return makeReason(
      'no_eligible_waste',
      'Handled for safe hazardous disposal rather than standard recycling.'
    );
  }
  if (impact.profile.id === 'eggshells_mineral') {
    return makeReason(
      'no_eligible_waste',
      'Mineral calcium carbonate has no food-organic CO₂e factor.'
    );
  }
  if (impact.profile.id === 'unmatched_dry' || !Number.isFinite(item.weightGrams) || item.weightGrams <= 0) {
    return makeReason(
      'insufficient_info',
      'Specific material subtype or weight is not identified.'
    );
  }
  return makeReason(
    'missing_factor',
    'No documented material-specific CO₂e factor available.'
  );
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
      entries: ItemImpactEntry[];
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
    const entry: ItemImpactEntry = { item, impact };
    itemImpacts.push(entry);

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
      existing.entries.push(entry);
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
        entries: [entry],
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
    .map((entry) => {
      const streamCo2 =
        entry.co2ModeledCount > 0 ? Number(entry.co2Sum.toFixed(3)) : null;
      return {
        stream: entry.stream,
        category: entry.category,
        count: entry.count,
        weightGrams: entry.weightGrams,
        co2AvoidedKg: streamCo2,
        co2ModeledCount: entry.co2ModeledCount,
        co2UnavailableReason:
          streamCo2 === null ? resolveCo2UnavailableReason(entry.entries) : null,
      };
    })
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
      unavailableReason:
        co2Value === null ? resolveCo2UnavailableReason(itemImpacts) : null,
    },
    energySavedKwh: {
      value: energyValue,
      modeledCount: energyModeled,
      unavailableCount: totalItems - energyModeled,
      unavailableReason:
        energyValue === null ? resolveEnergyUnavailableReason(itemImpacts) : null,
    },
    waterSavedLiters: {
      value: waterValue,
      modeledCount: waterModeled,
      unavailableCount: totalItems - waterModeled,
      unavailableReason:
        waterValue === null ? resolveWaterUnavailableReason(itemImpacts) : null,
    },
    compostYieldGrams: {
      value: compostValue,
      modeledCount: compostModeled,
      unavailableCount: totalItems - compostModeled,
      unavailableReason:
        compostValue === null ? resolveCompostUnavailableReason(itemImpacts) : null,
    },
    methanePreventedGrams: {
      value: methaneValue,
      modeledCount: methaneModeled,
      unavailableCount: totalItems - methaneModeled,
      unavailableReason:
        methaneValue === null ? resolveMethaneUnavailableReason(itemImpacts) : null,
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
