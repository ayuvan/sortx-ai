import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_IMAGE_BYTES,
  MAX_MULTI_IMAGES,
  formatImageSize,
  isAllowedImageFile,
  summarizeImageResults,
  validateIncomingImages,
  type ImageAnalysisResult,
} from './multiImageUpload';

test('isAllowedImageFile accepts JPG, JPEG, PNG, and WEBP and rejects unsupported formats', () => {
  assert.equal(isAllowedImageFile({ name: 'bottle.jpg', size: 1200, type: 'image/jpeg' }), true);
  assert.equal(isAllowedImageFile({ name: 'peel.JPEG', size: 1200, type: 'image/jpeg' }), true);
  assert.equal(isAllowedImageFile({ name: 'can.png', size: 1200, type: 'image/png' }), true);
  assert.equal(isAllowedImageFile({ name: 'pad.webp', size: 1200, type: 'image/webp' }), true);
  assert.equal(isAllowedImageFile({ name: 'photo.webp', size: 1200, type: '' }), true);

  assert.equal(isAllowedImageFile({ name: 'anim.gif', size: 1200, type: 'image/gif' }), false);
  assert.equal(isAllowedImageFile({ name: 'doc.pdf', size: 1200, type: 'application/pdf' }), false);
  assert.equal(isAllowedImageFile({ name: 'icon.svg', size: 1200, type: 'image/svg+xml' }), false);
  assert.equal(isAllowedImageFile({ name: 'notes.txt', size: 1200, type: 'text/plain' }), false);
});

test('validateIncomingImages enforces file format, 8 MB size limit, and max count across incremental additions', () => {
  const files = [
    { name: 'ok1.jpg', size: 500_000, type: 'image/jpeg' },
    { name: 'bad.gif', size: 50_000, type: 'image/gif' },
    { name: 'huge.png', size: MAX_IMAGE_BYTES + 1, type: 'image/png' },
    { name: 'empty.webp', size: 0, type: 'image/webp' },
    { name: 'ok2.webp', size: 250_000, type: 'image/webp' },
    { name: 'ok3.png', size: 250_000, type: 'image/png' },
  ];

  // Already 6 images selected out of 8 -> only 2 more can fit
  const result = validateIncomingImages(files, MAX_MULTI_IMAGES - 2);
  assert.deepEqual(
    result.accepted.map((f) => f.name),
    ['ok1.jpg', 'ok2.webp']
  );
  assert.equal(result.truncatedCount, 1);
  assert.equal(result.errors.length, 4);
  assert.match(result.errors[0], /not a supported image/i);
  assert.match(result.errors[1], /exceeds the 8 MB/i);
  assert.match(result.errors[2], /empty/i);
  assert.match(result.errors[3], /Only 8 images are allowed/i);
});

test('validateIncomingImages reports full capacity when existingCount already equals max', () => {
  const result = validateIncomingImages(
    [{ name: 'extra.png', size: 40_000, type: 'image/png' }],
    MAX_MULTI_IMAGES
  );
  assert.equal(result.accepted.length, 0);
  assert.equal(result.truncatedCount, 1);
  assert.match(result.errors[0], /Maximum of 8 images reached/i);
});

test('summarizeImageResults tallies all 4 bins plus unidentified, needsInput, and errors accurately', () => {
  const base: ImageAnalysisResult = {
    status: 'classified',
    detectedName: 'Item',
    bin: 'dry',
    disposalInstructions: 'Keep dry',
    reason: 'Recyclable',
    warning: null,
    verified: true,
    isAiEstimate: false,
    sourceName: null,
    sourceUrl: null,
    message: null,
  };

  const summary = summarizeImageResults([
    { ...base, bin: 'wet', detectedName: 'Banana peel' },
    { ...base, bin: 'wet', detectedName: 'Coffee grounds' },
    { ...base, bin: 'dry', detectedName: 'PET bottle' },
    { ...base, bin: 'sanitary', detectedName: 'Used sanitary pad' },
    { ...base, bin: 'special', detectedName: 'Used battery' },
    { ...base, status: 'unidentified', bin: null, detectedName: null, message: 'Unclear photo' },
    { ...base, status: 'question', bin: null, detectedName: 'Pizza box' },
    { ...base, status: 'error', bin: null, detectedName: null, message: 'Network error' },
    { ...base, status: 'analyzing', bin: null, detectedName: null },
  ]);

  assert.equal(summary.total, 9);
  assert.equal(summary.analyzed, 8);
  assert.equal(summary.classified, 5);
  assert.equal(summary.unidentified, 1);
  assert.equal(summary.needsInput, 1);
  assert.equal(summary.errors, 1);
  assert.deepEqual(summary.bins, {
    wet: 2,
    dry: 1,
    sanitary: 1,
    special: 1,
  });
});

test('formatImageSize formats KB and MB cleanly', () => {
  assert.equal(formatImageSize(0), '0 KB');
  assert.equal(formatImageSize(512), '1 KB');
  assert.equal(formatImageSize(204_800), '200 KB');
  assert.equal(formatImageSize(2.5 * 1024 * 1024), '2.5 MB');
});
