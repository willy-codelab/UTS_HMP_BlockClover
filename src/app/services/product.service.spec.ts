import { TestBed } from '@angular/core/testing';
import { ProductService } from './product.service';
import { ApiService } from './api.service';
import { CATALOG_CACHE } from './catalog-cache.token';
import { firstValueFrom, of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import { createCatalogFixture } from '../../testing/catalog.fixture';
import { Product } from '../models/product.model';

describe('ProductService', () => {
  let service: ProductService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ProductService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('never presents UTS local products or dummy data when the server is unavailable', async () => {
    localStorage.setItem('simobile.products.v1', JSON.stringify({ version: 1, products: createCatalogFixture() }));
    vi.spyOn(TestBed.inject(ApiService), 'get').mockReturnValue(throwError(() => new Error('Unavailable')));
    await service.initialize();
    expect(service.getAll()).toEqual([]);
    expect(localStorage.getItem('simobile.products.v1')).toContain('Beras');
  });

  it('keeps a cached empty catalog when the API fails and refreshes on reconnect', async () => {
    const products = createCatalogFixture();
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
    const products = createCatalogFixture();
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
    const products = createCatalogFixture();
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

  it('does not resurrect a deleted product when an older refresh finishes after deletion', async () => {
    const products = createCatalogFixture();
    const cache = { read: vi.fn().mockResolvedValue(undefined), replace: vi.fn().mockResolvedValue(undefined) };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: CATALOG_CACHE, useValue: cache }] });
    service = TestBed.inject(ProductService);
    const oldResponse = new Subject<Product[]>();
    const api = TestBed.inject(ApiService);
    vi.spyOn(api, 'get').mockReturnValueOnce(of(products)).mockReturnValueOnce(oldResponse)
      .mockReturnValue(throwError(() => new Error('Follow-up failed')));
    vi.spyOn(api, 'post').mockReturnValue(of({ id: 1 }));
    await service.initialize();
    const refresh = service.refresh();
    const deletion = service.deleteFromApi(1);
    await Promise.resolve();
    expect(service.getById(1)).toBeUndefined();
    oldResponse.next(products);
    oldResponse.complete();
    await Promise.all([refresh, deletion]);
    expect(service.getById(1)).toBeUndefined();
    expect(cache.replace).toHaveBeenLastCalledWith(expect.objectContaining({ products: products.filter(product => product.id !== 1) }));
  });

  it('fetches a typed detail by route ID and updates the catalog snapshot', async () => {
    const products = createCatalogFixture();
    const cache = { read: vi.fn().mockResolvedValue(undefined), replace: vi.fn().mockResolvedValue(undefined) };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: CATALOG_CACHE, useValue: cache }] });
    service = TestBed.inject(ProductService);
    const remote = { ...products[0], stock: 2, sellingPrice: 80000 };
    const get = vi.spyOn(TestBed.inject(ApiService), 'get').mockReturnValueOnce(of(products)).mockReturnValueOnce(of(remote));
    await service.initialize();
    expect(await firstValueFrom(service.getByIdFromServer(1))).toEqual(remote);
    expect(get).toHaveBeenLastCalledWith('product_detail.php', { id: 1 });
    expect(service.getById(1)?.stock).toBe(2);
    expect(cache.replace).toHaveBeenLastCalledWith(expect.objectContaining({ products: expect.arrayContaining([remote]) }));
  });

  it('does not cache a detail response for a different product ID', async () => {
    vi.spyOn(TestBed.inject(ApiService), 'get').mockReturnValue(of(createCatalogFixture()[1]));
    await expect(firstValueFrom(service.getByIdFromServer(1))).rejects.toThrow('tidak valid');
    expect(service.getAll()).toEqual([]);
  });

  it('does not restore a deleted product from an older detail request', async () => {
    const products = createCatalogFixture();
    const response = new Subject<Product>();
    const get = vi.spyOn(TestBed.inject(ApiService), 'get')
      .mockReturnValueOnce(of(products)).mockReturnValueOnce(response)
      .mockReturnValue(of(products.filter(product => product.id !== 1)));
    vi.spyOn(TestBed.inject(ApiService), 'post').mockReturnValue(of({ id: 1 }));
    await service.initialize();
    const detail = firstValueFrom(service.getByIdFromServer(1));
    const rejection = expect(detail).rejects.toMatchObject({ status: 404 });
    await service.deleteFromApi(1);
    response.next(products[0]);
    response.complete();
    await rejection;
    expect(service.getById(1)).toBeUndefined();
    expect(get).toHaveBeenCalledWith('product_detail.php', { id: 1 });
  });
});
