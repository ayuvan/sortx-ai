// All API routes. server.ts starts the server; tests use createApp() directly.
import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { INITIAL_GUIDE_ITEMS, type GuideItem } from './src/data/guideItems.ts';
import { cleanSearchText, resolveItemResult, searchGuideItems } from './src/utils/wasteSearch.ts';
import type { WasteCategory } from './src/data/wasteCatalog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let aiClient: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return aiClient;
}

const VALID_BINS: WasteCategory[] = ['wet', 'dry', 'sanitary', 'special'];
const AI_FAILED_MESSAGE = 'The AI estimate did not work. Please try again.';
const VALID_REPORT_TYPES = ['missing', 'wrong'] as const;
const VALID_REPORT_STATUSES = ['pending', 'approved', 'rejected'] as const;

type ReportType = (typeof VALID_REPORT_TYPES)[number];
type ReportStatus = (typeof VALID_REPORT_STATUSES)[number];

interface WasteReport {
  id: string;
  type: ReportType;
  item_text: string;
  item_id: string | null;
  note: string;
  status: ReportStatus;
  created_at: string;
  reviewed_at: string | null;
}

export interface RuntimeStore {
  items: GuideItem[];
  reports: WasteReport[];
}

const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'runtime-store.json');

export function loadStore(): RuntimeStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      if (Array.isArray(parsed?.items) && Array.isArray(parsed?.reports)) {
        return { items: parsed.items, reports: parsed.reports };
      }
    }
  } catch (err) {
    console.warn('[Data Dynamos store] Failed to read runtime store, re-seeding:', err);
  }
  return {
    items: structuredClone(INITIAL_GUIDE_ITEMS),
    reports: [],
  };
}

export function saveStore(store: RuntimeStore) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.error('[Data Dynamos store] Failed to persist runtime store:', err);
  }
}

function slugifyId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || `item-${Date.now()}`;
}

function sendApiError(res: Response, status: number, code: string, message: string) {
  res.status(status).json({ error: { code, message } });
}

// Express knows this is an error handler because it has four parameters,
// so "_next" must stay even though we do not use it.
export function handleError(
  error: Error & { status?: number },
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  // A bad request, such as broken JSON, carries a 4xx status.
  if (error.status && error.status >= 400 && error.status < 500) {
    sendApiError(res, error.status, 'BAD_REQUEST', 'We could not understand that request.');
    return;
  }
  // Details go to the server log only, never to the browser.
  console.error(error);
  sendApiError(res, 500, 'SERVER_ERROR', 'Something went wrong. Please try again.');
}

function checkReviewKey(req: Request, res: Response): boolean {
  const expected = process.env.REVIEW_KEY;
  if (!expected) {
    sendApiError(
      res,
      401,
      'REVIEW_KEY_NOT_CONFIGURED',
      'Reviewer access is disabled because REVIEW_KEY is not configured on the server.'
    );
    return false;
  }
  const provided = typeof req.headers['x-review-key'] === 'string' ? req.headers['x-review-key'] : '';
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    sendApiError(res, 401, 'UNAUTHORIZED', 'Invalid reviewer key.');
    return false;
  }
  return true;
}

const LIMIT_WINDOW_MS = 10 * 60 * 1000;

// Returns a function that says whether a visitor has used up their requests
// for the last 10 minutes. Each limiter keeps its own count.
function createRateLimiter(maxRequests: number) {
  const timesByIp = new Map<string, number[]>();
  return (ip: string): boolean => {
    const now = Date.now();
    const recent = (timesByIp.get(ip) ?? []).filter((time) => now - time < LIMIT_WINDOW_MS);
    const isLimited = recent.length >= maxRequests;
    if (!isLimited) recent.push(now);
    timesByIp.set(ip, recent);
    return isLimited;
  };
}

