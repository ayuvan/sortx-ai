import { useEffect, useRef, useState } from 'react';
import { HomePage } from './components/HomePage';
import { AiSortingLab } from './components/AiSortingLab';
import { PixelCursor } from './components/PixelCursor';

type SiteView = 'home' | 'ai-lab';

function getInitialView(): SiteView {
  if (typeof window === 'undefined') return 'home';
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1' || window.location.hash === '#/ai-sorter') {
    return 'ai-lab';
  }
  return 'home';
}

const SORTX_HISTORY_KEY = 'sortx_redirected_from_home';

function readSortxHistory(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SORTX_HISTORY_KEY) === '1';
  } catch {
    return false;
  }
}

function recordSortxHistory() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SORTX_HISTORY_KEY, '1');
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export default function App() {
  const [view, setView] = useState<SiteView>(getInitialView);
  const [skipWelcome, setSkipWelcome] = useState(false);
  const [hasVisitedSortx, setHasVisitedSortx] = useState<boolean>(readSortxHistory);
  const [enteredViaLanding, setEnteredViaLanding] = useState(false);
  const viewRef = useRef<SiteView>(view);
  viewRef.current = view;

  useEffect(() => {
    const onHashChange = () => {
      const next: SiteView = window.location.hash === '#/ai-sorter' ? 'ai-lab' : 'home';
      if (next !== viewRef.current) {
        if (viewRef.current === 'home' && next === 'ai-lab') {
          recordSortxHistory();
          setHasVisitedSortx(true);
          setEnteredViaLanding(true);
        }
        if (viewRef.current === 'ai-lab' && next === 'home') {
          setSkipWelcome(true);
          setEnteredViaLanding(false);
        }
        setView(next);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateTo = (next: SiteView) => {
    if (viewRef.current === 'home' && next === 'ai-lab') {
      recordSortxHistory();
      setHasVisitedSortx(true);
      setEnteredViaLanding(true);
    }
    if (viewRef.current === 'ai-lab' && next === 'home') {
      setSkipWelcome(true);
      setEnteredViaLanding(false);
    }
    setView(next);
    window.location.hash = next === 'ai-lab' ? '#/ai-sorter' : '#/';
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  return (
    <>
      <PixelCursor />
      {view === 'ai-lab' ? (
        <AiSortingLab
          onBackHome={() => navigateTo('home')}
          fromLanding={enteredViaLanding}
        />
      ) : (
        <HomePage
          onLaunchAiLab={() => navigateTo('ai-lab')}
          skipWelcome={skipWelcome}
          hasVisitedSortx={hasVisitedSortx}
        />
      )}
    </>
  );
}
