export type WasteCategory = 'dry' | 'wet' | 'sanitary' | 'special';

export type MaterialStream =
  | 'Plastic'
  | 'Paper & Cardboard'
  | 'Metal'
  | 'Glass'
  | 'Food Organics'
  | 'Yard & Botanical'
  | 'Sanitary & Hygiene'
  | 'Special & Hazardous';

export type MeshKind =
  | 'pet-bottle'
  | 'cardboard-box'
  | 'aluminum-can'
  | 'glass-jar'
  | 'newspaper'
  | 'steel-tin'
  | 'milk-carton'
  | 'shampoo-bottle'
  | 'plastic-container'
  | 'bubble-wrap'
  | 'banana-peel'
  | 'coffee-grounds'
  | 'apple-core'
  | 'veg-trimmings'
  | 'eggshells'
  | 'cooked-rice'
  | 'orange-peels'
  | 'tea-leaves'
  | 'stale-bread'
  | 'leaf-clippings'
  | 'sanitary-wrap'
  | 'diaper-wrap'
  | 'battery'
  | 'medicine-strip'
  | 'charger-cable'
  | 'tube-light'
  | 'paint-tin'
  | 'syringe-box'
  | 'food-box'
  | 'foil-wrap'
  | 'light-bulb'
  | 'spray-can'
  | 'shoe'
  | 'clothing'
  | 'plate-dish'
  | 'disposable-cup'
  | 'plastic-bag'
  | 'pen-marker'
  | 'book-notebook'
  | 'tire-ring'
  | 'coconut-shell'
  | 'bone-scrap'
  | 'phone-device'
  | 'mask-ppe'
  | 'cutlery-fork'
  | 'wire-coil'
  | 'bucket-drum'
  | 'shard-glass'
  | 'custom-parcel';

export interface BinMeta {
  code: WasteCategory;
  label: string;
  shortLabel: string;
  colourName: 'Green' | 'Blue' | 'Red' | 'Black';
  shellHex: number;
  lidHex: number;
  accentHex: number;
  accentCss: string;
  textCss: string;
  bgCss: string;
  borderCss: string;
  subtitle: string;
  description: string;
}

export const BIN_ORDER: WasteCategory[] = ['special', 'dry', 'wet', 'sanitary'];

export const BIN_META: Record<WasteCategory, BinMeta> = {
  wet: {
    code: 'wet',
    label: 'Wet Waste',
    shortLabel: 'Wet',
    colourName: 'Green',
    shellHex: 0x1b5e42,
    lidHex: 0x227553,
    accentHex: 0x3bc283,
    accentCss: '#3bc283',
    textCss: '#5cd69d',
    bgCss: '#0f241b',
    borderCss: '#224f3c',
    subtitle: 'Food · Peels · Grounds · Yard',
    description: 'Food and other biodegradable waste',
  },
  dry: {
    code: 'dry',
    label: 'Dry Waste',
    shortLabel: 'Dry',
    colourName: 'Blue',
    shellHex: 0x1e4d6e,
    lidHex: 0x26618a,
    accentHex: 0x4ca2df,
    accentCss: '#4ca2df',
    textCss: '#6dbaf0',
    bgCss: '#10202b',
    borderCss: '#234861',
    subtitle: 'Paper · Plastic · Glass · Metal',
    description: 'Paper, plastic, metal, glass, recyclables',
  },
  sanitary: {
    code: 'sanitary',
    label: 'Sanitary Waste',
    shortLabel: 'Sanitary',
    colourName: 'Red',
    shellHex: 0x7d2327,
    lidHex: 0x992b30,
    accentHex: 0xe35458,
    accentCss: '#e35458',
    textCss: '#f28588',
    bgCss: '#291315',
    borderCss: '#5e2328',
    subtitle: 'Diapers · Napkins (Wrapped)',
    description: 'Diapers, sanitary napkins (wrapped)',
  },
  special: {
    code: 'special',
    label: 'Special Waste',
    shortLabel: 'Special',
    colourName: 'Black',
    shellHex: 0x22262a,
    lidHex: 0x32383e,
    accentHex: 0xc2ccd4,
    accentCss: '#9aa5b1',
    textCss: '#cfd7df',
    bgCss: '#171a1d',
    borderCss: '#394047',
    subtitle: 'Batteries · Bulbs · E-Waste · Meds',
    description: 'Batteries, bulbs, e-waste, expired medicines, chemicals',
  },
};

