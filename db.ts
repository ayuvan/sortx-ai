// All Supabase calls are here. The rest of the app only sees the Database interface,
// so tests can swap in a simple in-memory version (like a Java interface).
import { createClient } from '@supabase/supabase-js';
import { INITIAL_GUIDE_ITEMS, type GuideItem } from './src/data/guideItems.ts';

export type ReportType = 'missing' | 'wrong';
export type ReportStatus = 'pending' | 'approved' | 'rejected';

export interface WasteReport {
  id: string;
  type: ReportType;
  item_text: string;
  item_id: string | null;
  note: string;
  status: ReportStatus;
  created_at: string;
  reviewed_at: string | null;
}

export type NewReport = Pick<WasteReport, 'type' | 'item_text' | 'item_id' | 'note'>;
export type ApproveOutcome = 'ok' | 'not_found' | 'already_reviewed' | 'has_question' | 'name_taken';

export interface Database {
  getItems(): Promise<GuideItem[]>;
  saveItems(items: GuideItem[]): Promise<void>;
  addReport(report: NewReport): Promise<WasteReport>;
  getReport(id: string): Promise<WasteReport | null>;
  listReports(status: ReportStatus): Promise<WasteReport[]>;
  approveReport(id: string, item: GuideItem): Promise<ApproveOutcome>;
  /** Returns false if the report is no longer pending. */
  rejectReport(id: string): Promise<boolean>;
}

export function createInMemoryDatabase(startItems: GuideItem[] = INITIAL_GUIDE_ITEMS): Database {
  const items = structuredClone(startItems);
  const reports: WasteReport[] = [];

  return {
    async getItems() {
      return items;
    },
    async saveItems(newItems) {
      for (const incoming of newItems) {
        const idx = items.findIndex((entry) => entry.id === incoming.id);
        if (idx >= 0) items[idx] = incoming;
        else items.push(incoming);
      }
    },
    async addReport(report) {
      const saved: WasteReport = {
        ...report,
        id: String(reports.length + 1),
        status: 'pending',
        created_at: new Date().toISOString(),
        reviewed_at: null,
      };
      reports.push(saved);
      return saved;
    },
    async getReport(id) {
      return reports.find((r) => r.id === id) ?? null;
    },
    async listReports(status) {
      return reports.filter((r) => r.status === status);
    },
    async approveReport(id, item) {
      const report = reports.find((r) => r.id === id);
      if (!report) return 'not_found';
      if (report.status !== 'pending') return 'already_reviewed';
      const index = items.findIndex((i) => i.id === item.id);
      if (report.type === 'wrong') {
        if (index === -1) return 'not_found';
        if (items[index].question) return 'has_question';
        items[index] = item;
      } else {
        if (index !== -1) return 'name_taken';
        items.push(item);
      }
      report.status = 'approved';
      report.reviewed_at = new Date().toISOString();
      return 'ok';
    },
    async rejectReport(id) {
      const report = reports.find((r) => r.id === id && r.status === 'pending');
      if (!report) return false;
      report.status = 'rejected';
      report.reviewed_at = new Date().toISOString();
      return true;
    },
  };
}

export function connectDatabase(): Database {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_KEY?.trim();
  if (url && key) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return connectToSupabase();
      }
    } catch {
      console.warn('[Data Dynamos] SUPABASE_URL is invalid; falling back to bundled guide items.');
    }
  } else {
    console.warn(
      '[Data Dynamos] SUPABASE_URL or SUPABASE_SERVICE_KEY not set; starting with bundled in-memory guide items.'
    );
  }
  return createInMemoryDatabase(INITIAL_GUIDE_ITEMS);
}

const ITEMS_KEPT_FOR_MS = 5 * 60 * 1000;

// Keeps the item list in memory, so a search does not wait for the database every time.
// Approving a report changes the items, so that clears the list and the next search reads it again.
export function withItemCache(db: Database, keepForMs = ITEMS_KEPT_FOR_MS): Database {
  let saved: Promise<GuideItem[]> | null = null;
  let savedAt = 0;
  const clear = () => {
    saved = null;
  };

  return {
    ...db,
    getItems() {
      if (saved && Date.now() - savedAt < keepForMs) return saved;
      const reading = db.getItems();
      saved = reading;
      savedAt = Date.now();
      // Never keep a failed read, or every search would fail until the time runs out.
      reading.catch(() => {
        if (saved === reading) clear();
      });
      return reading;
    },
    async saveItems(items) {
      await db.saveItems(items);
      clear();
    },
    async approveReport(id, item) {
      const outcome = await db.approveReport(id, item);
      clear();
      return outcome;
    },
  };
}

export function connectToSupabase(): Database {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) {
    throw new Error('SUPABASE_URL or SUPABASE_SERVICE_KEY is missing. Add both to .env, or to Environment on Render.');
  }
  // .origin drops anything after ".supabase.co", such as a copied "/rest/v1/".
  const supabase = createClient(new URL(url).origin, key, { auth: { persistSession: false } });

  return {
    async getItems() {
      const { data, error } = await supabase.from('items').select('*').order('id');
      if (error) throw toError('read items', error);
      return data as GuideItem[];
    },

    async saveItems(items) {
      const { error } = await supabase.from('items').upsert(items);
      if (error) throw toError('save items', error);
    },

    async addReport(report) {
      const { data, error } = await supabase.from('reports').insert(report).select().single();
      if (error) throw toError('add a report', error);
      return toReport(data);
    },

    async getReport(id) {
      if (!isReportId(id)) return null;
      const { data, error } = await supabase.from('reports').select('*').eq('id', id).maybeSingle();
      if (error) throw toError('read a report', error);
      return data && toReport(data);
    },

    async listReports(status) {
      const { data, error } = await supabase.from('reports').select('*').eq('status', status).order('id');
      if (error) throw toError('list reports', error);
      return data.map(toReport);
    },

    async approveReport(id, item) {
      const { data, error } = await supabase.rpc('approve_report', { p_report_id: id, p_item: item });
      if (error) throw toError('approve a report', error);
      return data as ApproveOutcome;
    },

    async rejectReport(id) {
      const { data, error } = await supabase
        .from('reports')
        .update({ status: 'rejected', reviewed_at: new Date().toISOString() })
        .eq('id', id)
        .eq('status', 'pending') // so a report that was just approved cannot be rejected
        .select('id');
      if (error) throw toError('reject a report', error);
      return data.length === 1;
    },
  };
}

// Report ids are whole numbers. Anything else cannot exist.
function isReportId(id: string): boolean {
  return /^\d{1,15}$/.test(id);
}

// The database sends ids as numbers and times ending in "+00:00".
// Our API promises text ids and times ending in "Z".
function toReport(row: any): WasteReport {
  return {
    id: String(row.id),
    type: row.type,
    item_text: row.item_text,
    item_id: row.item_id,
    note: row.note,
    status: row.status,
    created_at: new Date(row.created_at).toISOString(),
    reviewed_at: row.reviewed_at && new Date(row.reviewed_at).toISOString(),
  };
}

// This message goes to the server log only. The browser gets a general message.
function toError(action: string, error: { message: string; code?: string }): Error {
  return new Error(`Database could not ${action}: ${error.message} (${error.code ?? 'no code'})`);
}
