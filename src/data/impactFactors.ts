import type { MaterialStream, WasteCategory } from './wasteCatalog.ts';

/**
 * Exact physical unit conversion constants used to convert published
 * U.S. EPA WARM v16 factors (MTCO2e / short ton, MMBtu / short ton)
 * into metric per-kilogram factors (kg CO2e / kg, kWh / kg).
 */
export const SHORT_TON_KG = 907.18474;
export const MTCO2E_PER_SHORT_TON_TO_KG_PER_KG = 1000 / SHORT_TON_KG; // ≈ 1.1023113
export const MMBTU_TO_KWH = 293.07107;
export const MMBTU_PER_SHORT_TON_TO_KWH_PER_KG = MMBTU_TO_KWH / SHORT_TON_KG; // ≈ 0.3230555

/**
 * IPCC 2006 Guidelines for National Greenhouse Gas Inventories (Vol. 5: Waste)
 * Tier 1 stoichiometric landfill methane generation constants:
 *   CH4 (g/kg waste) = 1000 * DOC * DOCf * MCF * F * (16 / 12) * (1 - OX)
 * Baseline assumes unmanaged deep solid waste disposal sites (>5 m depth,
 * no landfill gas capture), matching typical Indian municipal dumpsites.
 */
export const IPCC_CH4_DEFAULTS = {
  docf: 0.5, // Fraction of DOC that decomposes under anaerobic conditions
  mcf: 0.8, // Methane Correction Factor for unmanaged deep disposal sites (>5 m)
  f: 0.5, // Fraction of CH4 by volume in generated landfill gas
  ox: 0, // Oxidation factor for unmanaged disposal sites
  cToCh4Ratio: 16 / 12, // Molecular weight ratio of CH4 to Carbon
} as const;

/**
 * U.S. EPA Greenhouse Gas Equivalencies Calculator constants:
 * - Passenger vehicle: 8,887 g CO2/gal ÷ 22.8 mpg ÷ 0.994 (CO2/total GHG) ≈ 392.1 g CO2e/mile ≈ 0.2436 kg CO2e/km
 * - Smartphone charge: U.S. DOE daily charge cycle = 28.446 Wh = 0.028446 kWh
 */
export const EPA_EQUIVALENCY_FACTORS = {
  passengerVehicleKgCo2ePerKm: 0.2436,
  smartphoneChargeKwh: 0.028446,
} as const;

export type MaterialProfileId =
  | 'pet'
  | 'hdpe'
  | 'pp'
  | 'ldpe_film'
  | 'corrugated'
  | 'newspaper'
  | 'beverage_carton'
  | 'aluminum'
  | 'steel'
  | 'glass'
  | 'food_organics'
  | 'eggshells_mineral'
  | 'yard_leaves'
  | 'sanitary_waste'
  | 'special_hazardous'
  | 'unmatched_dry';

export interface MaterialImpactFactor {
  id: MaterialProfileId;
  label: string;
  pathway: string;
  /**
   * Published EPA WARM v16 comparative GHG reduction (MTCO2e / short ton):
   * positive number means net CO2e avoided by recycling/composting vs. landfilling.
   * null = no reliable standardized factor available.
   */
  warmCo2eAvoidedMtPerShortTon: number | null;
  /** Converted kg CO2e avoided per kg of material (null when unavailable). */
  co2AvoidedKgPerKg: number | null;
  /**
   * Published EPA WARM primary energy savings from recycling (MMBtu / short ton).
   * null = unavailable or no net energy saving (e.g., aerobic composting).
   */
  warmEnergySavedMmbtuPerShortTon: number | null;
  /** Converted primary thermal energy saved in kWh per kg (null when unavailable). */
  energySavedKwhPerKg: number | null;
  /**
   * Documented industrial process water preserved vs. virgin production (L / kg).
   * null = no reliable standardized factor exists for this material.
   */
  waterSavedLitersPerKg: number | null;
  /**
   * Finished compost mass yield as a fraction of wet organic input mass (kg / kg).
   * null = material is not compostable or lacks a documented organic yield factor.
   */
  compostYieldRatio: number | null;
  /**
   * IPCC 2006 Vol. 5 Table 2.4 degradable organic carbon (DOC, wet-weight fraction).
   * 0 = inert/non-biodegradable material (0 g CH4 prevented).
   * null = unavailable / not diverted from anaerobic landfill via recycling/composting.
   */
  ipccDocWetFraction: number | null;
  /**
   * Derived landfill CH4 prevented (g CH4 / kg waste) using IPCC 2006 Tier 1 formula.
   * Separate physical gas metric — already reflected inside EPA WARM CO2e factors
   * and must never be added on top of CO2e Avoided.
   */
  methanePreventedGramsPerKg: number | null;
  /** Concise scientific note explaining factor basis or why a metric is unavailable. */
  methodologyNote: string;
}

