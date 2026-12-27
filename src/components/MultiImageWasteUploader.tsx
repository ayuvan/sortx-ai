import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  HelpCircle,
  ImagePlus,
  Leaf,
  Loader2,
  Play,
  Recycle,
  Shield,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BIN_META, type WasteCategory, type WasteItem } from '../data/wasteCatalog';
import {
  classifyWasteItem,
  getWasteGuideResult,
  searchWithPhoto,
} from '../services/wasteAiClient';
import { isUnidentified, type FoundResponse, type GuideSearchResponse } from '../utils/wasteSearch';
import {
  MAX_IMAGE_BYTES,
  MAX_MULTI_IMAGES,
  formatImageSize,
  preparePhotoForUpload,
  summarizeImageResults,
  validateIncomingImages,
  type ImageAnalysisResult,
} from '../utils/multiImageUpload';
import { WasteCameraModal } from './WasteCameraModal';

export type ClassifiedSortEntry =
  | { kind: 'guide'; found: FoundResponse }
  | { kind: 'ai'; item: WasteItem };

interface MultiImageWasteUploaderProps {
  onSortClassified?: (entries: ClassifiedSortEntry[]) => void;
}

interface UploadedImageItem {
  id: string;
  file: File;
  previewUrl: string;
  analysis: ImageAnalysisResult;
  sortedToStage: boolean;
}

const BIN_ORDER: WasteCategory[] = ['wet', 'dry', 'sanitary', 'special'];

function createIdleAnalysis(): ImageAnalysisResult {
  return {
    status: 'idle',
    detectedName: null,
    bin: null,
    disposalInstructions: null,
    reason: null,
    warning: null,
    verified: false,
    isAiEstimate: false,
    sourceName: null,
    sourceUrl: null,
    message: null,
  };
}

function renderBinIcon(category: WasteCategory, className = 'w-3.5 h-3.5') {
  if (category === 'dry') return <Recycle className={className} />;
  if (category === 'wet') return <Leaf className={className} />;
  if (category === 'sanitary') return <AlertTriangle className={className} />;
  return <Shield className={className} />;
}

function analysisFromGuideResponse(
  guide: GuideSearchResponse,
  detectedName: string | null
): ImageAnalysisResult {
  if (guide.status === 'found') {
    return {
      status: 'classified',
      detectedName: guide.item.name,
      bin: guide.result.bin,
      disposalInstructions: guide.result.prepare || guide.result.reason,
      reason: guide.result.reason,
      warning: guide.result.warning,
      verified: guide.item.verified,
      isAiEstimate: false,
      sourceName: guide.result.source_name,
      sourceUrl: guide.result.source_url,
      message: null,
      guide,
    };
  }

  if (guide.status === 'question') {
    return {
      status: 'question',
      detectedName: guide.item.name,
      bin: null,
      disposalInstructions: null,
      reason: null,
      warning: null,
      verified: false,
      isAiEstimate: false,
      sourceName: null,
      sourceUrl: null,
      message: guide.question,
      guide,
    };
  }

  if (guide.status === 'choose') {
    return {
      status: 'choose',
      detectedName: detectedName || 'Multiple possible items',
      bin: null,
      disposalInstructions: null,
      reason: null,
      warning: null,
      verified: false,
      isAiEstimate: false,
      sourceName: null,
      sourceUrl: null,
      message: 'Select the closest matching item to confirm its bin.',
      guide,
    };
  }

  return {
    status: 'unidentified',
    detectedName: detectedName || null,
    bin: null,
    disposalInstructions: null,
    reason: null,
    warning: null,
    verified: false,
    isAiEstimate: false,
    sourceName: null,
    sourceUrl: null,
    message:
      guide.message ||
      'We could not reliably identify the waste item in this image. Try a clearer photo of a single item.',
    guide,
  };
}

