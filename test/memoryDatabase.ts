// A stand-in for Supabase, so tests are fast and never touch real data.
import type { Database, WasteReport } from '../db.ts';
import type { GuideItem } from '../src/data/guideItems.ts';

export function createMemoryDatabase(startItems: GuideItem[]): Database {
  const items = structuredClone(startItems);
  const reports: WasteReport[] = [];

  function close(report: WasteReport, status: 'approved' | 'rejected') {
    report.status = status;
    report.reviewed_at = new Date().toISOString();
  }

  return {
    async getItems() {
      return items;
    },
    async saveItems(newItems) {
      items.push(...newItems);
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
        if (items[index].question) return 'has_question';
        items[index] = item;
      } else {
        if (index !== -1) return 'name_taken';
        items.push(item);
      }
      close(report, 'approved');
      return 'ok';
    },
    async rejectReport(id) {
      const report = reports.find((r) => r.id === id && r.status === 'pending');
      if (!report) return null;
      close(report, 'rejected');
      return report;
    },
  };
}
