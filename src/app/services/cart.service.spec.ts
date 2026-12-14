import { TestBed } from '@angular/core/testing';
import { CartService } from './cart.service';
import { ProductService } from './product.service';
import { ApiService } from './api.service';
import { Product } from '../models/product.model';
import { of, Subject } from 'rxjs';
import { vi } from 'vitest';
import { initializeCatalog } from '../../testing/initialize-catalog';
import { createCatalogFixture } from '../../testing/catalog.fixture';

describe('CartService', () => {
  let productService: ProductService;
  let service: CartService;

  async function createService(ready = true): Promise<CartService> {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    productService = TestBed.inject(ProductService);
    if (ready) await initializeCatalog();

    return TestBed.inject(CartService);
  }

  beforeEach(async () => {
    localStorage.clear();
    service = await createService();
    service.reconcileCatalog();
  });

  it('adds an item and calculates its total', () => {
    service.add(1);

    expect(service.getItems()).toEqual([
      {
        product: { ...productService.getById(1)! },
        quantity: 1,
        subtotal: 75000,
      },
    ]);
    expect(service.getTotal()).toBe(75000);
  });

  it('does not allow quantity above the latest product stock', () => {
    expect(() => service.setQuantity(1, 15)).toThrow();
  });

  it('rejects out-of-stock and missing products for new additions', () => {
    expect(() => service.add(6)).toThrow();
    expect(() => service.add(999)).toThrow();
  });

  it('removes an item when its quantity is set to zero', () => {
    service.add(1);

    service.setQuantity(1, 0);

    expect(service.getItems()).toEqual([]);
    expect(service.getTotal()).toBe(0);
  });

  it('returns copied cart data rather than mutable internal state', () => {
    service.add(1);
    const items = service.getItems();

    items[0].quantity = 99;
    items[0].product.name = 'Diubah dari luar';

    expect(service.getItems()[0].quantity).toBe(1);
    expect(service.getItems()[0].product.name).toBe('Beras Ramos 5 kg');
  });

  it('publishes the persisted item count while catalog is unavailable', () => {
    service.markCatalogUnavailable();
    const counts: number[] = [];
    const subscription = service.itemCount$.subscribe((count) => counts.push(count));

    service.add(1);
    service.add(1);
    service.clear();

    expect(counts).toEqual([0, 1, 2, 0]);
    subscription.unsubscribe();
  });

  it('migrates a version 1 draft and waits for catalog reconciliation', async () => {
    localStorage.setItem(
      'simobile-cart.v1',
      JSON.stringify({
        version: 1,
        quantities: [[1, 2]],
      }),
    );

    service = await createService(false);

    expect(service.getItems()).toEqual([]);
    expect(service.getDraftStatus().phase).toBe('unavailable');
    expect(service.getDraftStatus().pendingItemCount).toBe(2);
    expect(JSON.parse(localStorage.getItem('simobile-cart.v1')!)).toEqual({
      version: 3,
      items: [{ productId: 1, quantity: 2 }],
    });

    await initializeCatalog();

    expect(service.getItems()).toHaveLength(1);
    expect(service.getItems()[0].quantity).toBe(2);
  });

  it('keeps an out-of-stock draft after catalog reconciliation', async () => {
    localStorage.setItem(
      'simobile-cart.v1',
      JSON.stringify({
        version: 2,
        items: [{ productId: 6, quantity: 1 }],
      }),
    );

    service = await createService();
    service.reconcileCatalog();

    expect(service.getDraftStatus().issues).toEqual([
      expect.objectContaining({
        productId: 6,
        quantity: 1,
        reason: 'out-of-stock',
      }),
    ]);
    expect(service.remove(6)).toBe(true);
  });

  it('restores an unresolved checkout with the original request and branch after reload', async () => {
    service.add(1);
    const original = service.prepareCheckout(service.getItems(), 2);

    service = await createService();
    const restored = service.getPendingCheckout()!;
    expect(restored).toEqual(original);
    expect(service.prepareCheckout([], 1)).toEqual(original);
    service.reconcileCatalog();
    service.completeCheckout();
    service = await createService();
    expect(service.getPendingCheckout()).toBeUndefined();
    expect(service.getItemCount()).toBe(0);
  });

  it('does not start checkout when its request cannot be persisted', () => {
    service.add(1);
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new Error('Storage full'); };
    try {
      expect(() => service.prepareCheckout(service.getItems(), 1)).toThrow('gagal disimpan');
      expect(service.getPendingCheckout()).toBeUndefined();
    } finally {
      Storage.prototype.setItem = original;
    }
  });

  it('protects the submitted draft until checkout is confirmed or rejected', () => {
    service.add(1);
    service.prepareCheckout(service.getItems(), 1);
    expect(() => service.add(2)).toThrow('menunggu konfirmasi');
    expect(() => service.setQuantity(1, 2)).toThrow('menunggu konfirmasi');
    expect(() => service.remove(1)).toThrow('menunggu konfirmasi');
    expect(() => service.clear()).toThrow('menunggu konfirmasi');
    expect(service.getItemCount()).toBe(1);
    service.rejectCheckout();
    expect(() => service.add(2)).not.toThrow();
  });

  it('waits for a valid catalog and reconciles the draft when server stock changes', async () => {
    localStorage.setItem('simobile-cart.v1', JSON.stringify({ version: 3, items: [{ productId: 1, quantity: 2 }] }));
    service = await createService(false);
    const product = createCatalogFixture()[0];
    const response = new Subject<Product[]>();
    const get = vi.spyOn(TestBed.inject(ApiService), 'get').mockReturnValue(response);

    const initialization = productService.initialize();
    await Promise.resolve();
    expect(service.getDraftStatus()).toEqual({ phase: 'unavailable', pendingItemCount: 2, issues: [] });

    response.next([{ ...product, stock: 1 }]);
    response.complete();
    await initialization;
    expect(service.getDraftStatus().phase).toBe('ready');
    expect(service.getDraftStatus().issues).toEqual([
      expect.objectContaining({ productId: 1, reason: 'quantity-exceeds-stock', availableStock: 1 }),
    ]);

    get.mockReturnValue(of([{ ...product, stock: 4 }]));
    await productService.refresh();
    expect(service.getItemCount()).toBe(2);
    expect(service.getDraftStatus().issues).toEqual([]);
    expect(service.getItems()[0].product.stock).toBe(4);
  });
});
