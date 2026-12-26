import { useEffect, useRef, useState } from 'react';
import { HomePage } from './components/HomePage';
import { AiSortingLab } from './components/AiSortingLab';

type SiteView = 'home' | 'ai-lab';

function getInitialView(): SiteView {
  if (typeof window === 'undefined') return 'home';
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1' || window.location.hash === '#/ai-sorter') {
    return 'ai-lab';
  }
  return 'home';
}

export default function App() {
  const [view, setView] = useState<SiteView>(getInitialView);
  const [skipWelcome, setSkipWelcome] = useState(false);
  const viewRef = useRef<SiteView>(view);
  viewRef.current = view;

  useEffect(() => {
    const onHashChange = () => {
      const next: SiteView = window.location.hash === '#/ai-sorter' ? 'ai-lab' : 'home';
      if (next !== viewRef.current) {
        if (viewRef.current === 'ai-lab' && next === 'home') {
          setSkipWelcome(true);
        }
        setView(next);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateTo = (next: SiteView) => {
    if (viewRef.current === 'ai-lab' && next === 'home') {
      setSkipWelcome(true);
    }
    setView(next);
    window.location.hash = next === 'ai-lab' ? '#/ai-sorter' : '#/';
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  if (view === 'ai-lab') {
    return <AiSortingLab onBackHome={() => navigateTo('home')} />;
  }

  return <HomePage onLaunchAiLab={() => navigateTo('ai-lab')} skipWelcome={skipWelcome} />;
}
