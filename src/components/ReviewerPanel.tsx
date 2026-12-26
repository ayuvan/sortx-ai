import React, { useState } from 'react';
import { Check, Loader2, Shield, X } from 'lucide-react';
import { BIN_META, type WasteCategory } from '../data/wasteCatalog';
import {
  approveWasteReport,
  fetchReports,
  rejectWasteReport,
  type WasteReportRecord,
} from '../services/wasteAiClient';

interface ReviewerPanelProps {
  open: boolean;
  onClose: () => void;
  onApprovedItem?: (itemName: string, bin: WasteCategory) => void;
}

export function ReviewerPanel({ open, onClose, onApprovedItem }: ReviewerPanelProps) {
  const [reviewKey, setReviewKey] = useState('');
  const [reports, setReports] = useState<WasteReportRecord[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Per-report approval draft fields
  const [activeId, setActiveId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [aliases, setAliases] = useState('');
  const [bin, setBin] = useState<WasteCategory | ''>('');
  const [reason, setReason] = useState('');
  const [prepare, setPrepare] = useState('');
  const [warning, setWarning] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [sourceUrl, setSourceUrl] = useState('https://');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  // After a wrong key, clear it and hide the reports until the right one is entered.
  const showFailure = (status: number | undefined, message: string) => {
    setError(message);
    if (status === 401) {
      setReviewKey('');
      setReports([]);
      setLoaded(false);
    }
  };

  const loadPending = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const key = reviewKey.trim();
    if (!key) {
      setError('Enter the reviewer key to load pending reports.');
      return;
    }
    setLoading(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetchReports(key, 'pending');
      if (!res.ok || !res.data) {
        showFailure(res.status, res.error || 'Could not load pending reports.');
        return;
      }
      setReports(res.data);
      setLoaded(true);
    } finally {
      setLoading(false);
    }
  };

  const startApprove = (rep: WasteReportRecord) => {
    setActiveId(rep.id);
    setName(''); // the reviewer writes a clean name; the resident's text is shown above the form
    setAliases('');
    setBin('');
    setReason('');
    setPrepare('');
    setWarning('');
    setSourceName('');
    setSourceUrl('https://');
    setError(null);
    setStatusMsg(null);
  };

  const handleApproveSubmit = async (e: React.FormEvent, repId: string) => {
    e.preventDefault();
    if (!bin) return; // the form already requires a choice
    setSubmitting(true);
    setError(null);
    try {
      const res = await approveWasteReport(reviewKey.trim(), repId, {
        name: name.trim(),
        aliases: aliases
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        bin,
        reason: reason.trim(),
        prepare: prepare.trim(),
        warning: warning.trim() || null,
        source_name: sourceName.trim(),
        source_url: sourceUrl.trim(),
      });
      if (!res.ok) {
        showFailure(res.status, res.error || 'Approval failed.');
        return;
      }
      setReports((prev) => prev.filter((r) => r.id !== repId));
      setActiveId(null);
      setStatusMsg(`Approved "${name.trim()}" into ${BIN_META[bin].label}. It is now searchable.`);
      onApprovedItem?.(name.trim(), bin);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async (repId: string) => {
    if (!window.confirm('Are you sure you want to reject this report?')) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await rejectWasteReport(reviewKey.trim(), repId);
      if (!res.ok) {
        showFailure(res.status, res.error || 'Could not reject report.');
        return;
      }
      setReports((prev) => prev.filter((r) => r.id !== repId));
      setStatusMsg('Report marked as rejected.');
      if (activeId === repId) setActiveId(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sanitation reviewer panel"
    >
      <div className="w-full max-w-2xl max-h-[86vh] flex flex-col rounded-xl bg-[#111b17] border border-[var(--color-lab-border)] text-[var(--color-lab-ink)] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--color-lab-border)] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-4 h-4 text-[#5cd69d]" />
            <h2 className="text-base font-bold text-white">Review Reported Waste Items</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reviewer panel"
            className="p-1.5 rounded-md text-[var(--color-lab-muted)] hover:text-white hover:bg-[#1f2e28] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <form onSubmit={loadPending} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="password"
              value={reviewKey}
              onChange={(e) => setReviewKey(e.target.value)}
              aria-label="Reviewer key"
              placeholder="Reviewer key"
              className="flex-1 px-3.5 py-2 text-xs rounded-lg bg-[#0d1512] border border-[var(--color-lab-border)] text-white placeholder:text-[#6f8378] focus:outline-none focus:border-[#45c78a]"
              autoComplete="off"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold bg-[#3ba976] text-[#0b1410] rounded-lg hover:bg-[#4ec48d] transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Load Pending</span>
            </button>
          </form>

          {error && (
            <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-[#2e1b18] border border-[#6e372d] text-xs text-[#f2b8ad]">
              {error}
            </div>
          )}

          {statusMsg && (
            <div role="status" className="px-3.5 py-2.5 rounded-lg bg-[#10241b] border border-[#26543e] text-xs text-[#8fe5bc]">
              {statusMsg}
            </div>
          )}

          {loaded && reports.length === 0 && (
            <p className="text-xs text-[var(--color-lab-muted)] py-6 text-center">
              No pending reports right now.
            </p>
          )}

          {reports.map((rep) => (
            <div
              key={rep.id}
              className="rounded-lg border border-[var(--color-lab-border)] bg-[var(--color-lab-surface)] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#d9b56c] uppercase tracking-wide">
                    {rep.type === 'wrong' ? 'Wrong bin report' : 'Missing item report'}
                  </p>
                  <p className="text-sm font-semibold text-white mt-0.5">{rep.item_text}</p>
                  <p className="text-xs text-[var(--color-lab-muted)] mt-1">
                    {new Date(rep.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                  </p>
                  {rep.note && (
                    <p className="text-xs text-[var(--color-lab-muted)] mt-1">Note: {rep.note}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startApprove(rep)}
                    className="px-3 py-1.5 text-xs font-semibold bg-[#3ba976] text-[#0b1410] rounded-md hover:bg-[#4ec48d] cursor-pointer"
                  >
                    Approve…
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleReject(rep.id)}
                    className="px-3 py-1.5 text-xs font-medium border border-[#5e2a2d] text-[#f29b9e] rounded-md hover:bg-[#2b1517] cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              </div>

              {activeId === rep.id && (
                <form
                  onSubmit={(e) => void handleApproveSubmit(e, rep.id)}
                  className="pt-3 border-t border-[var(--color-lab-border)] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs"
                >
                  <div>
                    <label className="block text-[var(--color-lab-muted)] mb-1">Item Name</label>
                    <input
                      required
                      maxLength={80}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3 py-1.5 rounded bg-[#0d1512] border border-[var(--color-lab-border)] text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--color-lab-muted)] mb-1">Target Bin</label>
                    <select
                      required
                      value={bin}
                      onChange={(e) => setBin(e.target.value as WasteCategory)}
                      className="w-full px-3 py-1.5 rounded bg-[#0d1512] border border-[var(--color-lab-border)] text-white"
                    >
                      <option value="" disabled>
                        Choose a bin
                      </option>
                      <option value="wet">Wet (Green)</option>
                      <option value="dry">Dry (Blue)</option>
                      <option value="sanitary">Sanitary (Red)</option>
                      <option value="special">Special (Black)</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[var(--color-lab-muted)] mb-1">
                      Aliases (comma-separated, optional)
                    </label>
                    <input
                      value={aliases}
                      onChange={(e) => setAliases(e.target.value)}
                      placeholder="e.g., styrofoam cup, thermocol"
                      className="w-full px-3 py-1.5 rounded bg-[#0d1512] border border-[var(--color-lab-border)] text-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[var(--color-lab-muted)] mb-1">Reason</label>
                    <input
                      required
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Why this bin is correct"
                      className="w-full px-3 py-1.5 rounded bg-[#0d1512] border border-[var(--color-lab-border)] text-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[var(--color-lab-muted)] mb-1">How to prepare</label>
                    <input
                      required
                      value={prepare}
                      onChange={(e) => setPrepare(e.target.value)}
                      placeholder="e.g., Empty, rinse, and keep dry"
                      className="w-full px-3 py-1.5 rounded bg-[#0d1512] border border-[var(--color-lab-border)] text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--color-lab-muted)] mb-1">Source Name</label>
                    <input
                      required
                      value={sourceName}
                      onChange={(e) => setSourceName(e.target.value)}
                      placeholder="e.g., GCC SWM Rules"
                      className="w-full px-3 py-1.5 rounded bg-[#0d1512] border border-[var(--color-lab-border)] text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--color-lab-muted)] mb-1">
                      Source URL (https://)
                    </label>
                    <input
                      required
                      type="url"
                      value={sourceUrl}
                      onChange={(e) => setSourceUrl(e.target.value)}
                      placeholder="https://chennaicorporation.gov.in/"
                      className="w-full px-3 py-1.5 rounded bg-[#0d1512] border border-[var(--color-lab-border)] text-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[var(--color-lab-muted)] mb-1">
                      Warning (optional)
                    </label>
                    <input
                      value={warning}
                      onChange={(e) => setWarning(e.target.value)}
                      placeholder="e.g., Wrap carefully before disposal"
                      className="w-full px-3 py-1.5 rounded bg-[#0d1512] border border-[var(--color-lab-border)] text-white"
                    />
                  </div>
                  <div className="sm:col-span-2 flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveId(null)}
                      className="px-3 py-1.5 rounded border border-[var(--color-lab-border)] text-[var(--color-lab-muted)] hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-4 py-1.5 rounded font-semibold bg-[#3ba976] text-[#0b1410] hover:bg-[#4ec48d] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Confirm &amp; Publish</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
