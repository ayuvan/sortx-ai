import type { WasteCategory, WasteItem } from '../data/wasteCatalog';
import type { GuideSearchResponse } from './wasteSearch';

export const MAX_MULTI_IMAGES = 8;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // Matches server MAX_PHOTO_SIZE (8 MB)
export const IMAGE_RESIZE_MAX_PX = 1024;

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'] as const;

export interface FileLike {
  name: string;
  size: number;
  type: string;
}

export interface ImageValidationResult<T extends FileLike = File> {
  accepted: T[];
  errors: string[];
  truncatedCount: number;
}

export type ImageAnalysisStatus =
  | 'idle'
  | 'queued'
  | 'analyzing'
  | 'classified'
  | 'question'
  | 'choose'
  | 'unidentified'
  | 'error';

export interface ImageAnalysisResult {
  status: ImageAnalysisStatus;
  detectedName: string | null;
  bin: WasteCategory | null;
  disposalInstructions: string | null;
  reason: string | null;
  warning: string | null;
  verified: boolean;
  isAiEstimate: boolean;
  sourceName: string | null;
  sourceUrl: string | null;
  message: string | null;
  guide?: GuideSearchResponse;
  aiItem?: WasteItem;
}

export interface MultiImageSummary {
  total: number;
  analyzed: number;
  classified: number;
  unidentified: number;
  needsInput: number;
  errors: number;
  bins: Record<WasteCategory, number>;
}

export function isAllowedImageFile(file: FileLike): boolean {
  const mime = (file.type || '').toLowerCase().trim();
  const lowerName = (file.name || '').toLowerCase().trim();
  const hasAllowedExt = ALLOWED_IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));

  if (mime) {
    return ALLOWED_IMAGE_MIME_TYPES.has(mime);
  }
  return hasAllowedExt;
}

export function formatImageSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateIncomingImages<T extends FileLike>(
  incomingFiles: readonly T[],
  existingCount: number,
  maxImages: number = MAX_MULTI_IMAGES,
  maxBytes: number = MAX_IMAGE_BYTES
): ImageValidationResult<T> {
  const accepted: T[] = [];
  const errors: string[] = [];
  let truncatedCount = 0;

  const remainingSlots = Math.max(0, maxImages - existingCount);

  for (const file of incomingFiles) {
    const safeName = file.name || 'Unnamed file';
    if (!isAllowedImageFile(file)) {
      errors.push(`"${safeName}" is not a supported image. Please upload JPG, JPEG, PNG, or WEBP.`);
      continue;
    }
    if (file.size <= 0) {
      errors.push(`"${safeName}" appears to be empty and was skipped.`);
      continue;
    }
    if (file.size > maxBytes) {
      errors.push(`"${safeName}" exceeds the 8 MB size limit (${formatImageSize(file.size)}).`);
      continue;
    }
    if (accepted.length >= remainingSlots) {
      truncatedCount += 1;
      continue;
    }
    accepted.push(file);
  }

  if (truncatedCount > 0) {
    errors.push(
      remainingSlots === 0
        ? `Maximum of ${maxImages} images reached. Remove an image before adding more.`
        : `Only ${maxImages} images are allowed at once. ${truncatedCount} extra ${
            truncatedCount === 1 ? 'image was' : 'images were'
          } skipped.`
    );
  }

  return { accepted, errors, truncatedCount };
}

export function summarizeImageResults(results: readonly ImageAnalysisResult[]): MultiImageSummary {
  const bins: Record<WasteCategory, number> = {
    wet: 0,
    dry: 0,
    sanitary: 0,
    special: 0,
  };

  let analyzed = 0;
  let classified = 0;
  let unidentified = 0;
  let needsInput = 0;
  let errors = 0;

  for (const r of results) {
    if (r.status === 'idle' || r.status === 'queued' || r.status === 'analyzing') {
      continue;
    }
    analyzed += 1;
    if (r.status === 'classified' && r.bin) {
      classified += 1;
      bins[r.bin] += 1;
    } else if (r.status === 'question' || r.status === 'choose') {
      needsInput += 1;
    } else if (r.status === 'unidentified') {
      unidentified += 1;
    } else if (r.status === 'error') {
      errors += 1;
    }
  }

  return {
    total: results.length,
    analyzed,
    classified,
    unidentified,
    needsInput,
    errors,
    bins,
  };
}

/**
 * Resizes large camera photos client-side before sending to /api/photo.
 * Drawing to a fresh canvas also strips EXIF metadata (such as GPS coordinates).
 */
export async function preparePhotoForUpload(photo: File): Promise<File> {
  if (typeof document === 'undefined' || typeof createImageBitmap !== 'function') {
    return photo;
  }
  try {
    const bitmap = await createImageBitmap(photo);
    try {
      const maxDim = Math.max(bitmap.width, bitmap.height);
      const scale = maxDim > IMAGE_RESIZE_MAX_PX ? IMAGE_RESIZE_MAX_PX / maxDim : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return photo;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.85)
      );
      if (!blob) return photo;
      const baseName = photo.name.replace(/\.[^.]+$/, '') || 'photo';
      return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
    } finally {
      bitmap.close();
    }
  } catch {
    return photo;
  }
}
