import { describe, expect, it } from 'vitest';
import { APP_ROUTES, MOBILE_BOTTOM_NAV_PATHS, findRouteByPath, normalizePath } from './navigation';

describe('navigation configuration', () => {
  it('defines all 13 primary routes including Cambridge Repository', () => {
    expect(APP_ROUTES).toHaveLength(13);
    const uniquePaths = new Set(APP_ROUTES.map((r) => r.path));
    expect(uniquePaths.size).toBe(13);
    expect(findRouteByPath('/repository')?.label).toBe('Cambridge Repository');
  });

  it('normalizes trailing slashes and resolves routes cleanly', () => {
    expect(normalizePath('/')).toBe('/');
    expect(normalizePath('/papers/')).toBe('/papers');
    expect(findRouteByPath('/mistakes/')?.label).toBe('Mistake Intelligence');
    expect(findRouteByPath('/does-not-exist')).toBeUndefined();
  });

  it('maps all 5 mobile bottom nav paths to valid routes', () => {
    expect(MOBILE_BOTTOM_NAV_PATHS).toHaveLength(5);
    for (const path of MOBILE_BOTTOM_NAV_PATHS) {
      expect(findRouteByPath(path)).toBeDefined();
    }
  });
});
