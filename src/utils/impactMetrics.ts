import type { MaterialStream, WasteCategory, WasteItem } from '../data/wasteCatalog';

export interface StreamBreakdown {
  stream: MaterialStream;
  category: WasteCategory;
  count: number;
  weightGrams: number;
  co2SavedKg: number;
}

export interface ImpactSummary {
  totalItems: number;
  dryCount: number;
  wetCount: number;
  sanitaryCount: number;
  specialCount: number;
  totalWeightGrams: number;
  dryWeightGrams: number;
  wetWeightGrams: number;
  sanitaryWeightGrams: number;
  specialWeightGrams: number;
  drySharePercent: number;
  wetSharePercent: number;
  sanitarySharePercent: number;
  specialSharePercent: number;
  totalCo2SavedKg: number;
  totalEnergySavedKwh: number;
  totalWaterSavedLiters: number;
  totalCompostYieldGrams: number;
  totalMethanePreventedGrams: number;
  smartphoneChargesEquivalent: number;
  kmDrivingAvoided: number;
  streams: StreamBreakdown[];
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
  let totalCo2SavedKg = 0;
  let totalEnergySavedKwh = 0;
  let totalWaterSavedLiters = 0;
  let totalCompostYieldGrams = 0;
  let totalMethanePreventedGrams = 0;

  const streamMap = new Map<MaterialStream, StreamBreakdown>();

  for (const item of items) {
    if (item.category === 'dry') {
      dryCount += 1;
      dryWeightGrams += item.weightGrams;
    } else if (item.category === 'wet') {
      wetCount += 1;
      wetWeightGrams += item.weightGrams;
    } else if (item.category === 'sanitary') {
      sanitaryCount += 1;
      sanitaryWeightGrams += item.weightGrams;
    } else {
      specialCount += 1;
      specialWeightGrams += item.weightGrams;
    }

    totalCo2SavedKg += item.co2SavedKg;
    totalEnergySavedKwh += item.energySavedKwh;
    totalWaterSavedLiters += item.waterSavedLiters;
    totalCompostYieldGrams += item.compostYieldGrams;
    totalMethanePreventedGrams += item.methanePreventedGrams;

    const existing = streamMap.get(item.stream);
    if (existing) {
      existing.count += 1;
      existing.weightGrams += item.weightGrams;
      existing.co2SavedKg += item.co2SavedKg;
    } else {
      streamMap.set(item.stream, {
        stream: item.stream,
        category: item.category,
        count: 1,
        weightGrams: item.weightGrams,
        co2SavedKg: item.co2SavedKg,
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

  const smartphoneChargesEquivalent = Math.round(totalEnergySavedKwh / 0.015);
  const kmDrivingAvoided = Number((totalCo2SavedKg / 0.192).toFixed(1));

  const streams = Array.from(streamMap.values()).sort(
    (a, b) => b.weightGrams - a.weightGrams
  );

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
    totalCo2SavedKg: Number(totalCo2SavedKg.toFixed(3)),
    totalEnergySavedKwh: Number(totalEnergySavedKwh.toFixed(2)),
    totalWaterSavedLiters: Number(totalWaterSavedLiters.toFixed(1)),
    totalCompostYieldGrams: Math.round(totalCompostYieldGrams),
    totalMethanePreventedGrams: Number(totalMethanePreventedGrams.toFixed(1)),
    smartphoneChargesEquivalent,
    kmDrivingAvoided,
    streams,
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