export interface WasteItem {
  id: string;
  name: string;
  category: WasteCategory;
  stream: MaterialStream;
  weightGrams: number;
  meshKind: MeshKind;
  primaryColor: string;
  secondaryColor: string;
  confidence: number; // 0..100 AI classification confidence
  spectralSignature: string;
  preparationTip: string;
  landfillTime: string;
  recoveryOutcome: string;
  co2SavedKg: number;
  energySavedKwh: number;
  waterSavedLiters: number;
  compostYieldGrams: number;
  methanePreventedGrams: number;
  isCustom?: boolean;
  reasoning?: string;
  warning?: string | null;
  sourceName?: string;
  sourceUrl?: string;
  verified?: boolean;
}

export const WASTE_CATALOG: WasteItem[] = [
  // ── 10 DRY WASTE ITEMS (Recyclables) ──────────────────────────────────────
  {
    id: 'pet-bottle',
    name: 'Plastic PET Bottle',
    category: 'dry',
    stream: 'Plastic',
    weightGrams: 24,
    meshKind: 'pet-bottle',
    primaryColor: '#7ec4e8',
    secondaryColor: '#256b9c',
    confidence: 99.2,
    spectralSignature: 'NIR 1660 nm · PET resin #1',
    preparationTip: 'Empty liquid, rinse lightly, crush flat, and keep cap twisted on.',
    landfillTime: '450 years',
    recoveryOutcome: 'Spun into recycled polyester fiber or new food-grade bottle flakes.',
    co2SavedKg: 0.082,
    energySavedKwh: 0.31,
    waterSavedLiters: 1.8,
    compostYieldGrams: 0,
    methanePreventedGrams: 0,
  },
  {
    id: 'cardboard-box',
    name: 'Corrugated Cardboard Box',
    category: 'dry',
    stream: 'Paper & Cardboard',
    weightGrams: 180,
    meshKind: 'cardboard-box',
    primaryColor: '#b98f61',
    secondaryColor: '#8d663f',
    confidence: 98.8,
    spectralSignature: 'RGB-VIS cellulose fiber · dry (<9% moisture)',
    preparationTip: 'Remove shipping tape and flatten completely to save collection volume.',
    landfillTime: '2 months (releases methane)',
    recoveryOutcome: 'Pulped into kraft linerboard within 4 to 6 weeks.',
    co2SavedKg: 0.54,
    energySavedKwh: 0.78,
    waterSavedLiters: 4.9,
    compostYieldGrams: 0,
    methanePreventedGrams: 12.4,
  },
  {
    id: 'aluminum-can',
    name: 'Aluminum Soda Can',
    category: 'dry',
    stream: 'Metal',
    weightGrams: 15,
    meshKind: 'aluminum-can',
    primaryColor: '#c9d3db',
    secondaryColor: '#4c7ea8',
    confidence: 99.6,
    spectralSignature: 'Eddy-current + metallic specular signature',
    preparationTip: 'Pour out sticky residue and give a quick rinse; crushing is optional.',
    landfillTime: '200 years',
    recoveryOutcome: 'Re-melted back onto store shelves in as little as 60 days using 95% less energy.',
    co2SavedKg: 0.142,
    energySavedKwh: 0.23,
    waterSavedLiters: 1.4,
    compostYieldGrams: 0,
    methanePreventedGrams: 0,
  },
  {
    id: 'glass-jar',
    name: 'Clear Glass Jar',
    category: 'dry',
    stream: 'Glass',
    weightGrams: 260,
    meshKind: 'glass-jar',
    primaryColor: '#d4e9e6',
    secondaryColor: '#7ca39c',
    confidence: 99.1,
    spectralSignature: 'Transmittance >88% · soda-lime silicate',
    preparationTip: 'Rinse clean and unscrew metal lid (recycle both in dry stream separately).',
    landfillTime: '1,000,000+ years',
    recoveryOutcome: 'Infinitely remeltable into cullet for new jars without losing clarity.',
    co2SavedKg: 0.088,
    energySavedKwh: 0.19,
    waterSavedLiters: 1.2,
    compostYieldGrams: 0,
    methanePreventedGrams: 0,
  },
  {
    id: 'newspaper',
    name: 'Daily Newspaper Stack',
    category: 'dry',
    stream: 'Paper & Cardboard',
    weightGrams: 120,
    meshKind: 'newspaper',
    primaryColor: '#cfd2cc',
    secondaryColor: '#69706c',
    confidence: 98.4,
    spectralSignature: 'NIR lignin profile · dry newsprint pulp',
    preparationTip: 'Keep dry and away from grease or wet food splashes.',
    landfillTime: '6 weeks (anaerobic gas)',
    recoveryOutcome: 'De-inked and pressed into recycled newsprint or cellulose insulation.',
    co2SavedKg: 0.36,
    energySavedKwh: 0.49,
    waterSavedLiters: 3.1,
    compostYieldGrams: 0,
    methanePreventedGrams: 8.1,
  },
  {
    id: 'steel-tin',
    name: 'Steel Soup Tin',
    category: 'dry',
    stream: 'Metal',
    weightGrams: 75,
    meshKind: 'steel-tin',
    primaryColor: '#98a6b0',
    secondaryColor: '#c95c48',
    confidence: 99.3,
    spectralSignature: 'Ferromagnetic alloy · tinplate cylinder',
    preparationTip: 'Rinse food residue, tuck sharp lid inside, and place in dry stream.',
    landfillTime: '50 years',
    recoveryOutcome: 'Pulled by overhead magnets and smelted into structural steel or new cans.',
    co2SavedKg: 0.135,
    energySavedKwh: 0.28,
    waterSavedLiters: 1.6,
    compostYieldGrams: 0,
    methanePreventedGrams: 0,
  },
  {
    id: 'milk-carton',
    name: 'Beverage Carton (Tetra)',
    category: 'dry',
    stream: 'Paper & Cardboard',
    weightGrams: 38,
    meshKind: 'milk-carton',
    primaryColor: '#e4ecf0',
    secondaryColor: '#3074a8',
    confidence: 96.7,
    spectralSignature: 'Multi-layer fiber + foil barrier (dry)',
    preparationTip: 'Drain completely, rinse once, and flatten with spout closed.',
    landfillTime: '5 years',
    recoveryOutcome: 'Hydro-pulped to recover long paper fibers and compressed poly-Al boards.',
    co2SavedKg: 0.095,
    energySavedKwh: 0.16,
    waterSavedLiters: 1.5,
    compostYieldGrams: 0,
    methanePreventedGrams: 2.3,
  },
  {
    id: 'shampoo-bottle',
    name: 'HDPE Shampoo Bottle',
    category: 'dry',
    stream: 'Plastic',
    weightGrams: 52,
    meshKind: 'shampoo-bottle',
    primaryColor: '#6da5b5',
    secondaryColor: '#2f5361',
    confidence: 98.9,
    spectralSignature: 'NIR 1730 nm · HDPE resin #2',
    preparationTip: 'Rinse residual soap thoroughly so it does not contaminate paper bales.',
    landfillTime: '400 years',
    recoveryOutcome: 'Granulated into durable outdoor lumber, piping, and rigid containers.',
    co2SavedKg: 0.118,
    energySavedKwh: 0.42,
    waterSavedLiters: 2.2,
    compostYieldGrams: 0,
    methanePreventedGrams: 0,
  },
  {
    id: 'plastic-container',
    name: 'Clean Plastic Food Tub',
    category: 'dry',
    stream: 'Plastic',
    weightGrams: 42,
    meshKind: 'plastic-container',
    primaryColor: '#dbe5eb',
    secondaryColor: '#4c88b5',
    confidence: 97.4,
    spectralSignature: 'NIR 1690 nm · PP resin #5',
    preparationTip: 'Wash out oils and dairy before tossing in dry recycling.',
    landfillTime: '300 years',
    recoveryOutcome: 'Shredded and molded into automotive parts, crates, and garden planters.',
    co2SavedKg: 0.091,
    energySavedKwh: 0.34,
    waterSavedLiters: 1.9,
    compostYieldGrams: 0,
    methanePreventedGrams: 0,
  },
  {
    id: 'bubble-wrap',
    name: 'Bubble Wrap Mailing Film',
    category: 'dry',
    stream: 'Plastic',
    weightGrams: 18,
    meshKind: 'bubble-wrap',
    primaryColor: '#d0dce3',
    secondaryColor: '#8ba4b5',
    confidence: 95.8,
    spectralSignature: 'Flexible LDPE film #4 · dry',
    preparationTip: 'Keep clean and bundle with soft plastic films to avoid conveyor jams.',
    landfillTime: '500 years',
    recoveryOutcome: 'Reprocessed into composite decking and flexible packaging liners.',
    co2SavedKg: 0.049,
    energySavedKwh: 0.19,
    waterSavedLiters: 0.9,
    compostYieldGrams: 0,
    methanePreventedGrams: 0,
  },

  // ── 10 WET WASTE ITEMS (Organics & Compostables) ──────────────────────────
  {
    id: 'banana-peel',
    name: 'Banana Peel',
    category: 'wet',
    stream: 'Food Organics',
    weightGrams: 120,
    meshKind: 'banana-peel',
    primaryColor: '#d9b53b',
    secondaryColor: '#5c471b',
    confidence: 99.5,
    spectralSignature: 'High moisture (78%) · organic chlorophyll/starch',
    preparationTip: 'Place directly in wet compost bin without any plastic stickers.',
    landfillTime: '2 years (methane emission)',
    recoveryOutcome: 'Turns into potassium-rich humus compost in 4 to 6 weeks.',
    co2SavedKg: 0.096,
    energySavedKwh: 0.06,
    waterSavedLiters: 0.6,
    compostYieldGrams: 54,
    methanePreventedGrams: 8.6,
  },
  {
    id: 'coffee-grounds',
    name: 'Coffee Grounds & Filter',
    category: 'wet',
    stream: 'Food Organics',
    weightGrams: 85,
    meshKind: 'coffee-grounds',
    primaryColor: '#4e3628',
    secondaryColor: '#c9bba6',
    confidence: 98.7,
    spectralSignature: 'Moisture 62% · nitrogen-rich organic matter',
    preparationTip: 'Unbleached paper filters break down smoothly alongside wet grounds.',
    landfillTime: '6 months (acidic runoff)',
    recoveryOutcome: 'Feeds beneficial microbes and adds nitrogen to finished compost.',
    co2SavedKg: 0.072,
    energySavedKwh: 0.05,
    waterSavedLiters: 0.4,
    compostYieldGrams: 46,
    methanePreventedGrams: 6.1,
  },
  {
    id: 'apple-core',
    name: 'Apple Core',
    category: 'wet',
    stream: 'Food Organics',
    weightGrams: 95,
    meshKind: 'apple-core',
    primaryColor: '#d8cfa5',
    secondaryColor: '#b54537',
    confidence: 99.1,
    spectralSignature: 'Moisture 84% · fructose & cellulose tissue',
    preparationTip: 'Remove adhesive produce stickers before composting.',
    landfillTime: '2 months (anaerobic)',
    recoveryOutcome: 'Rapidly biodegrades into balanced soil amendment in 3 to 5 weeks.',
    co2SavedKg: 0.078,
    energySavedKwh: 0.04,
    waterSavedLiters: 0.5,
    compostYieldGrams: 38,
    methanePreventedGrams: 6.9,
  },
  {
    id: 'veg-trimmings',
    name: 'Vegetable Trimmings',
    category: 'wet',
    stream: 'Food Organics',
    weightGrams: 210,
    meshKind: 'veg-trimmings',
    primaryColor: '#4e8f56',
    secondaryColor: '#d97a38',
    confidence: 98.9,
    spectralSignature: 'Moisture 86% · mixed green biomass',
    preparationTip: 'Chop fibrous stems slightly smaller to accelerate aerobic composting.',
    landfillTime: '3 months (methane)',
    recoveryOutcome: 'Converted to nutrient-dense urban farm compost or biogas feedstock.',
    co2SavedKg: 0.168,
    energySavedKwh: 0.11,
    waterSavedLiters: 1.1,
    compostYieldGrams: 84,
    methanePreventedGrams: 15.2,
  },
  {
    id: 'eggshells',
    name: 'Crushed Eggshells',
    category: 'wet',
    stream: 'Food Organics',
    weightGrams: 48,
    meshKind: 'eggshells',
    primaryColor: '#e8e2d5',
    secondaryColor: '#c4baa6',
    confidence: 97.9,
    spectralSignature: 'Calcium carbonate shell · organic membrane',
    preparationTip: 'Crush coarsely so shells release calcium into compost faster.',
    landfillTime: '1 to 3 years',
    recoveryOutcome: 'Balances compost pH and enriches soil with bio-available calcium.',
    co2SavedKg: 0.031,
    energySavedKwh: 0.02,
    waterSavedLiters: 0.2,
    compostYieldGrams: 29,
    methanePreventedGrams: 1.8,
  },
  {
    id: 'cooked-rice',
    name: 'Leftover Cooked Rice',
    category: 'wet',
    stream: 'Food Organics',
    weightGrams: 190,
    meshKind: 'cooked-rice',
    primaryColor: '#ece9de',
    secondaryColor: '#b9b49e',
    confidence: 98.6,
    spectralSignature: 'Moisture 68% · gelatinized starch',
    preparationTip: 'Drain excess sauces and route to municipal anaerobic digestion/wet bin.',
    landfillTime: '4 months (high methane)',
    recoveryOutcome: 'Captured in biodigesters to generate clean renewable biogas & digestate.',
    co2SavedKg: 0.185,
    energySavedKwh: 0.14,
    waterSavedLiters: 0.9,
    compostYieldGrams: 76,
    methanePreventedGrams: 17.8,
  },
  {
    id: 'orange-peels',
    name: 'Citrus & Orange Peels',
    category: 'wet',
    stream: 'Food Organics',
    weightGrams: 110,
    meshKind: 'orange-peels',
    primaryColor: '#d97b29',
    secondaryColor: '#e6c596',
    confidence: 99.0,
    spectralSignature: 'Moisture 73% · limonene citrus oil',
    preparationTip: 'Mix well with dry browns in municipal hot-compost streams.',
    landfillTime: '6 months',
    recoveryOutcome: 'Processed cleanly in commercial composting into aromatic soil mulch.',
    co2SavedKg: 0.088,
    energySavedKwh: 0.05,
    waterSavedLiters: 0.5,
    compostYieldGrams: 44,
    methanePreventedGrams: 7.4,
  },
  {
    id: 'tea-leaves',
    name: 'Used Loose Tea Leaves',
    category: 'wet',
    stream: 'Food Organics',
    weightGrams: 45,
    meshKind: 'tea-leaves',
    primaryColor: '#485939',
    secondaryColor: '#2d3624',
    confidence: 98.2,
    spectralSignature: 'Moisture 74% · tannin-rich leaf fiber',
    preparationTip: 'Empty plastic-free tea bags or compost loose leaves directly.',
    landfillTime: '4 weeks',
    recoveryOutcome: 'Boosts moisture retention and nitrogen content in garden compost.',
    co2SavedKg: 0.036,
    energySavedKwh: 0.02,
    waterSavedLiters: 0.2,
    compostYieldGrams: 22,
    methanePreventedGrams: 3.1,
  },
  {
    id: 'stale-bread',
    name: 'Stale Bread Slices',
    category: 'wet',
    stream: 'Food Organics',
    weightGrams: 130,
    meshKind: 'stale-bread',
    primaryColor: '#bf925a',
    secondaryColor: '#e3d0b1',
    confidence: 97.6,
    spectralSignature: 'Baked grain carbohydrate · wet food stream',
    preparationTip: 'Remove twist ties and plastic bakery bags before binning.',
    landfillTime: '3 months (methane)',
    recoveryOutcome: 'High-energy substrate for anaerobic biogas generators and compost.',
    co2SavedKg: 0.124,
    energySavedKwh: 0.09,
    waterSavedLiters: 0.7,
    compostYieldGrams: 59,
    methanePreventedGrams: 11.4,
  },
  {
    id: 'leaf-clippings',
    name: 'Garden Leaf Clippings',
    category: 'wet',
    stream: 'Yard & Botanical',
    weightGrams: 160,
    meshKind: 'leaf-clippings',
    primaryColor: '#3f7d47',
    secondaryColor: '#7a5a32',
    confidence: 99.4,
    spectralSignature: 'Botanical chlorophyll · organic fiber',
    preparationTip: 'Keep free of soil stones, pet waste, and synthetic plant tags.',
    landfillTime: '6 to 12 months',
    recoveryOutcome: 'Shredded and cured into structural leaf mold and urban park mulch.',
    co2SavedKg: 0.128,
    energySavedKwh: 0.08,
    waterSavedLiters: 0.8,
    compostYieldGrams: 88,
    methanePreventedGrams: 10.6,
  },
];

