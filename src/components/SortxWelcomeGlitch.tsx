import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  CURSOR_BLINK_AFTER_TYPE_MS,
  SORTX_INTRO_CAPTION,
  TYPEWRITER_CHAR_MS,
} from '../utils/sortxIntroSequence';

interface GlitchSortxTitleProps {
  active?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * Emerald Matrix chromatic slice glitch title ("SORTX").
 * Implemented with CSS pseudo-element clip-path layers so it adds zero extra WebGL
 * contexts alongside DotField and SortingStage, and smoothly shrinks/translates
 * into the upper-left header slot on scroll.
 */
export function GlitchSortxTitle({
  active = true,
  className = '',
  style,
}: GlitchSortxTitleProps) {
  return (
    <span
      data-text="SORTX"
      data-testid="welcome-glitch-title"
      className={`font-display font-bold sortx-glitch-title ${
        active ? 'sortx-glitch-title--active' : ''
      } ${className}`}
      style={style}
    >
      SORTX
    </span>
  );
}

interface SortxWelcomeCaptionProps {
  text?: string;
  onTypingAndCursorDone?: () => void;
  className?: string;
}

/**
 * Typewriter caption that types out character-by-character, keeps the cursor
 * blinking for ~2.2 seconds after finishing, then hides the cursor cleanly.
 */
export function SortxWelcomeCaption({
  text = SORTX_INTRO_CAPTION,
  onTypingAndCursorDone,
  className = '',
}: SortxWelcomeCaptionProps) {
  const [charCount, setCharCount] = useState(0);
  const [cursorVisible, setCursorVisible] = useState(true);
  const [typingDone, setTypingDone] = useState(false);
  const doneCallbackRef = useRef(onTypingAndCursorDone);
  doneCallbackRef.current = onTypingAndCursorDone;

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setCharCount(text.length);
      setTypingDone(true);
      const hideTimer = window.setTimeout(() => {
        setCursorVisible(false);
        doneCallbackRef.current?.();
      }, 600);
      return () => window.clearTimeout(hideTimer);
    }

    let index = 0;
    let blinkTimer: number | undefined;
    const intervalId = window.setInterval(() => {
      index += 1;
      setCharCount(index);
      if (index >= text.length) {
        window.clearInterval(intervalId);
        setTypingDone(true);
        blinkTimer = window.setTimeout(() => {
          setCursorVisible(false);
          doneCallbackRef.current?.();
        }, CURSOR_BLINK_AFTER_TYPE_MS);
      }
    }, TYPEWRITER_CHAR_MS);

    return () => {
      window.clearInterval(intervalId);
      if (blinkTimer !== undefined) {
        window.clearTimeout(blinkTimer);
      }
    };
  }, [text]);

  const displayed = text.slice(0, charCount);
  const isActivelyTyping = !typingDone;

  return (
    <p
      data-testid="welcome-caption"
      data-typing-done={typingDone ? 'true' : 'false'}
      data-cursor-visible={cursorVisible ? 'true' : 'false'}
      aria-label={text}
      className={`text-sm sm:text-base md:text-[1.05rem] text-[#c7e6d8]/92 font-medium tracking-[0.01em] leading-relaxed min-h-[3.1rem] sm:min-h-[1.8rem] max-w-xl text-center ${className}`}
    >
      <span aria-hidden="true">{displayed}</span>
      {cursorVisible && (
        <span
          aria-hidden="true"
          data-testid="welcome-type-cursor"
          className={`sortx-type-cursor ${
            isActivelyTyping ? 'sortx-type-cursor--solid' : ''
          }`}
        />
      )}
    </p>
  );
}
