import { calculateItemImpact } from '../data/impactFactors';
import {
  ALL_CATALOG_ITEMS,
  BIN_META,
  type MaterialStream,
  type WasteCategory,
  type WasteItem,
} from '../data/wasteCatalog';

export interface ParsedWasteEntry {
  rawName: string;
  weightGrams?: number;
  category?: WasteCategory;
  stream?: MaterialStream;
}

export interface FileParseResult {
  format: 'txt' | 'json';
  entries: ParsedWasteEntry[];
  matchedItems: WasteItem[];
  explicitCustomItems: WasteItem[];
  unknownEntries: ParsedWasteEntry[];
  warnings: string[];
  error?: string;
}

const MAX_UPLOAD_ITEMS = 50;

const VALID_STREAMS: MaterialStream[] = [
  'Plastic',
  'Paper & Cardboard',
  'Metal',
  'Glass',
  'Food Organics',
  'Yard & Botanical',
  'Sanitary & Hygiene',
  'Special & Hazardous',
];

const VALID_CATEGORIES: WasteCategory[] = ['dry', 'wet', 'sanitary', 'special'];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ALIAS_MAP: Record<string, string> = {
  'pet bottle': 'pet-bottle',
  'water bottle': 'pet-bottle',
  'plastic bottle': 'pet-bottle',
  cardboard: 'cardboard-box',
  'cardboard box': 'cardboard-box',
  'shipping box': 'cardboard-box',
  'soda can': 'aluminum-can',
  'aluminum can': 'aluminum-can',
  'aluminium can': 'aluminum-can',
  'drink can': 'aluminum-can',
  'glass jar': 'glass-jar',
  jar: 'glass-jar',
  newspaper: 'newspaper',
  newsprint: 'newspaper',
  'soup tin': 'steel-tin',
  'steel can': 'steel-tin',
  'tin can': 'steel-tin',
  'milk carton': 'milk-carton',
  'tetra pak': 'milk-carton',
  'beverage carton': 'milk-carton',
  'shampoo bottle': 'shampoo-bottle',
  'hdpe bottle': 'shampoo-bottle',
  'plastic tub': 'plastic-container',
  'food container': 'plastic-container',
  'bubble wrap': 'bubble-wrap',
  'banana peel': 'banana-peel',
  'banana skin': 'banana-peel',
  'coffee grounds': 'coffee-grounds',
  'coffee filter': 'coffee-grounds',
  'apple core': 'apple-core',
  'vegetable scraps': 'veg-trimmings',
  'veggie scraps': 'veg-trimmings',
  'vegetable peelings': 'veg-trimmings',
  eggshell: 'eggshells',
  eggshells: 'eggshells',
  'cooked rice': 'cooked-rice',
  'leftover rice': 'cooked-rice',
  'orange peel': 'orange-peels',
  'orange peels': 'orange-peels',
  'citrus peel': 'orange-peels',
  'tea leaves': 'tea-leaves',
  'tea bag': 'tea-leaves',
  'stale bread': 'stale-bread',
  bread: 'stale-bread',
  'garden leaves': 'leaf-clippings',
  'leaf clippings': 'leaf-clippings',
  leaves: 'leaf-clippings',
  'sanitary pad': 'used-sanitary-pad',
  'sanitary napkin': 'used-sanitary-pad',
  diaper: 'used-diaper',
  battery: 'used-battery',
  'used battery': 'used-battery',
  'expired tablets': 'expired-tablets',
  'phone charger': 'old-phone-charger',
  'tube light': 'broken-tube-light',
  'broken tube light': 'broken-tube-light',
};

function findCatalogMatch(rawName: string): WasteItem | undefined {
  const norm = normalizeText(rawName);
  if (!norm) return undefined;

  const exact = ALL_CATALOG_ITEMS.find(
    (item) => normalizeText(item.name) === norm || normalizeText(item.id) === norm
  );
  if (exact) return exact;

  const aliasId = ALIAS_MAP[norm];
  if (aliasId) {
    return ALL_CATALOG_ITEMS.find((item) => item.id === aliasId);
  }

  if (norm.length >= 5) {
    for (const [alias, id] of Object.entries(ALIAS_MAP)) {
      if (norm.includes(alias)) {
        return ALL_CATALOG_ITEMS.find((item) => item.id === id);
      }
    }
  }

  return undefined;
}