/**
 * Additional Sanitary (Red) and Special (Black) items matching CLAUDE.md bins & test cases.
 * Displayed alongside WASTE_CATALOG in the interactive lab without changing the 20-item core catalog contract.
 */
export const SANITARY_AND_SPECIAL_CATALOG: WasteItem[] = [
  {
    id: 'used-sanitary-pad',
    name: 'Used Sanitary Pad',
    category: 'sanitary',
    stream: 'Sanitary & Hygiene',
    weightGrams: 35,
    meshKind: 'sanitary-wrap',
    primaryColor: '#e3d5d5',
    secondaryColor: '#c9494d',
    confidence: 98.4,
    spectralSignature: 'Sanitary cellulose/polymer composite (wrapped)',
    preparationTip: 'Wrap securely in newspaper or a disposal pouch and place in the Red sanitary bin.',
    landfillTime: '500–800 years (if unsegregated)',
    recoveryOutcome: 'Collected separately for safe thermal treatment or authorized sanitary disposal.',
    co2SavedKg: 0.04,
    energySavedKwh: 0.03,
    waterSavedLiters: 0.4,
    compostYieldGrams: 0,
    methanePreventedGrams: 0,
    verified: false,
  },
  {
    id: 'used-diaper',
    name: 'Used Diaper',
    category: 'sanitary',
    stream: 'Sanitary & Hygiene',
    weightGrams: 140,
    meshKind: 'diaper-wrap',
    primaryColor: '#d9dfe6',
    secondaryColor: '#cc4a4e',
    confidence: 98.1,
    spectralSignature: 'Super-absorbent polymer · wrapped hygiene waste',
    preparationTip: 'Wrap tightly in newspaper before placing in the Red sanitary waste bin.',
    landfillTime: '450 years (if mixed)',
    recoveryOutcome: 'Diverted from dry/wet streams to prevent contamination; sent to safe sanitary processing.',
    co2SavedKg: 0.06,
    energySavedKwh: 0.05,
    waterSavedLiters: 0.6,
    compostYieldGrams: 0,
    methanePreventedGrams: 0,
    verified: false,
  },
  {
    id: 'used-battery',
    name: 'Used Battery',
    category: 'special',
    stream: 'Special & Hazardous',
    weightGrams: 28,
    meshKind: 'battery',
    primaryColor: '#2c3136',
    secondaryColor: '#d99e32',
    confidence: 99.1,
    spectralSignature: 'Electrochemical cell · heavy metals present',
    preparationTip: 'Keep dry, tape terminals if damaged, and place in the Black special waste bin.',
    landfillTime: '100+ years (toxic leachate risk)',
    recoveryOutcome: 'Recovered for zinc, manganese, lithium, and safe neutralization at e-waste facilities.',
    co2SavedKg: 0.16,
    energySavedKwh: 0.35,
    waterSavedLiters: 3.2,
    compostYieldGrams: 0,
    methanePreventedGrams: 0,
    warning: 'Do not crush or burn batteries; they contain hazardous chemicals.',
    verified: false,
  },
  {
    id: 'expired-tablets',
    name: 'Expired Tablets',
    category: 'special',
    stream: 'Special & Hazardous',
    weightGrams: 22,
    meshKind: 'medicine-strip',
    primaryColor: '#c9d1d9',
    secondaryColor: '#9b4f4f',
    confidence: 97.8,
    spectralSignature: 'Blister-pack pharmaceutical compound',
    preparationTip: 'Keep tablets in original blister strips and drop in the Black special waste bin.',
    landfillTime: 'Persistent chemical risk',
    recoveryOutcome: 'Safely incinerated at authorized hazardous-waste centres to protect groundwater.',
    co2SavedKg: 0.05,
    energySavedKwh: 0.06,
    waterSavedLiters: 2.5,
    compostYieldGrams: 0,
    methanePreventedGrams: 0,
    warning: 'Never flush medicines down sinks or toilets.',
    verified: false,
  },
  {
    id: 'old-phone-charger',
    name: 'Old Phone Charger',
    category: 'special',
    stream: 'Special & Hazardous',
    weightGrams: 68,
    meshKind: 'charger-cable',
    primaryColor: '#2e343b',
    secondaryColor: '#98a4b0',
    confidence: 98.6,
    spectralSignature: 'E-waste polymer cable + copper/PCB brick',
    preparationTip: 'Coil neatly and hand over via the Black special/e-waste stream.',
    landfillTime: '1,000+ years (non-biodegradable)',
    recoveryOutcome: 'Dismantled to recover copper wire, electronics, and rigid plastics safely.',
    co2SavedKg: 0.24,
    energySavedKwh: 0.58,
    waterSavedLiters: 2.9,
    compostYieldGrams: 0,
    methanePreventedGrams: 0,
    verified: false,
  },
  {
    id: 'broken-tube-light',
    name: 'Broken Tube Light',
    category: 'special',
    stream: 'Special & Hazardous',
    weightGrams: 190,
    meshKind: 'tube-light',
    primaryColor: '#dce6ec',
    secondaryColor: '#8d9aa6',
    confidence: 97.2,
    spectralSignature: 'Fluorescent glass + mercury phosphor trace',
    preparationTip: 'Wrap carefully in thick newspaper, label as broken glass/tube light, and place in the Black special bin.',
    landfillTime: 'Non-biodegradable (mercury hazard)',
    recoveryOutcome: 'Processed at hazardous lamp recyclers so mercury vapour is captured safely.',
    co2SavedKg: 0.19,
    energySavedKwh: 0.29,
    waterSavedLiters: 3.8,
    compostYieldGrams: 0,
    methanePreventedGrams: 0,
    warning: 'Contains trace mercury — never place with ordinary dry glass.',
    verified: false,
  },
];

export const ALL_CATALOG_ITEMS: WasteItem[] = [
  ...WASTE_CATALOG,
  ...SANITARY_AND_SPECIAL_CATALOG,
];

export function findWasteItemById(id: string): WasteItem | undefined {
  return ALL_CATALOG_ITEMS.find((item) => item.id === id);
}