export interface ScientificSourceRef {
  id: string;
  title: string;
  organization: string;
  url: string;
  scope: string;
}

export const SCIENTIFIC_SOURCES: ScientificSourceRef[] = [
  {
    id: 'epa-warm-v16',
    title: 'Waste Reduction Model (WARM), Version 16 — GHG & Energy Factors',
    organization: 'U.S. Environmental Protection Agency (EPA)',
    url: 'https://www.epa.gov/warm',
    scope:
      'Lifecycle CO₂e avoided (MTCO₂e/short ton, recycling or composting vs. landfilling) and primary energy savings (MMBtu/short ton) for PET, HDPE, PP, aluminum cans, steel cans, glass, corrugated cardboard, newspaper, and food waste.',
  },
  {
    id: 'ipcc-2006-vol5',
    title: '2006 IPCC Guidelines for National Greenhouse Gas Inventories — Vol. 5: Waste (Ch. 2 Table 2.4 & Ch. 3)',
    organization: 'Intergovernmental Panel on Climate Change (IPCC)',
    url: 'https://www.ipcc-nggip.iges.or.jp/public/2006gl/vol5.html',
    scope:
      'Degradable organic carbon (DOC) wet-weight defaults (food waste 15%, garden/yard waste 20%, paper/cardboard 40%) and Tier 1 landfill methane parameters (DOCf = 0.5, MCF = 0.8 for unmanaged deep sites >5 m, F = 0.5).',
  },
  {
    id: 'epa-ghg-equiv',
    title: 'Greenhouse Gas Equivalencies Calculator — Calculations and References',
    organization: 'U.S. Environmental Protection Agency (EPA) & U.S. DOE',
    url: 'https://www.epa.gov/energy/greenhouse-gas-equivalencies-calculator',
    scope:
      'Fleet-average passenger vehicle emissions (0.244 kg CO₂e/km) and daily smartphone recharge energy (0.0284 kWh/charge) used strictly as illustrative comparisons.',
  },
  {
    id: 'epa-water-compost',
    title: 'Paper Recycling Water Savings & Organic Composting Mass-Balance Literature',
    organization: 'U.S. EPA / WRAP / Published Municipal LCA Studies',
    url: 'https://www.epa.gov/recycle',
    scope:
      'Process water offsets for recycled paper (~26.5 L/kg), rigid plastics (~5.7 L/kg), and glass (~1.3 L/kg), plus typical aerobic composting wet-mass yield (30%–50% finished compost after moisture evaporation and respiration).',
  },
];

function computeIpccMethaneGramsPerKg(docWetFraction: number | null): number | null {
  if (docWetFraction === null) return null;
  if (docWetFraction <= 0) return 0;
  const { docf, mcf, f, ox, cToCh4Ratio } = IPCC_CH4_DEFAULTS;
  const gramsPerKg = 1000 * docWetFraction * docf * mcf * f * cToCh4Ratio * (1 - ox);
  return Number(gramsPerKg.toFixed(2));
}

function makeFactor(input: {
  id: MaterialProfileId;
  label: string;
  pathway: string;
  warmCo2eAvoidedMtPerShortTon: number | null;
  warmEnergySavedMmbtuPerShortTon: number | null;
  waterSavedLitersPerKg: number | null;
  compostYieldRatio: number | null;
  ipccDocWetFraction: number | null;
  methodologyNote: string;
}): MaterialImpactFactor {
  const co2AvoidedKgPerKg =
    input.warmCo2eAvoidedMtPerShortTon !== null
      ? Number(
          (input.warmCo2eAvoidedMtPerShortTon * MTCO2E_PER_SHORT_TON_TO_KG_PER_KG).toFixed(4)
        )
      : null;

  const energySavedKwhPerKg =
    input.warmEnergySavedMmbtuPerShortTon !== null
      ? Number(
          (input.warmEnergySavedMmbtuPerShortTon * MMBTU_PER_SHORT_TON_TO_KWH_PER_KG).toFixed(4)
        )
      : null;

  return {
    ...input,
    co2AvoidedKgPerKg,
    energySavedKwhPerKg,
    methanePreventedGramsPerKg: computeIpccMethaneGramsPerKg(input.ipccDocWetFraction),
  };
}

