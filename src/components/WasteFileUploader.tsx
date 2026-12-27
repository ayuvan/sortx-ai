import React, { useRef, useState } from 'react';
import { FileJson, FileText, Loader2, Upload } from 'lucide-react';
import type { WasteItem } from '../data/wasteCatalog';
import { classifyWasteBatch } from '../services/wasteAiClient';
import {
  parseWasteUploadFile,
  SAMPLE_JSON_CONTENT,
  SAMPLE_TXT_CONTENT,
} from '../utils/wasteFileParser';

interface WasteFileUploaderProps {
  onEnqueueBatch: (items: WasteItem[]) => void;
}

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function WasteFileUploader({ onEnqueueBatch }: WasteFileUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'warning' | 'error';
    message: string;
    details?: string[];
  } | null>(null);

  const processFile = async (file: File) => {
    const ext = file.name.toLowerCase();
    if (!ext.endsWith('.txt') && !ext.endsWith('.json')) {
      setFeedback({
        kind: 'error',
        message: `Unsupported file "${file.name}". Please upload a .txt or .json file.`,
      });
      return;
    }

    if (file.size > 1_000_000) {
      setFeedback({
        kind: 'error',
        message: 'File exceeds the 1 MB upload limit.',
      });
      return;
    }

    setProcessing(true);
    setFeedback(null);

    try {
      const text = await file.text();
      const parsed = parseWasteUploadFile(file.name, text);

      if (parsed.error) {
        setFeedback({ kind: 'error', message: parsed.error });
        return;
      }

      const readyToThrow: WasteItem[] = [
        ...parsed.matchedItems,
        ...parsed.explicitCustomItems,
      ];
      const warnings = [...parsed.warnings];

      if (parsed.unknownEntries.length > 0) {
        const result = await classifyWasteBatch(
          parsed.unknownEntries.map((e) => e.rawName)
        );
        if (result.ok && result.data) {
          readyToThrow.push(...result.data);
          const skipped = parsed.unknownEntries.length - result.data.length;
          if (skipped > 0) warnings.push(`The AI could not choose a bin for ${skipped} item(s).`);
        } else {
          warnings.push(
            result.error ||
              `Could not classify ${parsed.unknownEntries.length} custom item(s) with AI.`
          );
        }
      }

      if (readyToThrow.length > 0) {
        onEnqueueBatch(readyToThrow);
        const dryCount = readyToThrow.filter((i) => i.category === 'dry').length;
        const wetCount = readyToThrow.length - dryCount;
        setFeedback({
          kind: warnings.length > 0 ? 'warning' : 'success',
          message: `Queued ${readyToThrow.length} ${
            readyToThrow.length === 1 ? 'item' : 'items'
          } from ${file.name} (${dryCount} Dry · ${wetCount} Wet).`,
          details: warnings.length > 0 ? warnings : undefined,
        });

        const stageEl = document.getElementById('stage-top');
        stageEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        setFeedback({
          kind: 'error',
          message: `No items from ${file.name} could be queued.`,
          details: warnings,
        });
      }
    } catch {
      setFeedback({
        kind: 'error',
        message: 'Failed to read the uploaded file. Please try again.',
      });
    } finally {
      setProcessing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  return (
    <div>
      <div
        id="import-waste-list-zone"
        data-tour="import-waste-list"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border border-dashed px-5 py-4 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4 ${
          dragging
            ? 'border-[#45c78a] bg-[#162b22]'
            : 'border-[var(--color-lab-border)] bg-[var(--color-lab-surface)]'
        }`}
      >
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-[#1c2e26] border border-[#2d473c] flex items-center justify-center text-[#5cd69d] shrink-0">
            {processing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">
              Import waste list (.txt or .json)
            </p>
            <p className="text-xs text-[var(--color-lab-muted)] mt-0.5">
              Drop a file or browse. One item per line for <code className="font-mono text-[#d0ddd6]">.txt</code>, or an array / <code className="font-mono text-[#d0ddd6]">{`{ "items": [...] }`}</code> for <code className="font-mono text-[#d0ddd6]">.json</code>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => downloadTextFile('data-dynamos-sample.txt', SAMPLE_TXT_CONTENT, 'text/plain;charset=utf-8')}
            className="px-3 py-2 text-xs font-medium text-[var(--color-lab-muted)] border border-[var(--color-lab-border)] rounded-lg hover:text-white hover:border-[#4b6a5d] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Sample .txt</span>
          </button>
          <button
            type="button"
            onClick={() => downloadTextFile('data-dynamos-sample.json', SAMPLE_JSON_CONTENT, 'application/json;charset=utf-8')}
            className="px-3 py-2 text-xs font-medium text-[var(--color-lab-muted)] border border-[var(--color-lab-border)] rounded-lg hover:text-white hover:border-[#4b6a5d] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FileJson className="w-3.5 h-3.5" />
            <span>Sample .json</span>
          </button>

          <input
            ref={inputRef}
            type="file"
            accept=".txt,.json,text/plain,application/json"
            onChange={handleFileChange}
            className="sr-only"
            id="waste-file-upload"
            aria-label="Upload waste list file (.txt or .json)"
          />
          <button
            type="button"
            disabled={processing}
            onClick={() => inputRef.current?.click()}
            className="px-4 py-2 text-xs font-semibold bg-[#3ba976] text-[#0b1410] rounded-lg hover:bg-[#4ec48d] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {processing ? 'Processing…' : 'Upload File'}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          data-testid="upload-feedback"
          className={`mt-3 px-4 py-2.5 rounded-lg border text-xs ${
            feedback.kind === 'success'
              ? 'bg-[#10241b] border-[#26543e] text-[#8fe5bc]'
              : feedback.kind === 'warning'
                ? 'bg-[#2a2315] border-[#614e25] text-[#edd08e]'
                : 'bg-[#2e1b18] border-[#6e372d] text-[#f2b8ad]'
          }`}
        >
          <p className="font-medium">{feedback.message}</p>
          {feedback.details && feedback.details.length > 0 && (
            <ul className="mt-1 list-disc list-inside space-y-0.5 opacity-90">
              {feedback.details.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
