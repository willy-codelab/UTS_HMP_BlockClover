import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { CATALOG_CACHE } from '../services/catalog-cache.token';

export const offlineCatalogGuard: CanActivateFn = async () => {
  if (navigator.onLine) {
    return true;
  }

  const cache = inject(CATALOG_CACHE, { optional: true });
  const fallback = inject(Router).createUrlTree(['/offline']);

  try {
    const snapshot = await cache?.read();
    return snapshot ? true : fallback;
  } catch {
    return fallback;
  }
};