export const MATERIAL_IMPACT_FACTORS: Record<MaterialProfileId, MaterialImpactFactor> = {
  pet: makeFactor({
    id: 'pet',
    label: 'PET Plastic (#1)',
    pathway: 'Mechanical recycling vs. landfilling',
    // EPA WARM v16: Recycled (-1.04) minus Landfilled (+0.02) = 1.06 MTCO2e/short ton avoided
    warmCo2eAvoidedMtPerShortTon: 1.06,
    // EPA WARM Plastics: midpoint of documented 25–30 MMBtu/short ton recycling savings
    warmEnergySavedMmbtuPerShortTon: 27.0,
    // Polymer recycling LCA (~5,700 L / metric ton vs. virgin resin synthesis)
    waterSavedLitersPerKg: 5.7,
    compostYieldRatio: null,
    ipccDocWetFraction: 0,
    methodologyNote:
      'EPA WARM v16 PET recycling (-1.04 vs. +0.02 MTCO₂e/short ton landfilled) and polymer LCA process water savings; inert plastic produces 0 landfill CH₄.',
  }),

  hdpe: makeFactor({
    id: 'hdpe',
    label: 'HDPE Plastic (#2)',
    pathway: 'Closed-loop recycling vs. landfilling',
    // EPA WARM v16: Recycled (-0.76) minus Landfilled (+0.02) = 0.78 MTCO2e/short ton avoided
    warmCo2eAvoidedMtPerShortTon: 0.78,
    // EPA WARM Plastics: conservative lower end of documented 51–54 MMBtu/short ton
    warmEnergySavedMmbtuPerShortTon: 51.0,
    waterSavedLitersPerKg: 5.7,
    compostYieldRatio: null,
    ipccDocWetFraction: 0,
    methodologyNote:
      'EPA WARM v16 HDPE recycling (-0.76 vs. +0.02 MTCO₂e/short ton landfilled) and polymer LCA process water savings; non-biodegradable.',
  }),

  pp: makeFactor({
    id: 'pp',
    label: 'Polypropylene Plastic (#5)',
    pathway: 'Closed-loop recycling vs. landfilling',
    // EPA WARM v15/v16: Recycled (-1.52) minus Landfilled (+0.02) = 1.54 MTCO2e/short ton avoided
    warmCo2eAvoidedMtPerShortTon: 1.54,
    // Exact WARM v16 PP energy factor not independently verified here → marked unavailable
    warmEnergySavedMmbtuPerShortTon: null,
    waterSavedLitersPerKg: 5.7,
    compostYieldRatio: null,
    ipccDocWetFraction: 0,
    methodologyNote:
      'EPA WARM PP recycling (-1.52 vs. +0.02 MTCO₂e/short ton landfilled). Primary energy factor omitted where exact resin-level value is unverified.',
  }),

  ldpe_film: makeFactor({
    id: 'ldpe_film',
    label: 'LDPE Film / Bubble Wrap (#4)',
    pathway: 'Specialized film collection (no EPA WARM curbside recycling factor)',
    // EPA WARM explicitly marks LDPE municipal recycling as NA due to limited LCI data
    warmCo2eAvoidedMtPerShortTon: null,
    warmEnergySavedMmbtuPerShortTon: null,
    waterSavedLitersPerKg: null,
    compostYieldRatio: null,
    ipccDocWetFraction: 0,
    methodologyNote:
      'EPA WARM does not publish a municipal recycling emission or energy factor for LDPE film (NA); marked unavailable rather than approximated.',
  }),

  corrugated: makeFactor({
    id: 'corrugated',
    label: 'Corrugated Cardboard',
    pathway: 'Fiber recycling vs. landfilling',
    // EPA WARM v16: Recycled (-3.14) minus Landfilled (+0.90) = 4.04 MTCO2e/short ton avoided
    warmCo2eAvoidedMtPerShortTon: 4.04,
    // EPA WARM Corrugated Containers: conservative lower end of 15–22 MMBtu/short ton
    warmEnergySavedMmbtuPerShortTon: 15.1,
    // U.S. EPA paper recycling (~7,000 gallons ≈ 26,500 L per ton)
    waterSavedLitersPerKg: 26.5,
    compostYieldRatio: null,
    // IPCC 2006 Vol. 5 Table 2.4 Paper & Cardboard DOC = 40% wet weight
    ipccDocWetFraction: 0.4,
    methodologyNote:
      'EPA WARM v16 corrugated cardboard (-3.14 recycled vs. +0.90 landfilled MTCO₂e/short ton), EPA paper water savings (~26.5 L/kg), and IPCC paper DOC (0.40).',
  }),

  newspaper: makeFactor({
    id: 'newspaper',
    label: 'Newspaper / Newsprint',
    pathway: 'Fiber recycling vs. landfilling',
    // EPA WARM: Recycled (-2.71) minus Landfilled (+0.35) = 3.06 MTCO2e/short ton avoided
    warmCo2eAvoidedMtPerShortTon: 3.06,
    // EPA WARM Newspaper: conservative lower end of 17–21 MMBtu/short ton
    warmEnergySavedMmbtuPerShortTon: 16.9,
    waterSavedLitersPerKg: 26.5,
    compostYieldRatio: null,
    ipccDocWetFraction: 0.4,
    methodologyNote:
      'EPA WARM newspaper (-2.71 recycled vs. +0.35 landfilled MTCO₂e/short ton), EPA paper water savings (~26.5 L/kg), and IPCC paper DOC (0.40).',
  }),

  beverage_carton: makeFactor({
    id: 'beverage_carton',
    label: 'Multi-Layer Beverage Carton (Tetra)',
    pathway: 'Hydro-pulping / specialized carton recovery',
    warmCo2eAvoidedMtPerShortTon: null,
    warmEnergySavedMmbtuPerShortTon: null,
    waterSavedLitersPerKg: null,
    compostYieldRatio: null,
    ipccDocWetFraction: null,
    methodologyNote:
      'Composite paperboard–polyethylene–aluminum cartons lack a standardized municipal factor in EPA WARM v16; quantitative savings marked unavailable.',
  }),

  aluminum: makeFactor({
    id: 'aluminum',
    label: 'Aluminum Cans',
    pathway: 'Closed-loop remelting vs. landfilling',
    // EPA WARM v16: Recycled (-9.13) minus Landfilled (+0.02) = 9.15 MTCO2e/short ton avoided
    warmCo2eAvoidedMtPerShortTon: 9.15,
    // EPA WARM v15/v16 Aluminum Cans: 152.8 MMBtu/short ton primary energy saved
    warmEnergySavedMmbtuPerShortTon: 152.8,
    // UNEP/MIT LCA: aluminum impact is energy/GHG-dominated; direct process water savings are minor/site-variable
    waterSavedLitersPerKg: null,
    compostYieldRatio: null,
    ipccDocWetFraction: 0,
    methodologyNote:
      'EPA WARM v16 aluminum cans (-9.13 vs. +0.02 MTCO₂e/short ton; 152.8 MMBtu/short ton). Direct process water savings are not standardized across smelters and are marked unavailable.',
  }),

  steel: makeFactor({
    id: 'steel',
    label: 'Steel Cans / Tinplate',
    pathway: 'Magnetic recovery & remelting vs. landfilling',
    // EPA WARM v16: Recycled (-1.83) minus Landfilled (+0.02) = 1.85 MTCO2e/short ton avoided
    warmCo2eAvoidedMtPerShortTon: 1.85,
    // EPA WARM Steel Cans: 20.0 MMBtu/short ton primary energy saved
    warmEnergySavedMmbtuPerShortTon: 20.0,
    waterSavedLitersPerKg: null,
    compostYieldRatio: null,
    ipccDocWetFraction: 0,
    methodologyNote:
      'EPA WARM v16 steel cans (-1.83 vs. +0.02 MTCO₂e/short ton; 20.0 MMBtu/short ton). Direct water savings lack a standardized municipal factor.',
  }),

  glass: makeFactor({
    id: 'glass',
    label: 'Container Glass',
    pathway: 'Closed-loop cullet remelting vs. landfilling',
    // EPA WARM: Recycled (-0.28) minus Landfilled (+0.02) = 0.30 MTCO2e/short ton avoided
    warmCo2eAvoidedMtPerShortTon: 0.3,
    // EPA WARM Glass: conservative 2.1 MMBtu/short ton (within 2.0–2.7 range)
    warmEnergySavedMmbtuPerShortTon: 2.1,
    // Industry LCA (~1,300 L / metric ton avoided aggregate washing & scrubbing water)
    waterSavedLitersPerKg: 1.3,
    compostYieldRatio: null,
    ipccDocWetFraction: 0,
    methodologyNote:
      'EPA WARM glass containers (-0.28 vs. +0.02 MTCO₂e/short ton; 2.1 MMBtu/short ton) and glass LCA process water savings (~1.3 L/kg).',
  }),

  food_organics: makeFactor({
    id: 'food_organics',
    label: 'Food Organics',
    pathway: 'Aerobic composting vs. landfilling',
    // EPA WARM v16: Composted (-0.15) minus Landfilled (+0.50) = 0.65 MTCO2e/short ton avoided
    warmCo2eAvoidedMtPerShortTon: 0.65,
    // Aerobic composting requires net operational turning/transport energy (no net energy savings)
    warmEnergySavedMmbtuPerShortTon: null,
    waterSavedLitersPerKg: null,
    // Documented wet-mass yield (30%–50% range after 50%–70% moisture/CO2 loss); conservative 35%
    compostYieldRatio: 0.35,
    // IPCC 2006 Vol. 5 Table 2.4 Food Waste DOC = 15% wet weight
    ipccDocWetFraction: 0.15,
    methodologyNote:
      'EPA WARM v16 food waste composting (-0.15 vs. +0.50 MTCO₂e/short ton landfilled), 35% finished compost wet-mass yield, and IPCC food DOC (0.15). Composting does not generate net energy or direct water savings.',
  }),

  eggshells_mineral: makeFactor({
    id: 'eggshells_mineral',
    label: 'Eggshells (Mineral Calcium Carbonate)',
    pathway: 'Compost mineral amendment',
    // Primarily inorganic CaCO3 rather than degradable organic carbon
    warmCo2eAvoidedMtPerShortTon: null,
    warmEnergySavedMmbtuPerShortTon: null,
    waterSavedLitersPerKg: null,
    compostYieldRatio: null,
    ipccDocWetFraction: 0,
    methodologyNote:
      'Eggshells are predominantly mineral calcium carbonate (CaCO₃) with negligible anaerobic methane generation; excluded from food-organic carbon factors.',
  }),

  yard_leaves: makeFactor({
    id: 'yard_leaves',
    label: 'Yard Trimmings & Leaves',
    pathway: 'Aerobic composting / leaf-mold mulching',
    // In EPA WARM v16, landfilled leaves store recalcitrant lignin carbon (-0.53 to -0.79 vs. -0.11 composted),
    // so net CO2e savings vs. landfilling depend strongly on local landfill conditions → marked unavailable.
    warmCo2eAvoidedMtPerShortTon: null,
    warmEnergySavedMmbtuPerShortTon: null,
    waterSavedLitersPerKg: null,
    // Higher dry-fiber fraction within the documented 30%–50% wet-mass yield range
    compostYieldRatio: 0.4,
    // IPCC 2006 Vol. 5 Table 2.4 Garden/Yard Waste DOC = 20% wet weight
    ipccDocWetFraction: 0.2,
    methodologyNote:
      'EPA WARM models landfilled leaves as storing lignin carbon, making net CO₂e vs. landfilling site-dependent (marked unavailable). Compost yield (40%) and IPCC unmanaged-dumpsite CH₄ potential (DOC 0.20) are modeled separately.',
  }),

  sanitary_waste: makeFactor({
    id: 'sanitary_waste',
    label: 'Sanitary & Hygiene Waste',
    pathway: 'Safe containment & authorized sanitary disposal (non-recyclable)',
    warmCo2eAvoidedMtPerShortTon: null,
    warmEnergySavedMmbtuPerShortTon: null,
    waterSavedLitersPerKg: null,
    compostYieldRatio: null,
    ipccDocWetFraction: null,
    methodologyNote:
      'Sanitary waste is segregated to protect workers and keep recyclable/compost streams uncontaminated — it is not recycled or composted, so resource-recovery savings are unavailable.',
  }),

  special_hazardous: makeFactor({
    id: 'special_hazardous',
    label: 'Special & Hazardous Waste',
    pathway: 'Authorized hazardous / e-waste neutralization & recovery',
    warmCo2eAvoidedMtPerShortTon: null,
    warmEnergySavedMmbtuPerShortTon: null,
    waterSavedLitersPerKg: null,
    compostYieldRatio: null,
    ipccDocWetFraction: null,
    methodologyNote:
      'Batteries, expired medicines, fluorescent lamps, and small e-waste are segregated primarily to prevent heavy-metal, mercury, and pharmaceutical toxicity; no single standardized EPA WARM per-kg factor applies.',
  }),

  unmatched_dry: makeFactor({
    id: 'unmatched_dry',
    label: 'Unspecified Dry Material',
    pathway: 'Dry recycling stream (material subtype unverified)',
    warmCo2eAvoidedMtPerShortTon: null,
    warmEnergySavedMmbtuPerShortTon: null,
    waterSavedLitersPerKg: null,
    compostYieldRatio: null,
    ipccDocWetFraction: null,
    methodologyNote:
      'Specific resin or material subtype is not identified; no universal factor is applied so impacts remain unavailable until material type is known.',
  }),
};

