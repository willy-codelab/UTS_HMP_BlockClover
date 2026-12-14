import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterModule } from '@angular/router';
import { ToastController } from '@ionic/angular/lazy';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';

import { ApiTransaction } from '../../models/api.model';
import { CartService } from '../../services/cart.service';
import { TransactionService } from '../../services/transaction.service';
import { CartPage } from './cart.page';
import { ApiService } from '../../services/api.service';
import { ProductService } from '../../services/product.service';
import { CartPageModule } from './cart.module';
import { initializeCatalog } from '../../../testing/initialize-catalog';

describe('CartPage', () => {
  let cartService: CartService;
  let transactionService: TransactionService;
  let component: CartPage;

  const routerMock = {
    navigateByUrl: async () => true,
  } as unknown as Router;

  const toastControllerMock = {
    create: async () => ({
      present: async () => undefined,
    }),
  } as unknown as ToastController;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    await initializeCatalog();

    cartService = TestBed.inject(CartService);
    transactionService = TestBed.inject(TransactionService);
    cartService.clear();
    cartService.reconcileCatalog();
    const productService = TestBed.inject(ProductService);
    vi.spyOn(productService, 'refresh').mockResolvedValue(undefined);
    const apiService = TestBed.inject(ApiService);
    vi.spyOn(apiService, 'get').mockReturnValue(of([
      { id: 1, name: 'Pusat', address: 'Pusat', openingHours: '08-20', latitude: -7.25, longitude: 112.73 },
      { id: 2, name: 'Timur', address: 'Timur', openingHours: '08-20', latitude: -7.32, longitude: 112.77 },
    ]));

    component = new CartPage(
      cartService,
      transactionService,
      routerMock,
      toastControllerMock,
      apiService,
      productService,
      { markForCheck: vi.fn() } as unknown as ChangeDetectorRef,
    );
    component.ngOnInit();
  });

  it('creates with an empty cart', () => {
    expect(component).toBeTruthy();
    expect(component.isCartEmpty).toBe(true);
    expect(component.total).toBe(0);
  });

  it('shows cart items and total after refresh', () => {
    cartService.add(1);

    component.ionViewWillEnter();

    expect(component.items).toHaveLength(1);
    expect(component.total).toBe(75000);
  });

  it('shows an error when quantity exceeds product stock', () => {
    cartService.add(1);
    component.ionViewWillEnter();

    component.setQuantity(component.items[0], 15);

    expect(component.errorMessage).toContain('melebihi stok');
    expect(component.items[0].quantity).toBe(1);
  });

  it('shows visual feedback after a quantity change', () => {
    cartService.add(1);
    component.ionViewWillEnter();

    component.increase(component.items[0]);

    expect(component.feedbackMessage).toContain('Quantity');
    expect(component.feedbackProductId).toBe(1);
    expect(component.items[0].quantity).toBe(2);
  });

  it('shows feedback after an item is removed', () => {
    cartService.add(1);
    component.ionViewWillEnter();

    component.remove(component.items[0]);

    expect(component.feedbackMessage).toContain('dihapus');
    expect(component.isCartEmpty).toBe(true);
  });

  it('uses the fallback image after a product image fails', () => {
    const product = TestBed.inject(CartService).add(1).product;

    component.onProductImageError(product.id);

    expect(component.getProductImageUrl(product)).toContain(
      'data:image/svg+xml',
    );
  });

  it('clears the cart after a successful checkout', async () => {
    cartService.add(1);
    component.ionViewWillEnter();
    const transaction: ApiTransaction = {
      id: '1d4c3212-91b4-4c69-8cd9-84e26dc073bf',
      branchId: 1,
      createdAt: new Date().toISOString(),
      lines: [
        {
          productId: 1,
          productName: 'Beras Ramos 5 kg',
          purchasePrice: 68000,
          price: 75000,
          quantity: 1,
          subtotal: 75000,
          profit: 7000,
        },
      ],
      total: 75000,
      profit: 7000,
    };
    const checkout = vi
      .spyOn(transactionService, 'checkoutServer')
      .mockReturnValue(of(transaction));

    await component.checkout();

    expect(cartService.getItems()).toEqual([]);
    expect(transactionService.getAll()).toHaveLength(1);
    expect(TestBed.inject(ProductService).refresh).toHaveBeenCalledTimes(1);
    expect(checkout).toHaveBeenCalledWith(
      expect.any(Array),
      1,
      expect.any(String),
    );
  });

  it('keeps the cart and retries with the same request ID after a server error', async () => {
    cartService.add(1);
    component.ionViewWillEnter();
    const transaction: ApiTransaction = {
      id: '1d4c3212-91b4-4c69-8cd9-84e26dc073bf',
      branchId: 1,
      createdAt: new Date().toISOString(),
      lines: [
        {
          productId: 1,
          productName: 'Beras Ramos 5 kg',
          purchasePrice: 68000,
          price: 75000,
          quantity: 1,
          subtotal: 75000,
          profit: 7000,
        },
      ],
      total: 75000,
      profit: 7000,
    };
    const checkout = vi
      .spyOn(transactionService, 'checkoutServer')
      .mockReturnValueOnce(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 0,
              error: { message: 'Respons koneksi terputus.' },
            }),
        ),
      )
      .mockReturnValueOnce(of(transaction));

    await component.checkout();
    const firstRequestId = checkout.mock.calls[0][2];

    expect(component.errorMessage).toContain('Respons koneksi terputus.');
    expect(cartService.getItems()).toHaveLength(1);

    await component.checkout();

    expect(checkout.mock.calls[1][2]).toBe(firstRequestId);
    expect(cartService.getItems()).toEqual([]);
  });

  it('prevents a duplicate submit while checkout is pending', async () => {
    cartService.add(1);
    component.ionViewWillEnter();

    const response$ = new Subject<ApiTransaction>();
    const checkout = vi
      .spyOn(transactionService, 'checkoutServer')
      .mockReturnValue(response$.asObservable());

    const firstCheckout = component.checkout();
    await Promise.resolve();

    await component.checkout();

    expect(component.isCheckingOut).toBe(true);
    expect(checkout).toHaveBeenCalledTimes(1);

    response$.next({
      id: 'pending-test',
      branchId: 1,
      createdAt: new Date().toISOString(),
      lines: [
        {
          productId: 1,
          productName: 'Beras Ramos 5 kg',
          purchasePrice: 68000,
          price: 75000,
          quantity: 1,
          subtotal: 75000,
          profit: 7000,
        },
      ],
      total: 75000,
      profit: 7000,
    });
    response$.complete();

    await firstCheckout;

    expect(component.isCheckingOut).toBe(false);
    expect(cartService.getItems()).toEqual([]);
  });

  it('uses the agreed default branch contract for server checkout', async () => {
    cartService.add(1);
    component.ionViewWillEnter();

    const transaction: ApiTransaction = {
      id: 'branch-contract-test',
      branchId: 1,
      createdAt: new Date().toISOString(),
      lines: [
        {
          productId: 1,
          productName: 'Beras Ramos 5 kg',
          purchasePrice: 68000,
          price: 75000,
          quantity: 1,
          subtotal: 75000,
          profit: 7000,
        },
      ],
      total: 75000,
      profit: 7000,
    };
    const checkout = vi
      .spyOn(transactionService, 'checkoutServer')
      .mockReturnValue(of(transaction));

    component.selectBranch(2);
    await component.checkout();

    expect(checkout.mock.calls[0][1]).toBe(2);
  });

  it('releases a stalled checkout and preserves its retry ID after timeout', async () => {
    vi.useFakeTimers();
    try {
      cartService.add(1);
      const response = new Subject<ApiTransaction>();
      vi.spyOn(transactionService, 'checkoutServer').mockReturnValue(response);
      const pending = component.checkout();
      const requestId = cartService.getPendingCheckout()!.requestId;
      await vi.advanceTimersByTimeAsync(15000);
      await pending;
      expect(component.isCheckingOut).toBe(false);
      expect(component.errorMessage).toContain('belum memberi konfirmasi');
      expect(cartService.getItemCount()).toBe(1);
      expect(cartService.getPendingCheckout()!.requestId).toBe(requestId);
    } finally {
      component.ngOnDestroy();
      vi.useRealTimers();
    }
  });

  it('renders an asynchronous checkout failure and enables retry without another interaction', async () => {
    component.ngOnDestroy();
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [CartPageModule, RouterModule.forRoot([])],
      providers: [{ provide: ToastController, useValue: toastControllerMock }],
    }).compileComponents();
    await initializeCatalog();
    const cart = TestBed.inject(CartService);
    cart.reconcileCatalog();
    cart.add(1);
    vi.spyOn(TestBed.inject(ApiService), 'get').mockReturnValue(of([
      { id: 1, name: 'Pusat', address: 'Pusat', openingHours: '08-20', latitude: -7.25, longitude: 112.73 },
    ]));
    const response = new Subject<ApiTransaction>();
    vi.spyOn(TestBed.inject(TransactionService), 'checkoutServer').mockReturnValue(response);
    const fixture = TestBed.createComponent(CartPage);
    fixture.detectChanges();
    const button = [...fixture.nativeElement.querySelectorAll('ion-button')]
      .find((element: unknown) => (element as HTMLElement).textContent?.includes('Konfirmasi Transaksi')) as HTMLElement & { disabled: boolean };
    button.click();
    await fixture.whenStable();
    expect(button.textContent).toContain('Memproses');

    response.error(new HttpErrorResponse({ status: 0 }));
    await Promise.resolve();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Checkout gagal terhubung');
    expect(button.textContent).toContain('Konfirmasi Transaksi');
    expect(button.disabled).toBe(false);
  });
});
