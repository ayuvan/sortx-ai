import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { INITIAL_GUIDE_ITEMS, type GuideItem } from './src/data/guideItems.ts';
import { resolveItemResult, searchGuideItems } from './src/utils/wasteSearch.ts';
import type { WasteCategory } from './src/data/wasteCatalog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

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

interface RuntimeStore {
  items: GuideItem[];
  reports: WasteReport[];
}

const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'runtime-store.json');

function loadStore(): RuntimeStore {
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

function saveStore(store: RuntimeStore) {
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
function handleError(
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

// Simple sliding-window rate limiter for POST /api/reports (max 20 reports / 10 min per IP)
const reportTimestamps = new Map<string, number[]>();
const REPORT_WINDOW_MS = 10 * 60 * 1000;
const REPORT_MAX_PER_WINDOW = 20;

function isReportRateLimited(ip: string): boolean {
  const now = Date.now();
  const list = (reportTimestamps.get(ip) ?? []).filter((ts) => now - ts < REPORT_WINDOW_MS);
  if (list.length >= REPORT_MAX_PER_WINDOW) {
    reportTimestamps.set(ip, list);
    return true;
  }
  list.push(now);
  reportTimestamps.set(ip, list);
  return false;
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
    confidence: { type: 'number', description: 'Classification confidence percentage (80 to 99.8).' },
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

function normalizeAiItem(parsed: Record<string, unknown>, fallbackName: string, id: string) {
  const weightGrams = Math.max(5, Math.min(2000, Math.round(Number(parsed.weightGrams) || 60)));
  const rawCat = String(parsed.category || 'dry').toLowerCase();
  const category: WasteCategory = VALID_BINS.includes(rawCat as WasteCategory)
    ? (rawCat as WasteCategory)
    : 'dry';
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
    confidence: Math.max(70, Math.min(99.8, Number(Number(parsed.confidence || 92).toFixed(1)))),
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const store = loadStore();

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
    if (!rawQ) {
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
    const answer = typeof req.query.answer === 'string' ? req.query.answer : null;
    res.json(resolveItemResult(item, answer));
  });

  // ── CLAUDE.md Section 5 & 7: Resident Report Route (rate-limited) ──
  app.post('/api/reports', (req: Request, res: Response) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (isReportRateLimited(ip)) {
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
    saveStore(store);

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
        verified: true,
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
        verified: true,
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
    saveStore(store);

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
    saveStore(store);
    res.json({ report });
  });

  // ── Existing AI Fallback Classification Routes (4-bin aware) ──
  app.post('/api/classify', async (req: Request, res: Response) => {
    const rawItem = typeof req.body?.item === 'string' ? req.body.item.trim() : '';

    if (!rawItem || rawItem.length < 2) {
      res.status(400).json({ error: 'Please enter a waste item name (at least 2 characters).' });
      return;
    }

    if (rawItem.length > 100) {
      res.status(400).json({ error: 'Item description must be under 100 characters.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'AI classification is currently unavailable because GEMINI_API_KEY is not configured in Settings > Secrets.',
      });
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
        res.status(502).json({ error: 'AI returned an empty classification response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      res.json({ item: normalizeAiItem(parsed, rawItem, id) });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unexpected server error';
      console.error('[SORTX /api/classify]', message);
      res.status(502).json({
        error: `Unable to classify item with AI right now: ${message}`,
      });
    }
  });

  app.post('/api/classify-batch', async (req: Request, res: Response) => {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const cleanedItems: string[] = rawItems
      .map((entry: unknown) => (typeof entry === 'string' ? entry.trim() : ''))
      .filter((name: string) => name.length >= 2 && name.length <= 100)
      .slice(0, 25);

    if (cleanedItems.length === 0) {
      res.status(400).json({ error: 'Provide at least one valid waste item name.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets, so unrecognized items cannot be classified by AI right now.',
      });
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
        res.status(502).json({ error: 'AI returned an empty batch response.' });
        return;
      }

      const parsedList = JSON.parse(rawText);
      if (!Array.isArray(parsedList)) {
        res.status(502).json({ error: 'AI returned an unexpected format for batch classification.' });
        return;
      }

      const now = Date.now();
      const items = parsedList.map((parsed: Record<string, unknown>, idx: number) =>
        normalizeAiItem(
          parsed,
          cleanedItems[idx] || `Uploaded Item ${idx + 1}`,
          `batch-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`
        )
      );

      res.json({ items });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unexpected server error';
      console.error('[SORTX /api/classify-batch]', message);
      res.status(502).json({
        error: `Unable to batch-classify uploaded items right now: ${message}`,
      });
    }
  });

  // Any other /api/ address does not exist. Without this, the page route below
  // would answer with HTML, which the frontend cannot read.
  app.use('/api', (_req: Request, res: Response) => {
    sendApiError(res, 404, 'NOT_FOUND', 'This address does not exist.');
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.use(handleError);

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Data Dynamos server listening on http://localhost:${PORT}`);
  });
  // For example, another program is already using this port.
  server.on('error', (error) => {
    console.error(`Could not start the server: ${error.message}`);
    process.exit(1);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Data Dynamos server:', err);
  process.exit(1);
});
