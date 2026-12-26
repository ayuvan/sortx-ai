import type { WasteCategory, WasteItem } from '../data/wasteCatalog';
import type { GuideSearchResponse } from '../utils/wasteSearch';

export interface AiHealthResponse {
  ok: boolean;
  aiConfigured: boolean;
  reviewConfigured?: boolean;
}

export interface WasteReportRecord {
  id: string;
  type: 'missing' | 'wrong';
  item_text: string;
  item_id: string | null;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  reviewed_at: string | null;
}

export interface ApproveReportPayload {
  name: string;
  aliases: string[];
  bin: WasteCategory;
  reason: string;
  prepare: string;
  warning: string | null;
  source_name: string;
  source_url: string;
}

export interface AiClientOptions {
  /** Override base URL for the backend (defaults to VITE_AI_API_BASE_URL or same-origin ""). */
  baseUrl?: string;
  /** Optional custom fetch implementation for testing or authenticated wrappers. */
  fetchImpl?: typeof fetch;
  /** Optional AbortSignal for request cancellation. */
  signal?: AbortSignal;
}

export interface AiClientResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  status?: number;
}

/**
 * Resolves the configured backend base URL.
 * - Blank / unset: same-origin requests ("/api/*"), handled by the bundled Express server.
 * - Set (e.g. "https://ai-api.datadynamos.example"): routes all calls to the external backend.
 */
export function getAiApiBaseUrl(override?: string): string {
  const raw =
    override !== undefined
      ? override
      : (typeof import.meta !== 'undefined' && import.meta.env?.VITE_AI_API_BASE_URL) || '';
  return raw.trim().replace(/\/+$/, '');
}