const EXACT_ITEM_PROFILE_MAP: Record<string, MaterialProfileId> = {
  'pet-bottle': 'pet',
  'cardboard-box': 'corrugated',
  'aluminum-can': 'aluminum',
  'glass-jar': 'glass',
  newspaper: 'newspaper',
  'steel-tin': 'steel',
  'milk-carton': 'beverage_carton',
  'shampoo-bottle': 'hdpe',
  'plastic-container': 'pp',
  'bubble-wrap': 'ldpe_film',
  'banana-peel': 'food_organics',
  'coffee-grounds': 'food_organics',
  'apple-core': 'food_organics',
  'veg-trimmings': 'food_organics',
  eggshells: 'eggshells_mineral',
  'cooked-rice': 'food_organics',
  'orange-peels': 'food_organics',
  'tea-leaves': 'food_organics',
  'stale-bread': 'food_organics',
  'leaf-clippings': 'yard_leaves',
  'used-sanitary-pad': 'sanitary_waste',
  'used-diaper': 'sanitary_waste',
  'used-battery': 'special_hazardous',
  'expired-tablets': 'special_hazardous',
  'old-phone-charger': 'special_hazardous',
  'broken-tube-light': 'special_hazardous',
};

/**
 * Resolves a waste item to its scientifically documented material factor profile
 * using exact catalog ID, material name keywords, stream, and bin category.
 * Never applies a single universal fallback factor to unidentified materials.
 */
