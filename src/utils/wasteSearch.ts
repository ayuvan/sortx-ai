import { BIN_META, type WasteCategory } from '../data/wasteCatalog.ts';
import type { GuideItem, GuideOutcome } from '../data/guideItems.ts';

export interface FoundResponse {
  status: 'found';
  item: {
    id: string;
    name: string;
    verified: boolean;
  };
  result: {
    bin: WasteCategory;
    colour: string;
    reason: string;
    prepare: string;
    warning: string | null;
    source_name: string | null;
    source_url: string | null;
  };
}

export interface QuestionResponse {
  status: 'question';
  item: {
    id: string;
    name: string;
    verified: boolean;
  };
  question: string;
  options: Array<{ answer: string; label: string }>;
}

export interface ChooseResponse {
  status: 'choose';
  matches: Array<{ id: string; name: string }>;
}

export interface UnknownResponse {
  status: 'unknown';
  query: string;
  message: string;
  item?: {
    id: string;
    name: string;
    verified: boolean;
  };
}

export type GuideSearchResponse =
  | FoundResponse
  | QuestionResponse
  | ChooseResponse
  | UnknownResponse;

/**
 * Cleans text per CLAUDE.md Section 6:
 * lowercase, trim, remove punctuation, collapse spaces.
 * \p{L}, \p{M} and \p{N} mean letters, vowel signs and digits in any script, so Tamil works.
 */
export function cleanSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Simple English plural normalization for whole-word matching.
 */