function buildExplicitCustomItem(entry: ParsedWasteEntry, index: number): WasteItem {
  const category: WasteCategory =
    entry.category && VALID_CATEGORIES.includes(entry.category) ? entry.category : 'dry';
  const weightGrams = Math.max(5, Math.min(2000, Math.round(entry.weightGrams ?? 80)));
  const defaultStreamMap: Record<WasteCategory, MaterialStream> = {
    dry: 'Plastic',
    wet: 'Food Organics',
    sanitary: 'Sanitary & Hygiene',
    special: 'Special & Hazardous',
  };
  const stream =
    entry.stream && VALID_STREAMS.includes(entry.stream)
      ? entry.stream
      : defaultStreamMap[category];
  const meta = BIN_META[category];

  const impact = calculateItemImpact({
    name: entry.rawName,
    category,
    stream,
    weightGrams,
  });

  return {
    id: `upload-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    name: entry.rawName.slice(0, 60),
    category,
    stream,
    weightGrams,
    meshKind: 'custom-parcel',
    primaryColor: meta.accentCss,
    secondaryColor: '#1f292e',
    preparationTip:
      category === 'sanitary'
        ? 'Wrap securely before placing in the Red sanitary waste bin.'
        : category === 'special'
          ? 'Handle carefully and keep dry inside the Black special waste bin.'
          : category === 'dry'
            ? 'Ensure clean and dry before placing in the Blue dry bin.'
            : 'Remove non-organic stickers/bags before placing in the Green wet bin.',
    landfillTime: category === 'wet' ? '2–6 months (methane)' : 'Varies by material',
    recoveryOutcome:
      category === 'dry'
        ? 'Routed to dry recycling recovery.'
        : category === 'wet'
          ? 'Routed to composting / biogas recovery.'
          : category === 'sanitary'
            ? 'Safely contained for authorized sanitary disposal.'
            : 'Isolated for hazardous / e-waste recovery.',
    co2SavedKg: impact.co2AvoidedKg,
    energySavedKwh: impact.energySavedKwh,
    waterSavedLiters: impact.waterSavedLiters,
    compostYieldGrams: impact.compostYieldGrams,
    methanePreventedGrams: impact.methanePreventedGrams,
    isCustom: true,
  };
}

function resolveEntries(
  format: 'txt' | 'json',
  entries: ParsedWasteEntry[],
  initialWarnings: string[]
): FileParseResult {
  const warnings = [...initialWarnings];
  const matchedItems: WasteItem[] = [];
  const explicitCustomItems: WasteItem[] = [];
  const unknownEntries: ParsedWasteEntry[] = [];

  if (entries.length === 0) {
    return {
      format,
      entries: [],
      matchedItems: [],
      explicitCustomItems: [],
      unknownEntries: [],
      warnings,
      error: `No valid waste items were found in the ${format.toUpperCase()} file.`,
    };
  }

  let limitedEntries = entries;
  if (entries.length > MAX_UPLOAD_ITEMS) {
    warnings.push(`File had ${entries.length} entries; capped to the first ${MAX_UPLOAD_ITEMS}.`);
    limitedEntries = entries.slice(0, MAX_UPLOAD_ITEMS);
  }

  limitedEntries.forEach((entry, idx) => {
    if (entry.category) {
      explicitCustomItems.push(buildExplicitCustomItem(entry, idx));
      return;
    }

    const match = findCatalogMatch(entry.rawName);
    if (match) {
      const resolvedWeight =
        entry.weightGrams && entry.weightGrams > 0
          ? Math.round(entry.weightGrams)
          : match.weightGrams;
      const scaledImpact = calculateItemImpact({
        id: match.id,
        name: match.name,
        category: match.category,
        stream: match.stream,
        weightGrams: resolvedWeight,
      });
      const uniqueCopy: WasteItem = {
        ...match,
        id: `${match.id}-file-${idx}-${Date.now().toString(36).slice(-4)}`,
        weightGrams: resolvedWeight,
        co2SavedKg: scaledImpact.co2AvoidedKg,
        energySavedKwh: scaledImpact.energySavedKwh,
        waterSavedLiters: scaledImpact.waterSavedLiters,
        compostYieldGrams: scaledImpact.compostYieldGrams,
        methanePreventedGrams: scaledImpact.methanePreventedGrams,
      };
      matchedItems.push(uniqueCopy);
    } else {
      unknownEntries.push(entry);
    }
  });

  return {
    format,
    entries: limitedEntries,
    matchedItems,
    explicitCustomItems,
    unknownEntries,
    warnings,
  };
}

export function parseTxtWasteFile(content: string): FileParseResult {
  const warnings: string[] = [];
  const entries: ParsedWasteEntry[] = [];

  const lines = content.split(/\r?\n/);
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//')) continue;

    const parts = trimmed.includes(',') ? trimmed.split(',') : [trimmed];
    for (const part of parts) {
      const cleaned = part
        .replace(/^[-*•]\s+/, '')
        .replace(/^\d+[.)]\s+/, '')
        .trim();
      if (!cleaned) continue;
      if (cleaned.length < 2) {
        warnings.push(`Skipped short token "${cleaned}".`);
        continue;
      }
      entries.push({ rawName: cleaned.slice(0, 100) });
    }
  }

  return resolveEntries('txt', entries, warnings);
}

export function parseJsonWasteFile(content: string): FileParseResult {
  const warnings: string[] = [];
  let parsed: unknown;

  try {
    parsed = JSON.parse(content);
  } catch {
    return {
      format: 'json',
      entries: [],
      matchedItems: [],
      explicitCustomItems: [],
      unknownEntries: [],
      warnings: [],
      error: 'Invalid JSON syntax. Please check commas, quotes, and brackets.',
    };
  }

  let list: unknown[] | null = null;
  if (Array.isArray(parsed)) {
    list = parsed;
  } else if (
    parsed &&
    typeof parsed === 'object' &&
    Array.isArray((parsed as Record<string, unknown>).items)
  ) {
    list = (parsed as Record<string, unknown>).items as unknown[];
  }

  if (!list) {
    return {
      format: 'json',
      entries: [],
      matchedItems: [],
      explicitCustomItems: [],
      unknownEntries: [],
      warnings: [],
      error: 'JSON must be an array of items or an object with an "items" array.',
    };
  }

  const entries: ParsedWasteEntry[] = [];
  list.forEach((raw, idx) => {
    if (typeof raw === 'string') {
      const clean = raw.trim();
      if (clean.length >= 2) {
        entries.push({ rawName: clean.slice(0, 100) });
      } else {
        warnings.push(`Skipped empty/short entry at index ${idx}.`);
      }
      return;
    }

    if (raw && typeof raw === 'object') {
      const obj = raw as Record<string, unknown>;
      const nameVal = obj.name ?? obj.item ?? obj.title;
      if (typeof nameVal !== 'string' || nameVal.trim().length < 2) {
        warnings.push(`Skipped entry at index ${idx} (missing "name").`);
        return;
      }

      const rawCat = typeof obj.category === 'string' ? obj.category.toLowerCase().trim() : undefined;
      const category: WasteCategory | undefined =
        rawCat && VALID_CATEGORIES.includes(rawCat as WasteCategory)
          ? (rawCat as WasteCategory)
          : undefined;

      const rawWeight = Number(obj.weightGrams ?? obj.weight);
      const weightGrams = Number.isFinite(rawWeight) && rawWeight > 0 ? rawWeight : undefined;

      const rawStream = typeof obj.stream === 'string' ? obj.stream.trim() : undefined;
      const stream =
        rawStream && VALID_STREAMS.includes(rawStream as MaterialStream)
          ? (rawStream as MaterialStream)
          : undefined;

      entries.push({
        rawName: nameVal.trim().slice(0, 100),
        weightGrams,
        category,
        stream,
      });
      return;
    }

    warnings.push(`Skipped unsupported entry at index ${idx}.`);
  });

  return resolveEntries('json', entries, warnings);
}

export function parseWasteUploadFile(fileName: string, content: string): FileParseResult {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.json')) {
    return parseJsonWasteFile(content);
  }
  if (lower.endsWith('.txt')) {
    return parseTxtWasteFile(content);
  }

  const trimmed = content.trim();
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    return parseJsonWasteFile(content);
  }
  return parseTxtWasteFile(content);
}

export const SAMPLE_TXT_CONTENT = `# Data Dynamos waste list example (.txt)
Plastic PET Bottle
Banana Peel
Corrugated Cardboard Box
Coffee Grounds
Aluminum Soda Can
Orange Peels
Clear Glass Jar
Apple Core
`;

export const SAMPLE_JSON_CONTENT = JSON.stringify(
  {
    items: [
      'Plastic PET Bottle',
      'Newspaper',
      { name: 'Aluminum Soda Can', weightGrams: 16 },
      { name: 'Banana Peel', weightGrams: 125 },
      { name: 'Coffee Grounds' },
      { name: 'Mango Peel', category: 'wet', weightGrams: 95 },
    ],
  },
  null,
  2
);
