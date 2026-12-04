import { InjectionToken } from '@angular/core';
import { CatalogCache } from '../models/api.model';

export const CATALOG_CACHE = new InjectionToken<CatalogCache>('Catalog cache');