function singularizeToken(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('ies') && word.length > 4) return `${word.slice(0, -3)}y`;
  if (word.endsWith('es') && (word.endsWith('ches') || word.endsWith('shes') || word.endsWith('xes') || word.endsWith('sses'))) {
    return word.slice(0, -2);
  }
  if (word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

function tokenize(input: string): string[] {
  const cleaned = cleanSearchText(input);
  if (!cleaned) return [];
  return cleaned.split(' ').map(singularizeToken);
}

function phraseForms(item: GuideItem): string[] {
  return [item.name, ...item.aliases].map(cleanSearchText).filter(Boolean);
}

function phraseTokenLists(item: GuideItem): string[][] {
  return [item.name, ...item.aliases].map(tokenize).filter((t) => t.length > 0);
}

/**
 * Formats a single resolved outcome per CLAUDE.md Section 5.
 * If bin is null, returns `unknown` ("Not sure") so we never guess a bin.
 */
export function formatOutcomeResponse(
  item: GuideItem,
  outcome: GuideOutcome,
  queryForUnknown: string
): FoundResponse | UnknownResponse {
  if (!outcome.bin) {
    return {
      status: 'unknown',
      query: queryForUnknown,
      message: [outcome.reason, outcome.prepare, outcome.warning].filter(Boolean).join(' '),
      item: {
        id: item.id,
        name: item.name,
        verified: item.verified,
      },
    };
  }

  return {
    status: 'found',
    item: {
      id: item.id,
      name: item.name,
      verified: item.verified,
    },
    result: {
      bin: outcome.bin,
      colour: BIN_META[outcome.bin].colourName.toLowerCase(),
      reason: outcome.reason,
      prepare: outcome.prepare,
      warning: outcome.warning,
      // Without a link there is no real source to show yet.
      source_name: outcome.source_url ? outcome.source_name : null,
      source_url: outcome.source_url || null,
    },
  };
}

/** Any `answer` must already be one of the item's options; the route checks that. */
export function resolveItemResult(
  item: GuideItem,
  answer?: string,
  query: string = item.name
): FoundResponse | QuestionResponse | UnknownResponse {
  if (item.question) {
    const matched = item.outcomes.find((o) => o.answer !== null && o.answer === answer);
    if (!matched) {
      return {
        status: 'question',
        item: {
          id: item.id,
          name: item.name,
          verified: item.verified,
        },
        question: item.question,
        options: item.outcomes
          .filter((o) => o.answer !== null)
          .map((o) => ({ answer: o.answer as string, label: o.label })),
      };
    }
    return formatOutcomeResponse(item, matched, query);
  }

  const single = item.outcomes[0];
  if (!single) {
    return {
      status: 'unknown',
      query,
      message: 'Not sure which bin to use yet. Please report this item for review.',
      item: {
        id: item.id,
        name: item.name,
        verified: item.verified,
      },
    };
  }
  return formatOutcomeResponse(item, single, query);
}

/**
 * True if the text describes something nobody has identified, such as an unlabelled packet.
 * Neither the guide nor the AI may give these a bin.
 */
export function isUnidentified(text: string): boolean {
  const words = tokenize(text);
  return ['unlabelled', 'unlabeled', 'unidentified', 'unknown'].some((w) =>
    words.some((typed) => typed === w || looksLikeTypo(typed, w))
  );
}

/**
 * Returns the first name or alias of newItem that already belongs to a different item, or null.
 * Two items with the same name would make search ask "which one?" every time.
 */
export function findTakenName(items: GuideItem[], newItem: GuideItem): string | null {
  const toKey = (text: string) => tokenize(text).join(' ');
  const taken = new Set(
    items
      .filter((item) => item.id !== newItem.id)
      .flatMap((item) => [item.name, ...item.aliases].map(toKey))
  );
  return [newItem.name, ...newItem.aliases].find((name) => taken.has(toKey(name))) ?? null;
}

/** Spellings that sound alike become the same: "battery" and "bateri" both give "bateri". */
function toSoundKey(word: string): string {
  return word.replace(/(.)\1+/gu, '$1').replace(/y/g, 'i');
}

/** Counts the letters to add, remove, change or swap to turn one word into the other. */
function countTypos(a: string, b: string): number {
  // typos[i][j] is the answer for the first i letters of a and the first j letters of b.
  const typos = Array.from({ length: a.length + 1 }, (_row, i) =>
    Array.from({ length: b.length + 1 }, (_cell, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const change = a[i - 1] === b[j - 1] ? 0 : 1;
      typos[i][j] = Math.min(typos[i - 1][j] + 1, typos[i][j - 1] + 1, typos[i - 1][j - 1] + change);
      const swapped = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1];
      if (swapped) typos[i][j] = Math.min(typos[i][j], typos[i - 2][j - 2] + 1);
    }
  }
  return typos[a.length][b.length];
}

/** True if typed is probably a misspelling of word. Short words must sound the same. */
function looksLikeTypo(typed: string, word: string): boolean {
  if (typed.length < 4 || word.length < 4 || typed[0] !== word[0]) return false;
  const a = toSoundKey(typed);
  const b = toSoundKey(word);
  const shorter = Math.min(a.length, b.length);
  const allowed = shorter >= 8 ? 2 : shorter >= 5 ? 1 : 0;
  return countTypos(a, b) <= allowed;
}

/** The query's words, plus the guide's spelling of any word that looks misspelled. */
function addCorrectSpellings(items: GuideItem[], queryTokens: string[]): Set<string> {
  const guideWords = new Set(items.flatMap((item) => phraseTokenLists(item).flat()));
  const words = new Set(queryTokens);
  for (const typed of queryTokens) {
    if (guideWords.has(typed)) continue;
    for (const word of guideWords) {
      if (looksLikeTypo(typed, word)) words.add(word);
    }
  }
  return words;
}

function isRiskyItem(item: GuideItem): boolean {
  return item.outcomes.some((o) => o.bin === 'special' || o.bin === 'sanitary');
}

/**
 * Pure matching function implementing CLAUDE.md Section 6 search rules.
 * - Zero database or Express dependencies so it can be unit-tested directly.
 * - "Broken tube light" never degrades to ordinary drinking glass.
 */
export function searchGuideItems(items: GuideItem[], rawQuery: string): GuideSearchResponse {
  const cleanedQuery = cleanSearchText(rawQuery);
  if (!cleanedQuery) {
    return {
      status: 'unknown',
      query: '',
      message: 'Enter a waste item name to search.',
    };
  }

  const queryTokens = tokenize(cleanedQuery);
  const queryTokenSet = new Set(queryTokens);

  // Rule 2: Exact match on a name or alias wins immediately
  const exactMatches: GuideItem[] = [];
  for (const item of items) {
    if (phraseForms(item).includes(cleanedQuery)) {
      exactMatches.push(item);
    }
  }
  if (exactMatches.length === 1) {
    return resolveItemResult(exactMatches[0], undefined, rawQuery.trim());
  }
  if (exactMatches.length > 1) {
    return {
      status: 'choose',
      matches: exactMatches.slice(0, 5).map((i) => ({ id: i.id, name: i.name })),
    };
  }

  // Safety: an unlabelled or unknown substance must never get a bin from its container,
  // such as "unlabelled plastic bottle" matching "plastic bottle".
  if (isUnidentified(rawQuery)) {
    return {
      status: 'unknown',
      query: rawQuery.trim(),
      message:
        'Not sure. Do not open, smell or pour out anything unlabelled. Keep it closed and ask the sanitation team.',
    };
  }

  // Rule 3 & 4: Whole-word matching (with simple plurals).
  // An item matches only if ALL words of its name or of one alias are in the query.
  const fullMatches: Array<{ item: GuideItem; wordCount: number }> = [];
  for (const item of items) {
    let bestWordCount = 0;
    for (const tokens of phraseTokenLists(item)) {
      const allPresent = tokens.every((tok) => queryTokenSet.has(tok));
      if (allPresent && tokens.length > bestWordCount) {
        bestWordCount = tokens.length;
      }
    }
    if (bestWordCount > 0) {
      fullMatches.push({ item, wordCount: bestWordCount });
    }
  }

  if (fullMatches.length > 0) {
    // Most specific (most words matched) wins
    fullMatches.sort((a, b) => b.wordCount - a.wordCount);
    const maxWords = fullMatches[0].wordCount;
    const top = fullMatches.filter((m) => m.wordCount === maxWords);
    // Safety: if a hazardous or sanitary item also matched, ask instead of deciding.
    // Otherwise "broken glass tubelight" would be found as ordinary glass.
    const riskyLosers = fullMatches.filter((m) => m.wordCount < maxWords && isRiskyItem(m.item));
    if (top.length === 1 && (riskyLosers.length === 0 || isRiskyItem(top[0].item))) {
      return resolveItemResult(top[0].item, undefined, rawQuery.trim());
    }
    return {
      status: 'choose',
      matches: [...riskyLosers, ...top].slice(0, 5).map((m) => ({ id: m.item.id, name: m.item.name })),
    };
  }

  // Rule 5: Partial match or typo -> NEVER return `found`, return `choose` with suggestions (max 5).
  const likelyWords = addCorrectSpellings(items, queryTokens);
  // Guardrail from Section 6: "broken tube light" must never match ordinary glass.
  const isTubeOrBulbQuery =
    likelyWords.has('tube') ||
    likelyWords.has('tubelight') ||
    likelyWords.has('bulb') ||
    likelyWords.has('fluorescent') ||
    likelyWords.has('cfl');

  const partialMatches: Array<{ item: GuideItem; overlap: number }> = [];
  for (const item of items) {
    if (isTubeOrBulbQuery && item.id === 'broken-drinking-glass') {
      continue;
    }
    let bestOverlap = 0;
    for (const tokens of phraseTokenLists(item)) {
      const overlap = tokens.filter((t) => likelyWords.has(t)).length;
      // Ignore single weak generic words like "broken" or "used" if nothing more specific matches
      const meaningful = tokens.filter(
        (t) =>
          likelyWords.has(t) &&
          !['used', 'old', 'broken', 'empty', 'clean', 'in', 'an', 'of', 'the', 'a'].includes(t)
      ).length;
      if (meaningful > 0 && overlap > bestOverlap) {
        bestOverlap = overlap;
      }
    }
    if (bestOverlap > 0) {
      partialMatches.push({ item, overlap: bestOverlap });
    }
  }

  if (partialMatches.length > 0) {
    partialMatches.sort((a, b) => b.overlap - a.overlap);
    return {
      status: 'choose',
      matches: partialMatches.slice(0, 5).map((p) => ({ id: p.item.id, name: p.item.name })),
    };
  }

  // Rule 6: Unknown
  return {
    status: 'unknown',
    query: rawQuery.trim(),
    message:
      'Not sure which bin this belongs in yet. Do not guess — you can report it for sanitation team review or estimate it with AI below.',
  };
}