export function MultiImageWasteUploader({ onSortClassified }: MultiImageWasteUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const consentCheckboxRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const objectUrlsRef = useRef<Set<string>>(new Set());

  const [images, setImages] = useState<UploadedImageItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [consentGiven, setConsentGiven] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progressCount, setProgressCount] = useState({ completed: 0, total: 0 });
  const [resolvingIds, setResolvingIds] = useState<Set<string>>(new Set());
  const [cameraOpen, setCameraOpen] = useState(false);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      abortControllerRef.current?.abort();
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const summary = useMemo(
    () => summarizeImageResults(images.map((item) => item.analysis)),
    [images]
  );

  const hasResults = useMemo(
    () => images.some((item) => item.analysis.status !== 'idle'),
    [images]
  );

  const sortableClassifiedImages = useMemo(
    () =>
      images.filter(
        (item) =>
          !item.sortedToStage &&
          item.analysis.status === 'classified' &&
          ((item.analysis.guide && item.analysis.guide.status === 'found') || item.analysis.aiItem)
      ),
    [images]
  );

  const addFiles = (fileList: FileList | File[] | null) => {
    if (!fileList || fileList.length === 0) return;
    const incoming = Array.from(fileList);
    const validation = validateIncomingImages(incoming, images.length, MAX_MULTI_IMAGES, MAX_IMAGE_BYTES);
    setUploadErrors(validation.errors);

    if (validation.accepted.length === 0) return;

    const now = Date.now();
    const additions: UploadedImageItem[] = validation.accepted.map((file, idx) => {
      const previewUrl = URL.createObjectURL(file);
      objectUrlsRef.current.add(previewUrl);
      return {
        id: `img-${now}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl,
        analysis: createIdleAnalysis(),
        sortedToStage: false,
      };
    });

    setImages((prev) => [...prev, ...additions]);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    addFiles(e.target.files);
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!dragging) setDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    addFiles(e.dataTransfer.files);
  };

  const handleRemoveImage = (id: string) => {
    if (isAnalyzing) return;
    setImages((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        objectUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
    setUploadErrors([]);
  };

  const handleClearAll = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsAnalyzing(false);
    setProgressCount({ completed: 0, total: 0 });
    setUploadErrors([]);
    setConsentError(null);
    setImages((prev) => {
      prev.forEach((item) => {
        URL.revokeObjectURL(item.previewUrl);
        objectUrlsRef.current.delete(item.previewUrl);
      });
      return [];
    });
  };

  const updateItemAnalysis = (id: string, analysis: ImageAnalysisResult) => {
    setImages((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              analysis,
              sortedToStage: analysis.status === 'classified' ? item.sortedToStage : false,
            }
          : item
      )
    );
  };

  const analyzeSingleImage = async (
    entry: UploadedImageItem,
    signal: AbortSignal
  ): Promise<ImageAnalysisResult> => {
    const prepared = await preparePhotoForUpload(entry.file);
    if (prepared.size > MAX_IMAGE_BYTES) {
      return {
        ...createIdleAnalysis(),
        status: 'error',
        message: 'This image exceeds the 8 MB limit even after compression. Please use a smaller photo.',
      };
    }

    const photoRes = await searchWithPhoto(prepared, { signal });
    if (signal.aborted) {
      return createIdleAnalysis();
    }

    if (!photoRes.ok || !photoRes.data) {
      return {
        ...createIdleAnalysis(),
        status: 'error',
        message:
          photoRes.error ||
          'We could not analyze this image right now. Please try again or search by name above.',
      };
    }

    const { name, guide } = photoRes.data;
    if (!name) {
      return {
        ...createIdleAnalysis(),
        status: 'unidentified',
        message:
          guide.status === 'unknown'
            ? guide.message
            : 'We could not identify a waste item in this photo. Please try a clearer image of one item.',
        guide,
      };
    }

    if (guide.status !== 'unknown') {
      return analysisFromGuideResponse(guide, name);
    }

    // If the item is unlabelled/unidentified, never guess or call AI fallback.
    if (isUnidentified(`${name} ${guide.item?.name ?? ''}`)) {
      return analysisFromGuideResponse(guide, name);
    }

    // Reuse existing /api/classify AI endpoint when the vision model named a real waste item
    // that is not yet in the verified local Chennai guide.
    const aiRes = await classifyWasteItem(name, { signal });
    if (signal.aborted) {
      return createIdleAnalysis();
    }

    if (aiRes.ok && aiRes.data) {
      const item = aiRes.data;
      return {
        status: 'classified',
        detectedName: item.name,
        bin: item.category,
        disposalInstructions: item.preparationTip || item.reasoning || 'Place in the recommended bin.',
        reason: item.reasoning || item.recoveryOutcome || null,
        warning: item.warning ?? null,
        verified: false,
        isAiEstimate: true,
        sourceName: null,
        sourceUrl: null,
        message: null,
        aiItem: item,
      };
    }

    return analysisFromGuideResponse(guide, name);
  };

  const handleAnalyzeAll = async () => {
    if (images.length === 0 || isAnalyzing) return;

    if (!consentGiven) {
      setConsentError(
        'Please confirm consent before sending your images to the AI identification service.'
      );
      consentCheckboxRef.current?.focus();
      return;
    }

    setConsentError(null);
    setUploadErrors([]);

    const targets = images.filter(
      (item) =>
        item.analysis.status === 'idle' ||
        item.analysis.status === 'error' ||
        item.analysis.status === 'unidentified'
    );
    const toProcess = targets.length > 0 ? targets : images;
    const targetIds = new Set(toProcess.map((item) => item.id));

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsAnalyzing(true);
    setProgressCount({ completed: 0, total: toProcess.length });

    setImages((prev) =>
      prev.map((item) =>
        targetIds.has(item.id)
          ? {
              ...item,
              sortedToStage: false,
              analysis: { ...createIdleAnalysis(), status: 'queued' },
            }
          : item
      )
    );

    let completed = 0;
    try {
      for (const entry of toProcess) {
        if (controller.signal.aborted) break;

        updateItemAnalysis(entry.id, { ...createIdleAnalysis(), status: 'analyzing' });
        const result = await analyzeSingleImage(entry, controller.signal);
        if (controller.signal.aborted) break;

        updateItemAnalysis(entry.id, result);
        completed += 1;
        setProgressCount({ completed, total: toProcess.length });
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsAnalyzing(false);
    }
  };

  const handleResolveInteractiveGuide = async (
    imageId: string,
    itemId: string,
    answer?: string
  ) => {
    setResolvingIds((prev) => new Set(prev).add(imageId));
    try {
      const res = await getWasteGuideResult(itemId, answer);
      if (!res.ok || !res.data) {
        updateItemAnalysis(imageId, {
          ...createIdleAnalysis(),
          status: 'error',
          message: res.error || 'Could not resolve that selection. Please try again.',
        });
        return;
      }
      updateItemAnalysis(imageId, analysisFromGuideResponse(res.data, null));
    } finally {
      setResolvingIds((prev) => {
        const next = new Set(prev);
        next.delete(imageId);
        return next;
      });
    }
  };

  const handleSendItemsToStage = (targets: UploadedImageItem[]) => {
    if (!onSortClassified || targets.length === 0) return;
    const entries: ClassifiedSortEntry[] = [];
    const sentIds = new Set<string>();

    for (const item of targets) {
      if (item.analysis.guide && item.analysis.guide.status === 'found') {
        entries.push({ kind: 'guide', found: item.analysis.guide });
        sentIds.add(item.id);
      } else if (item.analysis.aiItem) {
        entries.push({ kind: 'ai', item: item.analysis.aiItem });
        sentIds.add(item.id);
      }
    }

    if (entries.length === 0) return;
    onSortClassified(entries);
    setImages((prev) =>
      prev.map((item) => (sentIds.has(item.id) ? { ...item, sortedToStage: true } : item))
    );
    const stageEl = document.getElementById('stage-top');
    stageEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const progressPct =
    progressCount.total > 0
      ? Math.round((progressCount.completed / progressCount.total) * 100)
      : 0;

  const canAddMore = images.length < MAX_MULTI_IMAGES && !isAnalyzing;

  return (
    <section
      id="multi-image-upload"
      aria-labelledby="multi-image-upload-heading"
      data-testid="multi-image-uploader"
      className="rounded-2xl border border-[#263e34] bg-[#0e1b16]/78 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_16px_40px_rgba(0,0,0,0.28)] p-5 sm:p-6"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
        <div>
          <h2
            id="multi-image-upload-heading"
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-white"
          >
            Upload Waste Images
          </h2>
          <p className="text-xs sm:text-sm text-[#a6bbb0] mt-1">
            Upload one or multiple waste photos to identify each item and sort it into Wet, Dry, Sanitary, or Special waste.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#9cb4a8] tabular-nums shrink-0">
          <span data-testid="multi-image-count" className="font-semibold text-[#8fe5bc]">
            {images.length} / {MAX_MULTI_IMAGES} selected
          </span>
          <span aria-hidden="true">·</span>
          <span>JPG, JPEG, PNG, WEBP</span>
          <span aria-hidden="true">·</span>
          <span>Max 8 MB each</span>
        </div>
      </div>

      {/* Drag-and-Drop Zone */}
      <div
        id="multi-image-dropzone"
        role="region"
        aria-label="Waste image upload dropzone"
        data-testid="multi-image-dropzone"
        data-tour="image-upload-zone"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative rounded-xl border border-dashed px-5 py-7 sm:py-8 text-center transition-all duration-200 ${
          dragging
            ? 'border-[#5cd69d] bg-[#163126]/85 shadow-[inset_0_0_0_1px_rgba(92,214,157,0.3)]'
            : 'border-[#335244] bg-[#0b1612]/65 hover:border-[#4b7a64] hover:bg-[#10201a]/75'
        }`}
      >
        <input
          ref={fileInputRef}
          id="multi-waste-image-input"
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          onChange={handleFileInputChange}
          aria-label="Upload waste images"
          data-testid="multi-image-input"
          className="hidden"
          disabled={!canAddMore}
        />

        <div className="flex flex-col items-center max-w-md mx-auto">
          <button
            type="button"
            disabled={!canAddMore}
            onClick={() => setCameraOpen(true)}
            aria-label="Open camera to capture waste photo"
            title={canAddMore ? 'Open camera' : `Maximum of ${MAX_MULTI_IMAGES} images reached`}
            data-testid="multi-image-camera-icon-btn"
            className="w-12 h-12 rounded-xl bg-[#162c23] border border-[#2f5344] flex items-center justify-center text-[#6de0aa] mb-3.5 hover:bg-[#1e3d30] hover:border-[#5cd69d] hover:text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {dragging ? <Upload className="w-5 h-5" /> : <Camera className="w-5 h-5" />}
          </button>
          <p className="text-sm sm:text-base font-semibold text-white">
            Drag and drop images here or browse files
          </p>
          <p className="text-xs text-[#95ada1] mt-1.5 leading-relaxed">
            Up to {MAX_MULTI_IMAGES} images per batch · JPG, JPEG, PNG, or WEBP · Max 8 MB per image
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              id="camera-capture-btn"
              type="button"
              disabled={!canAddMore}
              onClick={() => setCameraOpen(true)}
              data-testid="multi-image-camera-btn"
              data-tour="camera-capture-btn"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3ba976] text-[#09140f] hover:bg-[#4ec48d] transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Open Camera</span>
            </button>
            <button
              id="multi-image-browse-btn"
              type="button"
              disabled={!canAddMore}
              onClick={() => fileInputRef.current?.click()}
              data-testid="multi-image-browse-btn"
              data-tour="multi-image-browse-btn"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1c3329] border border-[#3a6352] text-white hover:bg-[#244235] hover:border-[#5cd69d] transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ImagePlus className="w-3.5 h-3.5 text-[#7de0b1]" />
              <span>{images.length > 0 ? 'Add More Images' : 'Browse Files'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Validation Errors */}
      {uploadErrors.length > 0 && (
        <div
          role="alert"
          data-testid="multi-image-errors"
          className="mt-4 rounded-xl border border-[#733b31] bg-[#2a1714]/90 px-4 py-3 text-xs text-[#f5c0b6]"
        >
          <div className="flex items-start justify-between gap-3">
            <ul className="space-y-1 list-disc list-inside">
              {uploadErrors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setUploadErrors([])}
              aria-label="Dismiss upload errors"
              className="p-1 rounded text-[#e2a79c] hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Selected Images Thumbnail Grid + Controls */}
      {images.length > 0 && (
        <div className="mt-6 pt-5 border-t border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
            <div className="text-xs text-[#c7d8cf]">
              <span className="font-semibold text-white">Selected Photos</span>
              <span className="mx-2 text-white/30" aria-hidden="true">·</span>
              <span className="tabular-nums text-[#95ada1]">
                {images.length} {images.length === 1 ? 'image' : 'images'} ready
                {images.length < MAX_MULTI_IMAGES
                  ? ` (${MAX_MULTI_IMAGES - images.length} more allowed)`
                  : ' (maximum reached)'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canAddMore && (
                <>
                  <button
                    type="button"
                    onClick={() => setCameraOpen(true)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--color-lab-border)] text-[#cde0d6] hover:text-white hover:border-[#4b7563] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Camera</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--color-lab-border)] text-[#cde0d6] hover:text-white hover:border-[#4b7563] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>Add More</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={handleClearAll}
                data-testid="multi-image-clear-all"
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#563330] text-[#f2b8ad] hover:bg-[#331b19] hover:text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>
            </div>
          </div>

          {/* Responsive Thumbnail Grid */}
          <div
            data-testid="multi-image-preview-grid"
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5"
          >
            {images.map((item) => {
              const status = item.analysis.status;
              const isItemBusy = status === 'analyzing' || status === 'queued';

              return (
                <div
                  key={item.id}
                  data-testid="multi-image-preview-card"
                  className="multi-image-card-in group relative rounded-xl overflow-hidden border border-[#273f35] bg-[#111f1a]/90"
                >
                  <div className="relative aspect-[4/3] bg-[#0a130f] overflow-hidden">
                    <img
                      src={item.previewUrl}
                      alt={`Uploaded waste preview: ${item.file.name}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    {status === 'analyzing' && (
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-[#08130e]/50 overflow-hidden flex items-center justify-center"
                      >
                        <div className="multi-image-scan-beam absolute inset-x-0 top-0 h-1/2" />
                        <Loader2 className="relative z-10 w-5 h-5 text-[#7de0b1] animate-spin" />
                      </div>
                    )}
                    {status === 'queued' && (
                      <div className="absolute inset-0 bg-[#08130e]/55 flex items-center justify-center">
                        <span className="text-[11px] font-medium text-[#d4e5dc]">Queued…</span>
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => handleRemoveImage(item.id)}
                      aria-label={`Remove ${item.file.name}`}
                      data-testid="multi-image-remove-btn"
                      className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-[#09120e]/85 border border-white/15 text-[#dce8e1] hover:bg-[#7d2327] hover:border-[#e35458] hover:text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="px-3 py-2.5">
                    <p
                      title={item.file.name}
                      className="text-xs font-medium text-white truncate"
                    >
                      {item.file.name}
                    </p>
                    <div className="flex items-center justify-between gap-2 mt-0.5 text-[11px] text-[#90a89c] tabular-nums">
                      <span>{formatImageSize(item.file.size)}</span>
                      {status === 'classified' && item.analysis.bin && (
                        <span
                          className="font-semibold truncate"
                          style={{ color: BIN_META[item.analysis.bin].textCss }}
                        >
                          {BIN_META[item.analysis.bin].shortLabel}
                        </span>
                      )}
                      {status === 'unidentified' && (
                        <span className="text-[#f2b878] font-medium">Unidentified</span>
                      )}
                      {(status === 'question' || status === 'choose') && (
                        <span className="text-[#7dc1f2] font-medium">Needs detail</span>
                      )}
                      {status === 'error' && (
                        <span className="text-[#f29e92] font-medium">Error</span>
                      )}
                      {isItemBusy && (
                        <span className="text-[#7de0b1] font-medium">
                          {status === 'analyzing' ? 'Analyzing…' : 'Waiting…'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Consent Checkbox & Analyze Action Bar */}
          <div className="mt-5 pt-4 border-t border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <label className="flex items-start gap-2.5 text-xs text-[#bfd2c8] cursor-pointer max-w-2xl leading-relaxed">
              <input
                ref={consentCheckboxRef}
                type="checkbox"
                checked={consentGiven}
                onChange={(e) => {
                  setConsentGiven(e.target.checked);
                  if (e.target.checked && consentError) setConsentError(null);
                }}
                data-testid="multi-image-consent-checkbox"
                className="mt-0.5 w-4 h-4 rounded border-[#3d6352] bg-[#0b1511] accent-[#3ba976] shrink-0 cursor-pointer"
              />
              <span>
                I consent to sending these images to Google's AI service for temporary waste identification. Photos are processed in memory and never stored permanently. Please keep people and personal addresses out of frame.
              </span>
            </label>

            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => void handleAnalyzeAll()}
              data-testid="analyze-all-images-btn"
              className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#3ba976] text-[#09140f] hover:bg-[#4ec48d] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="tabular-nums">
                    Analyzing {progressCount.completed}/{progressCount.total}…
                  </span>
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4" />
                  <span>Analyze All Images</span>
                </>
              )}
            </button>
          </div>

          {consentError && (
            <p
              role="alert"
              data-testid="multi-image-consent-error"
              className="mt-3 px-3.5 py-2 rounded-lg bg-[#2a2114] border border-[#6e5225] text-xs text-[#f6d28b]"
            >
              {consentError}
            </p>
          )}

          {/* Analysis Progress Bar */}
          {isAnalyzing && progressCount.total > 0 && (
            <div
              role="status"
              aria-live="polite"
              data-testid="multi-image-progress"
              className="mt-4 rounded-xl bg-[#0b1612]/80 border border-[#244034] px-4 py-3"
            >
              <div className="flex items-center justify-between text-xs text-[#cce0d5] mb-2 tabular-nums">
                <span>
                  Analyzing image {Math.min(progressCount.completed + 1, progressCount.total)} of{' '}
                  {progressCount.total}…
                </span>
                <span className="font-mono font-semibold text-[#7de0b1]">{progressPct}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#1a2d25] overflow-hidden">
                <div
                  className="h-full bg-[#4ec48d] transition-all duration-300"
                  style={{ width: `${Math.max(8, progressPct)}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Classification Results Dashboard */}
      {hasResults && (
        <div
          data-testid="multi-image-results-dashboard"
          className="mt-6 pt-6 border-t border-white/12 space-y-5"
        >
          {/* Overall 4-Bin Summary Strip */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-white">
                Classification Results
              </h3>
              <p className="text-xs text-[#9ab1a5] mt-0.5 tabular-nums">
                {summary.analyzed} of {summary.total} analyzed · {summary.classified} classified
                {summary.needsInput > 0 ? ` · ${summary.needsInput} need confirmation` : ''}
                {summary.unidentified > 0 ? ` · ${summary.unidentified} unidentified` : ''}
                {summary.errors > 0 ? ` · ${summary.errors} failed` : ''}
              </p>
            </div>

            {onSortClassified && sortableClassifiedImages.length > 0 && (
              <button
                type="button"
                onClick={() => handleSendItemsToStage(sortableClassifiedImages)}
                data-testid="sort-classified-3d-btn"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1d342a] border border-[#3e6d59] text-[#a7f0cb] hover:bg-[#264638] hover:text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Sort {sortableClassifiedImages.length} Classified in 3D</span>
              </button>
            )}
          </div>

          {/* 4-Category Summary Counters */}
          <div
            data-testid="multi-image-summary-grid"
            className="grid grid-cols-2 lg:grid-cols-4 gap-3"
          >
            {BIN_ORDER.map((cat) => {
              const meta = BIN_META[cat];
              const count = summary.bins[cat];
              return (
                <div
                  key={cat}
                  data-testid={`summary-bin-${cat}`}
                  style={{
                    backgroundColor: count > 0 ? meta.bgCss : 'rgba(13, 25, 20, 0.72)',
                    borderColor: count > 0 ? meta.borderCss : 'rgba(255, 255, 255, 0.09)',
                  }}
                  className="rounded-xl border px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between gap-2 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div
                      className="flex items-center gap-1.5 text-xs font-semibold min-w-0"
                      style={{ color: meta.textCss }}
                    >
                      <span className="shrink-0">{renderBinIcon(cat, 'w-3.5 h-3.5')}</span>
                      <span className="truncate">{meta.label}</span>
                    </div>
                    <p className="text-[11px] text-[#98aea3] mt-0.5 truncate">{meta.colourName}</p>
                  </div>
                  <span
                    data-testid={`summary-count-${cat}`}
                    className="font-mono text-lg sm:text-xl font-bold tabular-nums shrink-0"
                    style={{ color: count > 0 ? '#ffffff' : '#6c8277' }}
                  >
                    {count}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Individual Image Result Cards */}
          <div
            data-testid="multi-image-result-cards"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            {images
              .filter((item) => item.analysis.status !== 'idle')
              .map((item) => {
                const { analysis } = item;
                const binMeta = analysis.bin ? BIN_META[analysis.bin] : null;
                const isResolving = resolvingIds.has(item.id);

                return (
                  <article
                    key={`result-${item.id}`}
                    data-testid="multi-image-result-card"
                    data-status={analysis.status}
                    data-bin={analysis.bin ?? ''}
                    className="multi-image-card-in rounded-xl border border-[#273f35] bg-[#101e19]/85 backdrop-blur-md overflow-hidden flex flex-col"
                  >
                    {/* Original Uploaded Image */}
                    <div className="relative aspect-[16/10] bg-[#0a130f] overflow-hidden border-b border-white/8">
                      <img
                        src={item.previewUrl}
                        alt={
                          analysis.detectedName
                            ? `${analysis.detectedName} (${item.file.name})`
                            : item.file.name
                        }
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-3.5 pt-6 pb-2">
                        <p className="text-[11px] text-[#d6e4dc] truncate" title={item.file.name}>
                          {item.file.name}
                        </p>
                      </div>
                    </div>

                    {/* Card Details */}
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      {(analysis.status === 'queued' || analysis.status === 'analyzing') && (
                        <div className="py-4 flex items-center gap-2.5 text-xs text-[#9cb5a9]">
                          <Loader2 className="w-4 h-4 text-[#5cd69d] animate-spin shrink-0" />
                          <span>
                            {analysis.status === 'analyzing'
                              ? 'Identifying waste item with SORTX AI…'
                              : 'Waiting in analysis queue…'}
                          </span>
                        </div>
                      )}

                      {analysis.status === 'classified' && binMeta && analysis.bin && (
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border"
                              style={{
                                backgroundColor: binMeta.bgCss,
                                borderColor: binMeta.borderCss,
                                color: binMeta.textCss,
                              }}
                            >
                              {renderBinIcon(analysis.bin, 'w-3.5 h-3.5')}
                              <span>
                                {binMeta.label} · {binMeta.colourName}
                              </span>
                            </span>
                            {item.sortedToStage && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7de0b1]">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Sorted</span>
                              </span>
                            )}
                          </div>

                          <h4 className="font-display text-base font-bold text-white leading-snug">
                            {analysis.detectedName}
                          </h4>

                          {analysis.disposalInstructions && (
                            <p className="text-xs text-[#d6e5dd] leading-relaxed">
                              <strong className="text-white">Disposal:</strong>{' '}
                              {analysis.disposalInstructions}
                            </p>
                          )}

                          {analysis.reason &&
                            analysis.reason !== analysis.disposalInstructions && (
                              <p className="text-xs text-[#9ab1a5] leading-relaxed">
                                {analysis.reason}
                              </p>
                            )}

                          {analysis.warning && (
                            <p className="text-xs text-[#f6be78] font-medium leading-relaxed">
                              Warning: {analysis.warning}
                            </p>
                          )}

                          <div className="pt-2 border-t border-white/8 flex items-center justify-between gap-2 text-[11px] text-[#8ca397]">
                            <span>
                              {analysis.isAiEstimate
                                ? 'AI estimate · Not yet verified'
                                : analysis.verified
                                  ? 'Verified Chennai guide rule'
                                  : 'Community guide rule'}
                            </span>

                            {onSortClassified && !item.sortedToStage && (
                              <button
                                type="button"
                                onClick={() => handleSendItemsToStage([item])}
                                className="text-[#7de0b1] hover:text-white font-semibold whitespace-nowrap cursor-pointer"
                              >
                                Sort in 3D →
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {analysis.status === 'question' &&
                        analysis.guide &&
                        analysis.guide.status === 'question' && (
                          <div className="space-y-3">
                            <div className="flex items-start gap-2">
                              <HelpCircle className="w-4 h-4 text-[#6dbaf0] mt-0.5 shrink-0" />
                              <div>
                                <p className="text-xs font-semibold text-[#6dbaf0]">
                                  {analysis.detectedName} · Follow-up needed
                                </p>
                                <p className="text-sm font-semibold text-white mt-0.5">
                                  {analysis.guide.question}
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {analysis.guide.options.map((opt) => (
                                <button
                                  key={opt.answer}
                                  type="button"
                                  disabled={isResolving}
                                  onClick={() =>
                                    void handleResolveInteractiveGuide(
                                      item.id,
                                      analysis.guide!.status === 'question'
                                        ? analysis.guide!.item.id
                                        : '',
                                      opt.answer
                                    )
                                  }
                                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#1a2c25] border border-[#3a5c4e] text-white hover:bg-[#253f34] transition-colors cursor-pointer disabled:opacity-60"
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                      {analysis.status === 'choose' &&
                        analysis.guide &&
                        analysis.guide.status === 'choose' && (
                          <div className="space-y-2.5">
                            <p className="text-xs font-semibold text-[#6dbaf0]">
                              Detected: {analysis.detectedName}
                            </p>
                            <p className="text-xs text-[#d6e5dd]">
                              Select the exact item to confirm its bin:
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {analysis.guide.matches.map((match) => (
                                <button
                                  key={match.id}
                                  type="button"
                                  disabled={isResolving}
                                  onClick={() =>
                                    void handleResolveInteractiveGuide(item.id, match.id)
                                  }
                                  className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#182620] border border-[#325144] text-white hover:border-[#5cd69d] transition-colors cursor-pointer disabled:opacity-60"
                                >
                                  {match.name}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                      {analysis.status === 'unidentified' && (
                        <div className="space-y-2">
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f2b878]">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Could not identify item</span>
                          </div>
                          {analysis.detectedName && (
                            <p className="text-xs text-white font-medium">
                              Observed: {analysis.detectedName}
                            </p>
                          )}
                          <p className="text-xs text-[#b8cbc1] leading-relaxed">
                            {analysis.message ||
                              'This image could not be reliably identified. No bin was guessed—try taking a clearer photo of a single item.'}
                          </p>
                        </div>
                      )}

                      {analysis.status === 'error' && (
                        <div className="space-y-2">
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f29e92]">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Analysis failed</span>
                          </div>
                          <p className="text-xs text-[#e5bcb4] leading-relaxed">
                            {analysis.message ||
                              'Something went wrong while analyzing this image. Please try again.'}
                          </p>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
          </div>
        </div>
      )}

      <WasteCameraModal
        open={cameraOpen}
        currentCount={images.length}
        maxImages={MAX_MULTI_IMAGES}
        onCapture={(file) => addFiles([file])}
        onClose={() => setCameraOpen(false)}
      />
    </section>
  );
}