export function buildAiApiUrl(endpoint: string, baseUrlOverride?: string): string {
  const base = getAiApiBaseUrl(baseUrlOverride);
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${base}${path}`;
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown> | null> {
  try {
    const parsed = await res.json();
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function extractErrorMessage(body: Record<string, unknown> | null, fallback: string): string {
  if (!body) return fallback;
  if (typeof body.error === 'string' && body.error) return body.error;
  if (
    body.error &&
    typeof body.error === 'object' &&
    typeof (body.error as Record<string, unknown>).message === 'string'
  ) {
    return (body.error as Record<string, unknown>).message as string;
  }
  return fallback;
}

export async function checkAiBackendHealth(
  options: AiClientOptions = {}
): Promise<AiClientResult<AiHealthResponse>> {
  const fetchFn = options.fetchImpl ?? fetch;
  try {
    const res = await fetchFn(buildAiApiUrl('/api/health', options.baseUrl), {
      method: 'GET',
      signal: options.signal,
    });
    const body = await parseJsonSafe(res);
    if (!res.ok || !body) {
      return {
        ok: false,
        status: res.status,
        error: extractErrorMessage(body, 'Backend health check failed.'),
      };
    }
    return {
      ok: true,
      status: res.status,
      data: {
        ok: Boolean(body.ok),
        aiConfigured: Boolean(body.aiConfigured),
        reviewConfigured: Boolean(body.reviewConfigured),
      },
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the backend service.',
    };
  }
}

// ── CLAUDE.md Section 5 Guide Search & Report API Clients ──

export async function searchWasteGuide(
  query: string,
  options: AiClientOptions = {}
): Promise<AiClientResult<GuideSearchResponse>> {
  const fetchFn = options.fetchImpl ?? fetch;
  try {
    const url = buildAiApiUrl(`/api/search?q=${encodeURIComponent(query)}`, options.baseUrl);
    const res = await fetchFn(url, { method: 'GET', signal: options.signal });
    const body = await parseJsonSafe(res);
    if (!res.ok || !body?.status) {
      return {
        ok: false,
        status: res.status,
        error: extractErrorMessage(body, 'Could not search the waste guide right now.'),
      };
    }
    return {
      ok: true,
      status: res.status,
      data: body as unknown as GuideSearchResponse,
    };
  } catch {
    return {
      ok: false,
      error: 'Network error reaching the waste segregation guide.',
    };
  }
}

export interface PhotoResult {
  name: string | null; // null when the AI is not sure what the photo shows
  guide: GuideSearchResponse;
}

// Sends the photo file itself. The server passes it to the AI and never saves it.
export async function searchWithPhoto(
  photo: File,
  options: AiClientOptions = {}
): Promise<AiClientResult<PhotoResult>> {
  const fetchFn = options.fetchImpl ?? fetch;
  try {
    const res = await fetchFn(buildAiApiUrl('/api/photo', options.baseUrl), {
      method: 'POST',
      headers: { 'Content-Type': photo.type },
      body: photo,
      signal: options.signal,
    });
    const body = await parseJsonSafe(res);
    if (!res.ok || !body?.guide) {
      return {
        ok: false,
        status: res.status,
        error: extractErrorMessage(body, 'We could not read that photo. Please type the item instead.'),
      };
    }
    return { ok: true, status: res.status, data: body as unknown as PhotoResult };
  } catch {
    return { ok: false, error: 'We could not send that photo. Please try again, or type the item.' };
  }
}

export async function getWasteGuideResult(
  itemId: string,
  answer?: string,
  options: AiClientOptions = {}
): Promise<AiClientResult<GuideSearchResponse>> {
  const fetchFn = options.fetchImpl ?? fetch;
  try {
    const qs = answer ? `?answer=${encodeURIComponent(answer)}` : '';
    const url = buildAiApiUrl(`/api/items/${encodeURIComponent(itemId)}/result${qs}`, options.baseUrl);
    const res = await fetchFn(url, { method: 'GET', signal: options.signal });
    const body = await parseJsonSafe(res);
    if (!res.ok || !body?.status) {
      return {
        ok: false,
        status: res.status,
        error: extractErrorMessage(body, 'Could not fetch item details.'),
      };
    }
    return {
      ok: true,
      status: res.status,
      data: body as unknown as GuideSearchResponse,
    };
  } catch {
    return {
      ok: false,
      error: 'Network error fetching waste item details.',
    };
  }
}

export async function submitWasteReport(
  payload: { type: 'missing' | 'wrong'; item_text: string; item_id?: string | null; note?: string },
  options: AiClientOptions = {}
): Promise<AiClientResult<true>> {
  const fetchFn = options.fetchImpl ?? fetch;
  try {
    const res = await fetchFn(buildAiApiUrl('/api/reports', options.baseUrl), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: options.signal,
    });
    const body = await parseJsonSafe(res);
    if (!res.ok || !body?.ok) {
      return {
        ok: false,
        status: res.status,
        error: extractErrorMessage(body, 'Could not submit report.'),
      };
    }
    return {
      ok: true,
      status: res.status,
      data: true,
    };
  } catch {
    return {
      ok: false,
      error: 'Network error submitting report.',
    };
  }
}

export async function fetchReports(
  reviewKey: string,
  status: 'pending' | 'approved' | 'rejected' = 'pending',
  options: AiClientOptions = {}
): Promise<AiClientResult<WasteReportRecord[]>> {
  const fetchFn = options.fetchImpl ?? fetch;
  try {
    const res = await fetchFn(
      buildAiApiUrl(`/api/reports?status=${encodeURIComponent(status)}`, options.baseUrl),
      {
        method: 'GET',
        headers: { 'x-review-key': reviewKey },
        signal: options.signal,
      }
    );
    const body = await parseJsonSafe(res);
    if (!res.ok || !Array.isArray(body?.reports)) {
      return {
        ok: false,
        status: res.status,
        error: extractErrorMessage(body, 'Could not load reports.'),
      };
    }
    return {
      ok: true,
      status: res.status,
      data: body.reports as WasteReportRecord[],
    };
  } catch {
    return {
      ok: false,
      error: 'Network error loading reports.',
    };
  }
}

export async function approveWasteReport(
  reviewKey: string,
  reportId: string,
  payload: ApproveReportPayload,
  options: AiClientOptions = {}
): Promise<AiClientResult<true>> {
  const fetchFn = options.fetchImpl ?? fetch;
  try {
    const res = await fetchFn(
      buildAiApiUrl(`/api/reports/${encodeURIComponent(reportId)}/approve`, options.baseUrl),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-review-key': reviewKey,
        },
        body: JSON.stringify(payload),
        signal: options.signal,
      }
    );
    const body = await parseJsonSafe(res);
    if (!res.ok || !body?.ok) {
      return {
        ok: false,
        status: res.status,
        error: extractErrorMessage(body, 'Could not approve report.'),
      };
    }
    return {
      ok: true,
      status: res.status,
      data: true,
    };
  } catch {
    return {
      ok: false,
      error: 'Network error approving report.',
    };
  }
}

export async function rejectWasteReport(
  reviewKey: string,
  reportId: string,
  options: AiClientOptions = {}
): Promise<AiClientResult<true>> {
  const fetchFn = options.fetchImpl ?? fetch;
  try {
    const res = await fetchFn(
      buildAiApiUrl(`/api/reports/${encodeURIComponent(reportId)}/reject`, options.baseUrl),
      {
        method: 'POST',
        headers: { 'x-review-key': reviewKey },
        signal: options.signal,
      }
    );
    const body = await parseJsonSafe(res);
    if (!res.ok || !body?.ok) {
      return {
        ok: false,
        status: res.status,
        error: extractErrorMessage(body, 'Could not reject report.'),
      };
    }
    return {
      ok: true,
      status: res.status,
      data: true,
    };
  } catch {
    return {
      ok: false,
      error: 'Network error rejecting report.',
    };
  }
}

// ── Existing AI Fallback Classification Client ──

export async function classifyWasteItem(
  itemName: string,
  options: AiClientOptions = {}
): Promise<AiClientResult<WasteItem>> {
  const fetchFn = options.fetchImpl ?? fetch;
  try {
    const res = await fetchFn(buildAiApiUrl('/api/classify', options.baseUrl), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ item: itemName }),
      signal: options.signal,
    });
    const body = await parseJsonSafe(res);
    if (!res.ok || !body?.item) {
      return {
        ok: false,
        status: res.status,
        error: extractErrorMessage(body, 'Could not classify item. Please try again.'),
      };
    }
    return {
      ok: true,
      status: res.status,
      data: body.item as WasteItem,
    };
  } catch {
    return {
      ok: false,
      error: 'Network error reaching SORTX. Please try again.',
    };
  }
}

export async function classifyWasteBatch(
  itemNames: string[],
  options: AiClientOptions = {}
): Promise<AiClientResult<WasteItem[]>> {
  const fetchFn = options.fetchImpl ?? fetch;
  try {
    const res = await fetchFn(buildAiApiUrl('/api/classify-batch', options.baseUrl), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: itemNames }),
      signal: options.signal,
    });
    const body = await parseJsonSafe(res);
    if (!res.ok || !Array.isArray(body?.items)) {
      return {
        ok: false,
        status: res.status,
        error: extractErrorMessage(body, `Could not classify ${itemNames.length} custom item(s) with AI.`),
      };
    }
    return {
      ok: true,
      status: res.status,
      data: body.items as WasteItem[],
    };
  } catch {
    return {
      ok: false,
      error: `Network error classifying ${itemNames.length} custom item(s) with AI.`,
    };
  }
}
