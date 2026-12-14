import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { ApiService } from '../app/services/api.service';
import { ProductService } from '../app/services/product.service';
import { createCatalogFixture } from './catalog.fixture';

export async function initializeCatalog(): Promise<ProductService> {
  vi.spyOn(TestBed.inject(ApiService), 'get').mockImplementation(endpoint =>
    of(endpoint === 'products.php' ? createCatalogFixture() : []),
  );
  const service = TestBed.inject(ProductService);
  await service.initialize();
  return service;
}
