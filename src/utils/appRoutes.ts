export type SiteView = 'home' | 'ai-lab' | 'not-found';

const HOME_ANCHORS = new Set([
  '#top',
  '#education',
  '#outcomes',
  '#ai-tech',
  '#preparation',
]);

const AI_LAB_ANCHORS = new Set([
  '#stage-top',
  '#sortx-workspace',
  '#input-hub',
  '#catalog',
  '#waste-catalog-list',
  '#impact',
]);

function normalizePathname(pathname: string): string {
  const trimmed = pathname.trim();
  if (!trimmed || trimmed === '/' || trimmed === '/index.html') return '/';
  return trimmed.endsWith('/') && trimmed.length > 1 ? trimmed.slice(0, -1) : trimmed;
}

/**
 * Resolves the active application view from pathname, hash, and query string.
 * Valid Home and Try SortX AI routes/anchors always resolve cleanly; any
 * unknown route path (e.g. `#/missing`, `#/404`, or `/nope`) resolves to `'not-found'`.
 */
export function resolveSiteView(
  hash: string,
  search = '',
  pathname = '/',
  currentView?: SiteView
): SiteView {
  const normalizedHash = hash.trim().toLowerCase();
  const normalizedPath = normalizePathname(pathname);
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);

  // Explicit 404 or unknown hash-router path (`#/anything`)
  if (normalizedHash.startsWith('#/')) {
    const hashPath = normalizedHash.split('?')[0];
    if (hashPath === '#/' || hashPath === '#/home') {
      return 'home';
    }
    if (hashPath === '#/ai-sorter') {
      return 'ai-lab';
    }
    return 'not-found';
  }

  // Known non-root pathname without an explicit valid hash route -> 404
  if (normalizedPath !== '/') {
    if (normalizedPath === '/ai-sorter') return 'ai-lab';
    return 'not-found';
  }

  // Empty or bare hash
  if (normalizedHash === '' || normalizedHash === '#') {
    if (params.get('autostart') === '1') return 'ai-lab';
    return 'home';
  }

  // In-page section anchors
  if (HOME_ANCHORS.has(normalizedHash)) return 'home';
  if (AI_LAB_ANCHORS.has(normalizedHash)) {
    return currentView === 'home' && HOME_ANCHORS.has(normalizedHash) ? 'home' : 'ai-lab';
  }

  return 'not-found';
}

export function formatInvalidRouteLabel(pathname: string, hash: string): string {
  const cleanHash = hash.trim();
  const cleanPath = normalizePathname(pathname);
  if (cleanHash.startsWith('#/')) {
    return cleanHash;
  }
  if (cleanHash.length > 1) {
    return cleanHash;
  }
  return cleanPath === '/' ? '/unknown' : cleanPath;
}
