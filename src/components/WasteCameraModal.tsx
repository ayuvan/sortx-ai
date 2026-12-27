import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Check, Loader2, RefreshCw, Upload, X } from 'lucide-react';
import { MAX_MULTI_IMAGES } from '../utils/multiImageUpload';

interface WasteCameraModalProps {
  open: boolean;
  currentCount: number;
  maxImages?: number;
  onCapture: (file: File) => void;
  onClose: () => void;
}

type FacingMode = 'environment' | 'user';

function describeCameraError(err: unknown): string {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = String((err as { name: unknown }).name);
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return 'Camera access was blocked. Allow camera permission in your browser settings, or use the device camera button below.';
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return 'No camera was found on this device. You can still select or take a photo using the button below.';
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return 'Your camera is currently in use by another app. Close the other app and try again.';
    }
  }
  return 'Could not open the live camera preview. You can still capture or choose a photo below.';
}

export function WasteCameraModal({
  open,
  currentCount,
  maxImages = MAX_MULTI_IMAGES,
  onCapture,
  onClose,
}: WasteCameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const shotCounterRef = useRef(1);

  const [facingMode, setFacingMode] = useState<FacingMode>('environment');
  const [starting, setStarting] = useState(false);
  const [streamReady, setStreamReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [flashActive, setFlashActive] = useState(false);
  const [sessionCaptures, setSessionCaptures] = useState(0);

  const remainingSlots = Math.max(0, maxImages - currentCount);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStreamReady(false);
  }, []);

  const startCamera = useCallback(
    async (mode: FacingMode, isCancelled: () => boolean) => {
      stopStream();
      setCameraError(null);
      setStarting(true);

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setStarting(false);
        setCameraError(
          'Live camera preview is not supported in this browser. Use the device camera option below.'
        );
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: mode },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch {
          // Fallback to any available video device if facingMode constraints fail on desktop
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        if (isCancelled()) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setStreamReady(true);
      } catch (err) {
        if (!isCancelled()) {
          setCameraError(describeCameraError(err));
        }
      } finally {
        if (!isCancelled()) {
          setStarting(false);
        }
      }
    },
    [stopStream]
  );

  useEffect(() => {
    if (!open) {
      stopStream();
      setSessionCaptures(0);
      setCameraError(null);
      return;
    }

    let cancelled = false;
    void startCamera(facingMode, () => cancelled);

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open, facingMode, startCamera, stopStream]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleSnapPhoto = async () => {
    const video = videoRef.current;
    if (!video || !streamReady || capturing || remainingSlots <= 0) return;

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    setCapturing(true);
    setFlashActive(true);
    window.setTimeout(() => setFlashActive(false), 180);

    try {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, width, height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.9)
      );
      if (!blob) return;

      const shotNum = shotCounterRef.current;
      shotCounterRef.current += 1;
      const file = new File([blob], `camera-waste-${shotNum}.jpg`, {
        type: 'image/jpeg',
        lastModified: Date.now(),
      });

      onCapture(file);
      setSessionCaptures((n) => n + 1);

      if (remainingSlots <= 1) {
        onClose();
      }
    } finally {
      setCapturing(false);
    }
  };

  const handleNativeCameraFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    onCapture(file);
    setSessionCaptures((n) => n + 1);
    if (remainingSlots <= 1) {
      onClose();
    }
  };

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="waste-camera-modal-title"
        data-testid="waste-camera-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[calc(100vh-2rem)] supports-[height:100dvh]:max-h-[calc(100dvh-2rem)] flex flex-col rounded-2xl border border-[#2d4a3d] bg-[#0e1a15]/96 backdrop-blur-xl shadow-[0_24px_64px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.1)] overflow-hidden text-white"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div>
            <h3
              id="waste-camera-modal-title"
              className="font-display text-base sm:text-lg font-bold text-white leading-tight"
            >
              Camera Capture
            </h3>
            <p className="text-xs text-[#9cb4a8] mt-0.5 tabular-nums">
              {currentCount} / {maxImages} images selected · Snap one or multiple waste items
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close camera"
            data-testid="waste-camera-close-btn"
            className="p-2 rounded-lg text-[#b3c8bd] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Viewfinder Area */}
        <div className="relative aspect-[4/3] min-h-0 flex-1 bg-[#070e0b] overflow-hidden flex items-center justify-center">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            data-testid="waste-camera-video"
            className={`w-full h-full object-cover ${streamReady ? 'opacity-100' : 'opacity-0'}`}
          />

          {/* Subtle shutter flash */}
          {flashActive && (
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-white/75 pointer-events-none transition-opacity duration-150"
            />
          )}

          {/* Viewfinder framing corners when stream is active */}
          {streamReady && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-5">
              <span className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-[#6de0aa]/80 rounded-tl-sm" />
              <span className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-[#6de0aa]/80 rounded-tr-sm" />
              <span className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-[#6de0aa]/80 rounded-bl-sm" />
              <span className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-[#6de0aa]/80 rounded-br-sm" />
            </div>
          )}

          {/* Loading state */}
          {starting && !cameraError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 text-xs text-[#bdd3c7]">
              <Loader2 className="w-6 h-6 text-[#5cd69d] animate-spin" />
              <span>Opening camera…</span>
            </div>
          )}

          {/* Error / Fallback state */}
          {cameraError && (
            <div
              role="alert"
              data-testid="waste-camera-error"
              className="absolute inset-0 p-6 flex flex-col items-center justify-center text-center max-w-sm mx-auto"
            >
              <div className="w-11 h-11 rounded-xl bg-[#271b16] border border-[#6e4532] flex items-center justify-center text-[#f6be78] mb-3">
                <Camera className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-white">Camera unavailable</p>
              <p className="text-xs text-[#c5d6cd] mt-1.5 leading-relaxed">{cameraError}</p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void startCamera(facingMode, () => false)}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#3a5c4e] text-[#d5e6dd] hover:text-white hover:border-[#5cd69d] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Try Again</span>
                </button>
                <button
                  type="button"
                  onClick={() => nativeCameraInputRef.current?.click()}
                  data-testid="waste-camera-fallback-btn"
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#3ba976] text-[#09140f] hover:bg-[#4ec48d] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Use Device Camera</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Hidden native camera capture input fallback (mobile / restricted browser) */}
        <input
          ref={nativeCameraInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          onChange={handleNativeCameraFile}
          aria-label="Capture waste photo with device camera"
          className="hidden"
        />

        {/* Footer Controls */}
        <div className="px-5 py-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 bg-[#0b1511]/90">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!streamReady || starting}
              onClick={() =>
                setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
              }
              data-testid="waste-camera-switch-btn"
              className="px-3 py-2 text-xs font-medium rounded-lg border border-[var(--color-lab-border)] text-[#c9dcd2] hover:text-white hover:border-[#4b7563] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Flip Camera</span>
            </button>

            {sessionCaptures > 0 && (
              <span
                data-testid="waste-camera-captured-count"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#7de0b1] tabular-nums"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {sessionCaptures} captured
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[var(--color-lab-border)] text-[#c9dcd2] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              {sessionCaptures > 0 ? 'Done' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={!streamReady || capturing || remainingSlots <= 0}
              onClick={() => void handleSnapPhoto()}
              data-testid="waste-camera-capture-btn"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3ba976] text-[#09140f] hover:bg-[#4ec48d] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{capturing ? 'Capturing…' : 'Take Photo'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
