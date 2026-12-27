import { INITIAL_GUIDE_ITEMS } from '../data/guideItems.ts';
import { BIN_META, type WasteCategory, type WasteItem } from '../data/wasteCatalog.ts';

export type WasteFolderId = WasteCategory | 'unknown';

export interface UnknownGuideEntry {
  id: string;
  name: string;
  reason: string;
  prepare: string;
  warning: string | null;
  sourceName: string;
  isConditional: boolean;
}

export interface WasteFolderDescriptor {
  id: WasteFolderId;
  number: string;
  label: string;
  shortLabel: string;
  subtitle: string;
  colourLabel: string;
  accentCss: string;
  textCss: string;
  bgCss: string;
  borderCss: string;
  shellBg: string;
  shellBorder: string;
  flapFill: string;
  flapStroke: string;
  cardFill: string;
  cardStroke: string;
  cardLineFill: string;
  isUnknown: boolean;
}

export const WASTE_FOLDER_ORDER: readonly WasteFolderId[] = [
  'dry',
  'wet',
  'sanitary',
  'special',
  'unknown',
];

export const WASTE_FOLDERS: readonly WasteFolderDescriptor[] = [
  {
    id: 'dry',
    number: '01',
    label: BIN_META.dry.label,
    shortLabel: BIN_META.dry.shortLabel,
    subtitle: 'Paper · Plastic · Glass · Metal',
    colourLabel: 'Blue Bin',
    accentCss: BIN_META.dry.accentCss,
    textCss: BIN_META.dry.textCss,
    bgCss: BIN_META.dry.bgCss,
    borderCss: BIN_META.dry.borderCss,
    shellBg: '#0c1c26',
    shellBorder: 'rgba(76, 162, 223, 0.34)',
    flapFill: 'rgba(26, 78, 114, 0.42)',
    flapStroke: 'rgba(109, 186, 240, 0.62)',
    cardFill: '#eaf4fc',
    cardStroke: '#bddcf3',
    cardLineFill: '#a8cfec',
    isUnknown: false,
  },
  {
    id: 'wet',
    number: '02',
    label: BIN_META.wet.label,
    shortLabel: BIN_META.wet.shortLabel,
    subtitle: 'Food · Peels · Grounds · Yard',
    colourLabel: 'Green Bin',
    accentCss: BIN_META.wet.accentCss,
    textCss: BIN_META.wet.textCss,
    bgCss: BIN_META.wet.bgCss,
    borderCss: BIN_META.wet.borderCss,
    shellBg: '#0c2017',
    shellBorder: 'rgba(59, 194, 131, 0.36)',
    flapFill: 'rgba(26, 94, 65, 0.42)',
    flapStroke: 'rgba(92, 214, 157, 0.62)',
    cardFill: '#e8f7f0',
    cardStroke: '#b9e6d0',
    cardLineFill: '#9fd9bc',
    isUnknown: false,
  },
  {
    id: 'sanitary',
    number: '03',
    label: BIN_META.sanitary.label,
    shortLabel: BIN_META.sanitary.shortLabel,
    subtitle: 'Diapers · Napkins (Wrapped)',
    colourLabel: 'Red Bin',
    accentCss: BIN_META.sanitary.accentCss,
    textCss: BIN_META.sanitary.textCss,
    bgCss: BIN_META.sanitary.bgCss,
    borderCss: BIN_META.sanitary.borderCss,
    shellBg: '#261013',
    shellBorder: 'rgba(227, 84, 88, 0.36)',
    flapFill: 'rgba(122, 34, 40, 0.42)',
    flapStroke: 'rgba(242, 133, 136, 0.62)',
    cardFill: '#fcecee',
    cardStroke: '#f0c2c5',
    cardLineFill: '#e7adb1',
    isUnknown: false,
  },
  {
    id: 'special',
    number: '04',
    label: BIN_META.special.label,
    shortLabel: BIN_META.special.shortLabel,
    subtitle: 'E-waste · Batteries · Sharps',
    colourLabel: 'Black / Yellow Bin',
    accentCss: '#e6b84c',
    textCss: '#f3cf75',
    bgCss: '#1e1b11',
    borderCss: '#5b4b22',
    shellBg: '#171611',
    shellBorder: 'rgba(230, 184, 76, 0.38)',
    flapFill: 'rgba(78, 63, 24, 0.46)',
    flapStroke: 'rgba(243, 207, 117, 0.6)',
    cardFill: '#fbf5e5',
    cardStroke: '#ebd9a7',
    cardLineFill: '#dfc888',
    isUnknown: false,
  },
  {
    id: 'unknown',
    number: '05',
    label: 'Unknown / Unsettled',
    shortLabel: 'Unknown',
    subtitle: 'Needs local check · Safety hold',
    colourLabel: 'No Bin Assigned',
    accentCss: '#94a8b3',
    textCss: '#c6d6de',
    bgCss: '#151c1f',
    borderCss: '#38484f',
    shellBg: '#11171a',
    shellBorder: 'rgba(148, 168, 179, 0.34)',
    flapFill: 'rgba(54, 69, 77, 0.42)',
    flapStroke: 'rgba(198, 214, 222, 0.52)',
    cardFill: '#edf1f3',
    cardStroke: '#cfd8dd',
    cardLineFill: '#bac6cd',
    isUnknown: true,
  },
];