const CLASSIFICATION_SCHEMA = {
  type: 'object',
  properties: {
    itemName: { type: 'string', description: 'Clean display name for the waste item.' },
    category: {
      type: 'string',
      enum: ['dry', 'wet', 'sanitary', 'special'],
      description:
        'Strictly one of: "wet" (Green: food & biodegradable), "dry" (Blue: clean paper, plastic, metal, glass recyclables), "sanitary" (Red: diapers, sanitary napkins, hygiene waste), or "special" (Black: batteries, bulbs, tube lights, e-waste, expired medicines, chemicals, paint, syringes).',
    },
    stream: {
      type: 'string',
      enum: [
        'Plastic',
        'Paper & Cardboard',
        'Metal',
        'Glass',
        'Food Organics',
        'Yard & Botanical',
        'Sanitary & Hygiene',
        'Special & Hazardous',
      ],
    },
    weightGrams: { type: 'number', description: 'Typical single-item weight in grams (5 to 1500).' },
    confidence: { type: 'number', description: 'How sure you are, from 0 to 100. Use a low number when unsure.' },
    spectralSignature: {
      type: 'string',
      description: 'Concise optical/material signature description.',
    },
    preparationTip: {
      type: 'string',
      description: 'One practical sentence telling the user how to prepare the item before putting it in the bin.',
    },
    landfillTime: { type: 'string', description: 'Estimated decomposition time in a landfill.' },
    recoveryOutcome: {
      type: 'string',
      description: 'What this item becomes when properly recycled, composted, or safely treated.',
    },
    co2SavedKg: { type: 'number', description: 'Estimated kg CO2e saved vs landfilling (0.01 to 2.5).' },
    energySavedKwh: { type: 'number', description: 'Estimated kWh energy saved (0.01 to 3.0).' },
    waterSavedLiters: { type: 'number', description: 'Estimated liters of water saved (0.1 to 20).' },
    compostYieldGrams: { type: 'number', description: 'Grams of compost produced if wet waste, otherwise 0.' },
    methanePreventedGrams: { type: 'number', description: 'Estimated grams of landfill methane prevented.' },
    reasoning: {
      type: 'string',
      description: 'Short plain-English explanation of why SORTX routed this item to that bin.',
    },
  },
  required: [
    'itemName',
    'category',
    'stream',
    'weightGrams',
    'confidence',
    'spectralSignature',
    'preparationTip',
    'landfillTime',
    'recoveryOutcome',
    'co2SavedKg',
    'energySavedKwh',
    'waterSavedLiters',
    'compostYieldGrams',
    'methanePreventedGrams',
    'reasoning',
  ],
};

function binColourPalette(category: WasteCategory): { primaryColor: string; secondaryColor: string } {
  if (category === 'wet') return { primaryColor: '#3ca374', secondaryColor: '#1b573b' };
  if (category === 'sanitary') return { primaryColor: '#e35458', secondaryColor: '#7d2327' };
  if (category === 'special') return { primaryColor: '#4e5861', secondaryColor: '#1d2226' };
  return { primaryColor: '#4f90bf', secondaryColor: '#1f4f73' };
}