export function resolveMaterialProfile(item: {
  id?: string;
  name: string;
  category: WasteCategory;
  stream?: MaterialStream;
}): MaterialImpactFactor {
  const rawId = (item.id || '').toLowerCase();
  // Match exact catalog id or cloned id prefix like "pet-bottle-file-0-abcd" or "pet-bottle-q-abcd"
  for (const [catalogId, profileId] of Object.entries(EXACT_ITEM_PROFILE_MAP)) {
    if (
      rawId === catalogId ||
      rawId.startsWith(`${catalogId}-file-`) ||
      rawId.startsWith(`${catalogId}-q-`)
    ) {
      return MATERIAL_IMPACT_FACTORS[profileId];
    }
  }

  if (item.category === 'sanitary') {
    return MATERIAL_IMPACT_FACTORS.sanitary_waste;
  }
  if (item.category === 'special') {
    return MATERIAL_IMPACT_FACTORS.special_hazardous;
  }

  const name = item.name.toLowerCase();

  if (item.category === 'wet') {
    if (name.includes('eggshell') || name.includes('egg shell')) {
      return MATERIAL_IMPACT_FACTORS.eggshells_mineral;
    }
    if (
      item.stream === 'Yard & Botanical' ||
      /\b(leaf|leaves|yard|garden|grass|twig|branch|clipping|pruning)\b/.test(name)
    ) {
      return MATERIAL_IMPACT_FACTORS.yard_leaves;
    }
    return MATERIAL_IMPACT_FACTORS.food_organics;
  }

  // Dry waste — match specific verified material subtypes only
  if (/\b(tetra|beverage carton|milk carton|juice carton)\b/.test(name)) {
    return MATERIAL_IMPACT_FACTORS.beverage_carton;
  }
  if (/\b(cardboard|corrugated|shipping box|carton box)\b/.test(name)) {
    return MATERIAL_IMPACT_FACTORS.corrugated;
  }
  if (/\b(newspaper|newsprint)\b/.test(name)) {
    return MATERIAL_IMPACT_FACTORS.newspaper;
  }
  if (/\b(aluminum|aluminium|soda can|drink can|beer can|foil)\b/.test(name)) {
    return MATERIAL_IMPACT_FACTORS.aluminum;
  }
  if (/\b(steel|tin can|soup tin|metal tin)\b/.test(name)) {
    return MATERIAL_IMPACT_FACTORS.steel;
  }
  if (item.stream === 'Glass' || /\b(glass|jar|wine bottle|beer bottle)\b/.test(name)) {
    return MATERIAL_IMPACT_FACTORS.glass;
  }
  if (/\b(bubble wrap|ldpe|cling film|plastic film|polythene|plastic bag|carry bag)\b/.test(name)) {
    return MATERIAL_IMPACT_FACTORS.ldpe_film;
  }
  if (/\b(pet|water bottle|soda bottle|soft drink bottle)\b/.test(name)) {
    return MATERIAL_IMPACT_FACTORS.pet;
  }
  if (/\b(hdpe|shampoo bottle|detergent bottle|milk jug)\b/.test(name)) {
    return MATERIAL_IMPACT_FACTORS.hdpe;
  }
  if (/\b(polypropylene|food tub|yogurt tub|plastic container|takeaway container)\b/.test(name)) {
    return MATERIAL_IMPACT_FACTORS.pp;
  }

  // Do NOT fabricate a universal factor for ambiguous dry items
  return MATERIAL_IMPACT_FACTORS.unmatched_dry;
}