/**
 * Extracts real items from the Chennai waste guide that have an unsettled (`bin: null`)
 * rule, ensuring the Unknown folder reflects real guidance records with zero mock data.
 */
export function getUnknownGuideEntries(): UnknownGuideEntry[] {
  const entries: UnknownGuideEntry[] = [];
  for (const item of INITIAL_GUIDE_ITEMS) {
    const nullOutcome = item.outcomes.find((outcome) => outcome.bin === null);
    if (!nullOutcome) continue;
    const isConditional = item.outcomes.some((outcome) => outcome.bin !== null);
    entries.push({
      id: item.id,
      name: isConditional ? `${item.name} (${nullOutcome.label})` : item.name,
      reason: nullOutcome.reason,
      prepare: nullOutcome.prepare,
      warning: nullOutcome.warning,
      sourceName: nullOutcome.source_name,
      isConditional,
    });
  }
  return entries;
}

export type CatalogFilterValue = 'all' | WasteCategory | 'remaining' | 'unknown';

export function getVisibleFolderIds(filter: CatalogFilterValue): WasteFolderId[] {
  if (filter === 'all') return [...WASTE_FOLDER_ORDER];
  if (filter === 'remaining') return ['dry', 'wet', 'sanitary', 'special', 'unknown'];
  if (filter === 'unknown') return ['unknown'];
  return [filter];
}

export function getFolderItems(
  folderId: WasteFolderId,
  catalogItems: readonly WasteItem[],
  sortedIdSet: ReadonlySet<string>,
  filter: CatalogFilterValue
): WasteItem[] {
  if (folderId === 'unknown') return [];
  return catalogItems.filter((item) => {
    if (item.category !== folderId) return false;
    if (filter === 'remaining') return !sortedIdSet.has(item.id);
    return true;
  });
}

export type FolderVisualState = 'closed' | 'open' | 'retracting';
export type FolderStateMap = Partial<Record<WasteFolderId, FolderVisualState>>;

/** Delay after mouse leaves an opened folder before files start sliding back inside. */
export const FOLDER_AUTO_CLOSE_DELAY_MS = 1000;

/** Time allotted for fanned files to return inside before the front flap closes. */
export const FOLDER_CARDS_RETRACT_MS = 480;

export function getFolderVisualState(
  states: FolderStateMap,
  folderId: WasteFolderId
): FolderVisualState {
  return states[folderId] ?? 'closed';
}

export function transitionOpenFolder(
  states: FolderStateMap,
  folderId: WasteFolderId
): { next: FolderStateMap; startedRetracting: WasteFolderId[] } {
  const next: FolderStateMap = { ...states };
  const startedRetracting: WasteFolderId[] = [];
  for (const key of Object.keys(next) as WasteFolderId[]) {
    if (key !== folderId && next[key] === 'open') {
      next[key] = 'retracting';
      startedRetracting.push(key);
    }
  }
  next[folderId] = 'open';
  return { next, startedRetracting };
}

export function transitionRetractFolder(
  states: FolderStateMap,
  folderId: WasteFolderId
): FolderStateMap {
  if (states[folderId] !== 'open') return states;
  return { ...states, [folderId]: 'retracting' };
}

export function transitionCloseFolder(
  states: FolderStateMap,
  folderId: WasteFolderId
): FolderStateMap {
  if (states[folderId] !== 'retracting') return states;
  const next: FolderStateMap = { ...states };
  delete next[folderId];
  return next;
}

