import { useEffect, useRef, useState } from 'react';
import { HomePage } from './components/HomePage';
import { AiSortingLab } from './components/AiSortingLab';
import { NotFoundPage } from './components/NotFoundPage';
import { PixelCursor } from './components/PixelCursor';
import { resolveSiteView, type SiteView } from './utils/appRoutes';

function getInitialView(): SiteView {
  if (typeof window === 'undefined') return 'home';
  return resolveSiteView(window.location.hash, window.location.search, window.location.pathname);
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
    const syncViewFromLocation = () => {
      const next = resolveSiteView(
        window.location.hash,
        window.location.search,
        window.location.pathname,
        viewRef.current
      );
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
    window.addEventListener('hashchange', syncViewFromLocation);
    window.addEventListener('popstate', syncViewFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncViewFromLocation);
      window.removeEventListener('popstate', syncViewFromLocation);
    };
  }, []);

  const navigateTo = (next: Exclude<SiteView, 'not-found'>) => {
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
    if (window.location.pathname !== '/' && window.location.pathname !== '/index.html') {
      window.history.replaceState(null, '', '/');
    }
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
      ) : view === 'not-found' ? (
        <NotFoundPage
          onGoHome={() => navigateTo('home')}
          onOpenAiLab={() => navigateTo('ai-lab')}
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
