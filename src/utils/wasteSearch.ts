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
    source_name: string;
    source_url: string;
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
  warning?: string | null;
  prepare?: string;
}

export type GuideSearchResponse =
  | FoundResponse
  | QuestionResponse
  | ChooseResponse
  | UnknownResponse;

/**
 * Cleans text per CLAUDE.md Section 6:
 * lowercase, trim, remove punctuation, collapse spaces.
 */
export function cleanSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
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
      message: `${outcome.reason} ${outcome.prepare}`.trim(),
      item: {
        id: item.id,
        name: item.name,
        verified: item.verified,
      },
      warning: outcome.warning,
      prepare: outcome.prepare,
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
      colour: BIN_META[outcome.bin].colourName,
      reason: outcome.reason,
      prepare: outcome.prepare,
      warning: outcome.warning,
      source_name: outcome.source_name,
      source_url: outcome.source_url,
    },
  };
}

export function resolveItemResult(
  item: GuideItem,
  answer?: string | null
): FoundResponse | QuestionResponse | UnknownResponse {
  if (item.question) {
    const cleanedAnswer = typeof answer === 'string' ? cleanSearchText(answer) : '';
    if (!cleanedAnswer) {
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

    const matched = item.outcomes.find(
      (o) => o.answer && cleanSearchText(o.answer) === cleanedAnswer
    );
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
    return formatOutcomeResponse(item, matched, item.name);
  }

  const single = item.outcomes[0];
  if (!single) {
    return {
      status: 'unknown',
      query: item.name,
      message: 'Not sure which bin to use yet. Please report this item for review.',
      item: {
        id: item.id,
        name: item.name,
        verified: item.verified,
      },
    };
  }
  return formatOutcomeResponse(item, single, item.name);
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
    return resolveItemResult(exactMatches[0]);
  }
  if (exactMatches.length > 1) {
    return {
      status: 'choose',
      matches: exactMatches.slice(0, 5).map((i) => ({ id: i.id, name: i.name })),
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
    if (top.length === 1) {
      return resolveItemResult(top[0].item);
    }
    return {
      status: 'choose',
      matches: top.slice(0, 5).map((m) => ({ id: m.item.id, name: m.item.name })),
    };
  }

  // Rule 5: Partial match -> NEVER return `found`, return `choose` with suggestions (max 5).
  // Guardrail from Section 6: "broken tube light" must never match ordinary glass.
  const isTubeOrBulbQuery =
    queryTokenSet.has('tube') ||
    queryTokenSet.has('tubelight') ||
    queryTokenSet.has('bulb') ||
    queryTokenSet.has('fluorescent') ||
    queryTokenSet.has('cfl');

  // Safety rule: if the query mentions "unlabelled" or "unknown powder", avoid suggesting unrelated items.
  const isUnknownHazardQuery =
    queryTokenSet.has('unlabelled') ||
    queryTokenSet.has('unlabeled') ||
    queryTokenSet.has('powder');

  if (isUnknownHazardQuery) {
    return {
      status: 'unknown',
      query: rawQuery.trim(),
      message:
        'Not sure. Do not open unlabelled packets or powders — keep intact and ask the sanitation team.',
      warning: 'Do not open, inhale, or pour out unknown substances.',
      prepare: 'Do not open it; ask the sanitation team.',
    };
  }

  const partialMatches: Array<{ item: GuideItem; overlap: number }> = [];
  for (const item of items) {
    if (isTubeOrBulbQuery && item.id === 'broken-drinking-glass') {
      continue;
    }
    let bestOverlap = 0;
    for (const tokens of phraseTokenLists(item)) {
      const overlap = tokens.filter((t) => queryTokenSet.has(t)).length;
      // Ignore single weak generic words like "broken" or "used" if nothing more specific matches
      const meaningful = tokens.filter(
        (t) =>
          queryTokenSet.has(t) &&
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
