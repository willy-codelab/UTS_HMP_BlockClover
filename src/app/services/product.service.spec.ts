import { TestBed } from '@angular/core/testing';
import { ProductService } from './product.service';
import { ApiService } from './api.service';
import { CATALOG_CACHE } from './catalog-cache.token';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

describe('ProductService', () => {
  let service: ProductService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ProductService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('keeps a cached empty catalog when the API fails and refreshes on reconnect', async () => {
    const products = service.getAll();
    const cache = {
      read: vi.fn().mockResolvedValue({ version: 1, savedAt: '2026-12-01T00:00:00.000Z', products: [] }),
      replace: vi.fn().mockResolvedValue(undefined),
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: CATALOG_CACHE, useValue: cache }] });
    service = TestBed.inject(ProductService);
    const get = vi.spyOn(TestBed.inject(ApiService), 'get').mockReturnValue(throwError(() => new Error('API unavailable')));
    await service.initialize();
    expect(service.getAll()).toEqual([]);
    expect(service.savedAt()).toBe('2026-12-01T00:00:00.000Z');
    expect(cache.replace).not.toHaveBeenCalled();

    get.mockReturnValue(of(products));
    window.dispatchEvent(new Event('online'));
    await service.refresh();
    expect(service.getAll()).toEqual(products);
    expect(service.error()).toBe('');
    expect(cache.replace).toHaveBeenCalledWith(expect.objectContaining({ products }));
  });

  it('publishes server data even when saving its offline cache fails', async () => {
    const products = service.getAll();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{
      provide: CATALOG_CACHE,
      useValue: { read: async () => undefined, replace: async () => { throw new Error('Quota'); } },
    }] });
    service = TestBed.inject(ProductService);
    vi.spyOn(TestBed.inject(ApiService), 'get').mockReturnValue(of(products));
    await service.initialize();
    expect(service.getAll()).toEqual(products);
    expect(service.cacheError()).toContain('gagal disimpan');
    expect(service.loading()).toBe(false);
  });

  it('removes a deleted product from the offline snapshot even when its follow-up GET fails', async () => {
    const products = service.getAll();
    const cache = { read: vi.fn().mockResolvedValue(undefined), replace: vi.fn().mockResolvedValue(undefined) };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: CATALOG_CACHE, useValue: cache }] });
    service = TestBed.inject(ProductService);
    const api = TestBed.inject(ApiService);
    vi.spyOn(api, 'get').mockReturnValueOnce(of(products)).mockReturnValue(throwError(() => new Error('GET failed')));
    vi.spyOn(api, 'post').mockReturnValue(of({ id: 1 }));
    await service.initialize();
    await service.deleteFromApi(1);
    expect(service.getById(1)).toBeUndefined();
    expect(cache.replace).toHaveBeenLastCalledWith(expect.objectContaining({ products: products.filter(product => product.id !== 1) }));
    expect(service.error()).toContain('gagal dimuat');
  });
});