export interface ComputedItemImpact {
  profile: MaterialImpactFactor;
  weightKg: number;
  co2AvoidedKg: number | null;
  energySavedKwh: number | null;
  waterSavedLiters: number | null;
  compostYieldGrams: number | null;
  methanePreventedGrams: number | null;
}

/**
 * Computes scientifically defensible, mass-scaled environmental estimates for a single item.
 * Returns null for any metric where no reliable documented factor exists.
 */
export function calculateItemImpact(item: {
  id?: string;
  name: string;
  category: WasteCategory;
  stream?: MaterialStream;
  weightGrams: number;
}): ComputedItemImpact {
  const profile = resolveMaterialProfile(item);
  const safeGrams = Number.isFinite(item.weightGrams) && item.weightGrams > 0 ? item.weightGrams : 0;
  const weightKg = safeGrams / 1000;

  return {
    profile,
    weightKg,
    co2AvoidedKg:
      profile.co2AvoidedKgPerKg !== null
        ? Number((weightKg * profile.co2AvoidedKgPerKg).toFixed(4))
        : null,
    energySavedKwh:
      profile.energySavedKwhPerKg !== null
        ? Number((weightKg * profile.energySavedKwhPerKg).toFixed(3))
        : null,
    waterSavedLiters:
      profile.waterSavedLitersPerKg !== null
        ? Number((weightKg * profile.waterSavedLitersPerKg).toFixed(2))
        : null,
    compostYieldGrams:
      profile.compostYieldRatio !== null ? Math.round(safeGrams * profile.compostYieldRatio) : null,
    methanePreventedGrams:
      profile.methanePreventedGramsPerKg !== null
        ? Number((weightKg * profile.methanePreventedGramsPerKg).toFixed(2))
        : null,
  };
}
