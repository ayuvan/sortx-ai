import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  CURSOR_LERP_FACTOR,
  HOLD_DURATION_MS,
  HOLD_SEGMENT_COUNT,
  HOLD_START_DELAY_MS,
  INTERACTIVE_TARGET_SELECTOR,
  computeHoldProgress,
  isEditableTag,
  lerpAxis,
  pickDoubleClickPopLabel,
  shouldCancelHoldOnDrag,
} from '../utils/pixelCursorMath';

const SEGMENT_INDICES = Array.from({ length: HOLD_SEGMENT_COUNT }, (_, i) => i);

export function PixelCursor() {
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const fxLayerRef = useRef<HTMLDivElement | null>(null);
  const holdSegRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const cursorEl = cursorRef.current;
    const fxLayer = fxLayerRef.current;
    if (!cursorEl || !fxLayer) return;

    const finePointerMedia = window.matchMedia('(pointer: fine)');
    const reducedMotionMedia = window.matchMedia('(prefers-reduced-motion: reduce)');

    let isFinePointer = finePointerMedia.matches;
    let prefersReducedMotion = reducedMotionMedia.matches;

    const syncDocumentClass = () => {
      document.documentElement.classList.toggle('pixel-cursor-active', isFinePointer);
      if (!isFinePointer) {
        cursorEl.classList.remove('visible', 'state-hover', 'state-click', 'state-hold', 'state-dbl');
      }
    };
    syncDocumentClass();

    const state = {
      mouseX: window.innerWidth / 2,
      mouseY: window.innerHeight / 2,
      curX: window.innerWidth / 2,
      curY: window.innerHeight / 2,
      hasMoved: false,
      isHovering: false,
      isPressed: false,
      isHolding: false,
      holdStartTime: 0,
      holdCompleted: false,
      pressStartX: 0,
      pressStartY: 0,
    };

    let holdDelayTimer: number | null = null;
    let dblTimer: number | null = null;
    let rafId = 0;
    const activeFxTimers = new Set<number>();

    const updateCursorClasses = () => {
      cursorEl.classList.toggle('state-hover', state.isHovering && !state.isHolding);
      cursorEl.classList.toggle('state-click', state.isPressed && !state.isHolding);
      cursorEl.classList.toggle('state-hold', state.isHolding);
    };

    const clearHoldDelayTimer = () => {
      if (holdDelayTimer !== null) {
        window.clearTimeout(holdDelayTimer);
        holdDelayTimer = null;
      }
    };

    const resetHoldVisuals = () => {
      clearHoldDelayTimer();
      state.isHolding = false;
      state.holdCompleted = false;
      holdSegRefs.current.forEach((seg) => {
        seg?.classList.remove('filled', 'complete');
      });
      updateCursorClasses();
    };

    const scheduleFxRemoval = (el: HTMLElement, delayMs: number) => {
      const id = window.setTimeout(() => {
        activeFxTimers.delete(id);
        el.remove();
      }, delayMs);
      activeFxTimers.add(id);
    };

    const spawnPixelFlash = (x: number, y: number) => {
      if (!isFinePointer || prefersReducedMotion) return;
      const el = document.createElement('div');
      el.className = 'fx-pixel-flash';
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      fxLayer.appendChild(el);
      scheduleFxRemoval(el, 300);
    };

    const spawnPixelPop = (x: number, y: number, text: string) => {
      if (!isFinePointer || prefersReducedMotion) return;
      const el = document.createElement('div');
      el.className = 'fx-pixel-pop';
      el.textContent = text;
      el.style.left = `${x}px`;
      el.style.top = `${y - 16}px`;
      fxLayer.appendChild(el);
      scheduleFxRemoval(el, 700);
    };

    const matchesInteractive = (node: EventTarget | null): boolean => {
      return node instanceof Element && Boolean(node.closest(INTERACTIVE_TARGET_SELECTOR));
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isFinePointer || e.pointerType === 'touch') return;

      state.mouseX = e.clientX;
      state.mouseY = e.clientY;

      if (!state.hasMoved) {
        state.hasMoved = true;
        state.curX = e.clientX;
        state.curY = e.clientY;
        cursorEl.style.transform = `translate3d(${state.curX}px, ${state.curY}px, 0)`;
      }

      cursorEl.classList.add('visible');

      // Keep hover state synchronized even if a previously hovered button unmounted on click
      const overInteractive = matchesInteractive(e.target);
      if (overInteractive !== state.isHovering) {
        state.isHovering = overInteractive;
        updateCursorClasses();
      }

      // Cancel click-and-hold charge if the user is dragging (e.g., orbiting 3D canvas or selecting text)
      if (
        (state.isPressed || state.isHolding) &&
        !state.holdCompleted &&
        shouldCancelHoldOnDrag(state.pressStartX, state.pressStartY, e.clientX, e.clientY)
      ) {
        if (state.isHolding) {
          resetHoldVisuals();
        } else {
          clearHoldDelayTimer();
        }
      }
    };

    const onMouseLeave = () => {
      cursorEl.classList.remove('visible');
      state.isHovering = false;
      state.isPressed = false;
      resetHoldVisuals();
    };

    const onWindowBlur = () => {
      cursorEl.classList.remove('visible');
      state.isHovering = false;
      state.isPressed = false;
      resetHoldVisuals();
    };

    const onPointerOver = (e: PointerEvent) => {
      if (!isFinePointer || e.pointerType === 'touch') return;
      if (matchesInteractive(e.target)) {
        state.isHovering = true;
        updateCursorClasses();
      }
    };

    const onPointerOut = (e: PointerEvent) => {
      if (!isFinePointer || e.pointerType === 'touch') return;
      if (matchesInteractive(e.target) && !matchesInteractive(e.relatedTarget)) {
        state.isHovering = false;
        updateCursorClasses();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!isFinePointer || e.pointerType === 'touch' || e.button !== 0) return;

      state.mouseX = e.clientX;
      state.mouseY = e.clientY;
      state.pressStartX = e.clientX;
      state.pressStartY = e.clientY;

      if (!state.hasMoved) {
        state.hasMoved = true;
        state.curX = e.clientX;
        state.curY = e.clientY;
      }

      cursorEl.classList.add('visible');
      state.isPressed = true;
      updateCursorClasses();
      spawnPixelFlash(e.clientX, e.clientY);

      const targetEl = e.target instanceof HTMLElement ? e.target : null;
      const insideEditable = isEditableTag(targetEl?.tagName, Boolean(targetEl?.isContentEditable));

      clearHoldDelayTimer();
      if (!insideEditable) {
        holdDelayTimer = window.setTimeout(() => {
          holdDelayTimer = null;
          if (!state.isPressed) return;
          state.isHolding = true;
          state.holdCompleted = false;
          state.holdStartTime = performance.now();
          updateCursorClasses();
        }, HOLD_START_DELAY_MS);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      state.isPressed = false;
      clearHoldDelayTimer();
      if (state.isHolding) {
        resetHoldVisuals();
      } else {
        updateCursorClasses();
      }
    };

    const onDoubleClick = (e: MouseEvent) => {
      if (!isFinePointer) return;
      const targetEl = e.target instanceof HTMLElement ? e.target : null;
      if (isEditableTag(targetEl?.tagName, Boolean(targetEl?.isContentEditable))) return;

      cursorEl.classList.add('state-dbl');
      if (dblTimer !== null) window.clearTimeout(dblTimer);
      dblTimer = window.setTimeout(() => {
        dblTimer = null;
        cursorEl.classList.remove('state-dbl');
      }, 220);

      spawnPixelPop(e.clientX, e.clientY, pickDoubleClickPopLabel(Math.random()));
    };

    const onFinePointerChange = (e: MediaQueryListEvent) => {
      isFinePointer = e.matches;
      syncDocumentClass();
    };

    const onReducedMotionChange = (e: MediaQueryListEvent) => {
      prefersReducedMotion = e.matches;
    };

    const tick = (now: number) => {
      if (isFinePointer && state.hasMoved) {
        const factor = prefersReducedMotion ? 1.0 : CURSOR_LERP_FACTOR;
        state.curX = lerpAxis(state.curX, state.mouseX, factor);
        state.curY = lerpAxis(state.curY, state.mouseY, factor);
        cursorEl.style.transform = `translate3d(${state.curX}px, ${state.curY}px, 0)`;
      }

      if (state.isHolding && !state.holdCompleted) {
        const elapsed = now - state.holdStartTime;
        const { filledCount, isComplete } = computeHoldProgress(
          elapsed,
          HOLD_DURATION_MS,
          HOLD_SEGMENT_COUNT
        );

        holdSegRefs.current.forEach((seg, idx) => {
          seg?.classList.toggle('filled', idx < filledCount);
        });

        if (isComplete) {
          state.holdCompleted = true;
          holdSegRefs.current.forEach((seg) => seg?.classList.add('complete'));
          spawnPixelPop(state.mouseX, state.mouseY, 'CHARGED!');
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('pointerover', onPointerOver);
    document.addEventListener('pointerout', onPointerOut);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('dblclick', onDoubleClick);
    finePointerMedia.addEventListener('change', onFinePointerChange);
    reducedMotionMedia.addEventListener('change', onReducedMotionChange);

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      clearHoldDelayTimer();
      if (dblTimer !== null) window.clearTimeout(dblTimer);
      activeFxTimers.forEach((id) => window.clearTimeout(id));
      activeFxTimers.clear();
      fxLayer.replaceChildren();

      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onMouseLeave);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('pointerover', onPointerOver);
      document.removeEventListener('pointerout', onPointerOut);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('dblclick', onDoubleClick);
      finePointerMedia.removeEventListener('change', onFinePointerChange);
      reducedMotionMedia.removeEventListener('change', onReducedMotionChange);
      document.documentElement.classList.remove('pixel-cursor-active');
    };
  }, []);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <>
      <div id="fx-layer" ref={fxLayerRef} aria-hidden="true" />
      <div id="custom-cursor" ref={cursorRef} className="mode-pixel" aria-hidden="true">
        <div className="pixel-visual">
          <div className="pixel-crosshair">
            <div className="pixel-bar-h" />
            <div className="pixel-bar-v" />
            <div className="pixel-center" />
          </div>
          <div className="pixel-brackets">
            <div className="pixel-corner pc-tl" />
            <div className="pixel-corner pc-tr" />
            <div className="pixel-corner pc-bl" />
            <div className="pixel-corner pc-br" />
          </div>
          <div className="pixel-hold-bar" id="pixel-hold-bar">
            {SEGMENT_INDICES.map((idx) => (
              <div
                key={idx}
                className="pixel-hold-seg"
                ref={(el) => {
                  holdSegRefs.current[idx] = el;
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </>,
    document.body
  );
}