// Tidies the AI's reply for the page. Returns null if the AI did not choose one of
// our four bins, because the code must not pick a bin on its behalf.
export function normalizeAiItem(parsed: Record<string, unknown>, fallbackName: string, id: string) {
  const weightGrams = Math.max(5, Math.min(2000, Math.round(Number(parsed.weightGrams) || 60)));
  const category = String(parsed?.category ?? '').toLowerCase() as WasteCategory;
  if (!VALID_BINS.includes(category)) return null;
  const colors = binColourPalette(category);
  const defaultStream =
    category === 'wet'
      ? 'Food Organics'
      : category === 'sanitary'
        ? 'Sanitary & Hygiene'
        : category === 'special'
          ? 'Special & Hazardous'
          : 'Plastic';

  return {
    id,
    name: String(parsed.itemName || fallbackName).slice(0, 60),
    category,
    stream: parsed.stream || defaultStream,
    weightGrams,
    meshKind: 'custom-parcel',
    primaryColor: colors.primaryColor,
    secondaryColor: colors.secondaryColor,
    confidence: Math.max(0, Math.min(100, Math.round(Number(parsed.confidence) || 0))),
    spectralSignature: String(parsed.spectralSignature || 'Optical + spectral classification'),
    preparationTip: String(parsed.preparationTip || 'Ensure item is placed in the correct segregated stream.'),
    landfillTime: String(parsed.landfillTime || 'Varies by material'),
    recoveryOutcome: String(parsed.recoveryOutcome || 'Processed via designated recovery stream.'),
    co2SavedKg: Math.max(0.01, Math.min(5, Number((Number(parsed.co2SavedKg) || 0.08).toFixed(3)))),
    energySavedKwh: Math.max(0.01, Math.min(5, Number((Number(parsed.energySavedKwh) || 0.1).toFixed(2)))),
    waterSavedLiters: Math.max(0.1, Math.min(40, Number((Number(parsed.waterSavedLiters) || 0.8).toFixed(1)))),
    compostYieldGrams:
      category === 'wet'
        ? Math.max(1, Math.min(weightGrams, Math.round(Number(parsed.compostYieldGrams) || weightGrams * 0.42)))
        : 0,
    methanePreventedGrams: Math.max(
      0,
      Math.min(100, Number((Number(parsed.methanePreventedGrams) || 3.5).toFixed(1)))
    ),
    isCustom: true,
    reasoning: String(parsed.reasoning || ''),
  };
}

// Tests pass their own store and an empty save function, so they never touch real data.
export function createApp(store: RuntimeStore, save: (store: RuntimeStore) => void = saveStore) {
  const app = express();
  // Render sits in front of the app. Without this, all visitors would share one limit.
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  const isReportLimited = createRateLimiter(20);
  const isAiLimited = createRateLimiter(20);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
      reviewConfigured: Boolean(process.env.REVIEW_KEY),
    });
  });

  // ── CLAUDE.md Section 5: Waste Guide Search & Follow-Up Question Routes ──
  app.get('/api/search', (req: Request, res: Response) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    // Text with no letters or numbers, such as "???", counts as empty.
    if (!cleanSearchText(rawQ)) {
      sendApiError(res, 400, 'INVALID_QUERY', 'Enter a waste item name to search.');
      return;
    }
    if (rawQ.length > 80) {
      sendApiError(res, 400, 'QUERY_TOO_LONG', 'Search query must be 80 characters or fewer.');
      return;
    }
    res.json(searchGuideItems(store.items, rawQ));
  });

  app.get('/api/items/:id/result', (req: Request, res: Response) => {
    const id = String(req.params.id || '').trim();
    const item = store.items.find((entry) => entry.id === id);
    if (!item) {
      sendApiError(res, 404, 'ITEM_NOT_FOUND', 'We could not find that waste item.');
      return;
    }
    const { answer } = req.query;
    if (answer === undefined) {
      res.json(resolveItemResult(item));
      return;
    }
    if (!item.outcomes.some((outcome) => outcome.answer !== null && outcome.answer === answer)) {
      sendApiError(res, 400, 'INVALID_ANSWER', 'Please choose one of the answers shown.');
      return;
    }
    res.json(resolveItemResult(item, String(answer)));
  });

  // ── CLAUDE.md Section 5 & 7: Resident Report Route (rate-limited) ──
  app.post('/api/reports', (req: Request, res: Response) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (isReportLimited(ip)) {
      sendApiError(
        res,
        429,
        'RATE_LIMITED',
        'Too many reports sent recently. Please wait a few minutes and try again.'
      );
      return;
    }

    const type = typeof req.body?.type === 'string' ? req.body.type.trim() : '';
    const itemText = typeof req.body?.item_text === 'string' ? req.body.item_text.trim() : '';
    const itemId =
      req.body?.item_id === null || req.body?.item_id === undefined || req.body?.item_id === ''
        ? null
        : String(req.body.item_id).trim();
    const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';

    if (!VALID_REPORT_TYPES.includes(type as ReportType)) {
      sendApiError(res, 400, 'INVALID_TYPE', 'Report type must be "missing" or "wrong".');
      return;
    }
    if (!itemText || itemText.length > 80) {
      sendApiError(res, 400, 'INVALID_ITEM_TEXT', 'Item text must be between 1 and 80 characters.');
      return;
    }
    if (note.length > 300) {
      sendApiError(res, 400, 'NOTE_TOO_LONG', 'Note must be 300 characters or fewer.');
      return;
    }
    if (type === 'wrong') {
      if (!itemId || !store.items.some((i) => i.id === itemId)) {
        sendApiError(res, 400, 'INVALID_ITEM_ID', 'Please reference an existing item for a wrong-bin report.');
        return;
      }
    }

    const report: WasteReport = {
      id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: type as ReportType,
      item_text: itemText,
      item_id: type === 'wrong' ? itemId : null,
      note,
      status: 'pending',
      created_at: new Date().toISOString(),
      reviewed_at: null,
    };

    store.reports.unshift(report);
    save(store);

    res.status(201).json({ report });
  });

  // ── CLAUDE.md Section 5 & 7: Reviewer Routes (protected by x-review-key) ──
  app.get('/api/reports', (req: Request, res: Response) => {
    if (!checkReviewKey(req, res)) return;
    const statusParam = typeof req.query.status === 'string' ? req.query.status.trim() : 'pending';
    if (!VALID_REPORT_STATUSES.includes(statusParam as ReportStatus)) {
      sendApiError(res, 400, 'INVALID_STATUS', 'Status must be pending, approved, or rejected.');
      return;
    }
    const reports = store.reports.filter((r) => r.status === statusParam);
    res.json({ reports });
  });

  app.post('/api/reports/:id/approve', (req: Request, res: Response) => {
    if (!checkReviewKey(req, res)) return;
    const reportId = String(req.params.id || '').trim();
    const report = store.reports.find((r) => r.id === reportId);
    if (!report) {
      sendApiError(res, 404, 'REPORT_NOT_FOUND', 'Report not found.');
      return;
    }
    if (report.status !== 'pending') {
      sendApiError(res, 409, 'REPORT_ALREADY_REVIEWED', 'This report has already been reviewed.');
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const aliases = Array.isArray(req.body?.aliases)
      ? req.body.aliases
          .map((a: unknown) => (typeof a === 'string' ? a.trim() : ''))
          .filter(Boolean)
          .slice(0, 12)
      : [];
    const bin = typeof req.body?.bin === 'string' ? req.body.bin.trim() : '';
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    const prepare = typeof req.body?.prepare === 'string' ? req.body.prepare.trim() : '';
    const warning =
      typeof req.body?.warning === 'string' && req.body.warning.trim()
        ? req.body.warning.trim()
        : null;
    const sourceName = typeof req.body?.source_name === 'string' ? req.body.source_name.trim() : '';
    const sourceUrl = typeof req.body?.source_url === 'string' ? req.body.source_url.trim() : '';

    if (!name || name.length > 80) {
      sendApiError(res, 400, 'INVALID_NAME', 'Name is required (max 80 characters).');
      return;
    }
    if (!VALID_BINS.includes(bin as WasteCategory)) {
      sendApiError(res, 400, 'INVALID_BIN', 'Bin must be wet, dry, sanitary, or special.');
      return;
    }
    if (!reason || !prepare || !sourceName) {
      sendApiError(res, 400, 'MISSING_FIELDS', 'Reason, prepare tip, and source name are required.');
      return;
    }
    if (!sourceUrl.startsWith('https://')) {
      sendApiError(res, 400, 'INVALID_SOURCE_URL', 'Source URL must start with https://.');
      return;
    }

    let savedItem: GuideItem;

    if (report.type === 'wrong' && report.item_id) {
      const idx = store.items.findIndex((i) => i.id === report.item_id);
      if (idx === -1) {
        sendApiError(res, 404, 'ITEM_NOT_FOUND', 'Referenced item no longer exists.');
        return;
      }
      if (store.items[idx].question) {
        sendApiError(
          res,
          409,
          'QUESTION_ITEM_LOCKED',
          'Items with a follow-up question must be edited in data/items.json instead.'
        );
        return;
      }
      savedItem = {
        ...store.items[idx],
        name,
        aliases: aliases.length > 0 ? aliases : store.items[idx].aliases,
        verified: false, // only true after a teammate checks an official source
        outcomes: [
          {
            answer: null,
            label: `${bin[0].toUpperCase()}${bin.slice(1)} waste`,
            bin: bin as WasteCategory,
            reason,
            prepare,
            warning,
            source_name: sourceName,
            source_url: sourceUrl,
          },
        ],
      };
      store.items[idx] = savedItem;
    } else {
      let id = slugifyId(name);
      if (store.items.some((i) => i.id === id)) {
        id = `${id}-${Date.now().toString(36).slice(-4)}`;
      }
      savedItem = {
        id,
        name,
        aliases,
        question: null,
        verified: false, // only true after a teammate checks an official source
        outcomes: [
          {
            answer: null,
            label: `${bin[0].toUpperCase()}${bin.slice(1)} waste`,
            bin: bin as WasteCategory,
            reason,
            prepare,
            warning,
            source_name: sourceName,
            source_url: sourceUrl,
          },
        ],
      };
      store.items.push(savedItem);
    }

    report.status = 'approved';
    report.reviewed_at = new Date().toISOString();
    save(store);

    res.json({ report, item: savedItem });
  });

  app.post('/api/reports/:id/reject', (req: Request, res: Response) => {
    if (!checkReviewKey(req, res)) return;
    const reportId = String(req.params.id || '').trim();
    const report = store.reports.find((r) => r.id === reportId);
    if (!report) {
      sendApiError(res, 404, 'REPORT_NOT_FOUND', 'Report not found.');
      return;
    }
    if (report.status !== 'pending') {
      sendApiError(res, 409, 'REPORT_ALREADY_REVIEWED', 'This report has already been reviewed.');
      return;
    }
    report.status = 'rejected';
    report.reviewed_at = new Date().toISOString();
    save(store);
    res.json({ report });
  });

  // ── Existing AI Fallback Classification Routes (4-bin aware) ──
  app.post('/api/classify', async (req: Request, res: Response) => {
    const rawItem = typeof req.body?.item === 'string' ? req.body.item.trim() : '';

    if (!rawItem || rawItem.length < 2) {
      sendApiError(res, 400, 'INVALID_ITEM', 'Please enter a waste item name (at least 2 characters).');
      return;
    }

    if (rawItem.length > 100) {
      sendApiError(res, 400, 'ITEM_TOO_LONG', 'Item description must be 100 characters or fewer.');
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      sendApiError(res, 503, 'AI_UNAVAILABLE', 'AI estimates are not available right now.');
      return;
    }

    if (isAiLimited(req.ip || 'unknown')) {
      sendApiError(res, 429, 'RATE_LIMITED', 'Too many AI estimates. Please wait a few minutes and try again.');
      return;
    }

    try {
      const interaction = await getAiClient().interactions.create({
        model: 'gemini-helium',
        input: `Classify this waste item for a four-bin segregation system (wet/Green, dry/Blue, sanitary/Red, special/Black): "${rawItem}". Estimate realistic single-item weight and recycling/composting/disposal impact metrics.`,
        system_instruction:
          'You are SORTX, an environmental materials-recovery engineer. Classify waste items accurately into one of four bins: "dry" (Blue: clean paper, cardboard, plastic, metal, glass, dry packaging), "wet" (Green: food scraps, peels, coffee/tea waste, shells, bread, garden leaves), "sanitary" (Red: wrapped diapers, sanitary napkins, used hygiene wipes), or "special" (Black: batteries, tube lights, CFL bulbs, e-waste, chargers, expired medicines, paint/chemicals, syringes). Provide realistic, grounded per-item estimates and concise actionable preparation tips. Return strictly valid JSON matching the requested schema.',
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: CLASSIFICATION_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        sendApiError(res, 502, 'AI_FAILED', AI_FAILED_MESSAGE);
        return;
      }

      const parsed = JSON.parse(rawText);
      const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const item = normalizeAiItem(parsed, rawItem, id);
      if (!item) {
        sendApiError(res, 502, 'AI_NO_BIN', 'The AI could not choose a bin for this item. Please report it instead.');
        return;
      }
      res.json({ item });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unexpected server error';
      console.error('[SORTX /api/classify]', message);
      sendApiError(res, 502, 'AI_FAILED', AI_FAILED_MESSAGE);
    }
  });

  app.post('/api/classify-batch', async (req: Request, res: Response) => {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const cleanedItems: string[] = rawItems
      .map((entry: unknown) => (typeof entry === 'string' ? entry.trim() : ''))
      .filter((name: string) => name.length >= 2 && name.length <= 100)
      .slice(0, 25);

    if (cleanedItems.length === 0) {
      sendApiError(res, 400, 'INVALID_ITEMS', 'Provide at least one valid waste item name.');
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      sendApiError(res, 503, 'AI_UNAVAILABLE', 'AI estimates are not available right now.');
      return;
    }

    if (isAiLimited(req.ip || 'unknown')) {
      sendApiError(res, 429, 'RATE_LIMITED', 'Too many AI estimates. Please wait a few minutes and try again.');
      return;
    }

    try {
      const interaction = await getAiClient().interactions.create({
        model: 'gemini-helium',
        input: `Classify each waste item below for a four-bin segregation system (wet/Green, dry/Blue, sanitary/Red, special/Black). Return an array with exactly ${cleanedItems.length} objects in the same order:\n${cleanedItems.map((name, i) => `${i + 1}. ${name}`).join('\n')}`,
        system_instruction:
          'You are SORTX, an environmental materials-recovery engineer. Classify every item into "dry" (Blue), "wet" (Green), "sanitary" (Red), or "special" (Black). Return strictly valid JSON array matching the schema.',
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: CLASSIFICATION_SCHEMA,
          },
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        sendApiError(res, 502, 'AI_FAILED', AI_FAILED_MESSAGE);
        return;
      }

      const parsedList = JSON.parse(rawText);
      if (!Array.isArray(parsedList)) {
        sendApiError(res, 502, 'AI_FAILED', AI_FAILED_MESSAGE);
        return;
      }

      const now = Date.now();
      // Items the AI gave no valid bin for are left out; the page tells the user.
      const items = parsedList
        .map((parsed: Record<string, unknown>, idx: number) =>
          normalizeAiItem(
            parsed,
            cleanedItems[idx] || `Uploaded Item ${idx + 1}`,
            `batch-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`
          )
        )
        .filter((item) => item !== null);

      res.json({ items });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unexpected server error';
      console.error('[SORTX /api/classify-batch]', message);
      sendApiError(res, 502, 'AI_FAILED', AI_FAILED_MESSAGE);
    }
  });

  // Any other /api/ address does not exist. Without this, the page route below
  // would answer with HTML, which the frontend cannot read.
  app.use('/api', (_req: Request, res: Response) => {
    sendApiError(res, 404, 'NOT_FOUND', 'This address does not exist.');
  });

  return app;
}
