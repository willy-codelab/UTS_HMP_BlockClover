import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { afterEach, vi } from 'vitest';

import { ApiTransaction } from '../models/api.model';
import { CartItem } from '../models/cart-item.model';
import { ApiService } from './api.service';
import { TransactionService } from './transaction.service';
import { createCatalogFixture } from '../../testing/catalog.fixture';

describe('TransactionService', () => {
  let service: TransactionService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});

    service = TestBed.inject(TransactionService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('ignores invalid transaction data from local storage', () => {
    TestBed.resetTestingModule();
    localStorage.setItem(
      'simobile-transactions',
      JSON.stringify([{ id: 'invalid-transaction' }]),
    );
    TestBed.configureTestingModule({});

    const reloadedService = TestBed.inject(TransactionService);

    expect(reloadedService.getAll()).toEqual([]);
    expect(reloadedService.getTodayCount()).toBe(0);
  });

  it('uses the server checkout contract with typed items and a stable request ID', () => {
    const apiService = TestBed.inject(ApiService);
    const product = createCatalogFixture()[0];
    const transaction: ApiTransaction = {
      id: '1d4c3212-91b4-4c69-8cd9-84e26dc073bf',
      branchId: 1,
      createdAt: new Date().toISOString(),
      lines: [{ productId: 1, productName: product.name, purchasePrice: 68000, price: 75000, quantity: 2, subtotal: 150000, profit: 14000 }],
      total: 150000,
      profit: 14000,
    };
    const post = vi.spyOn(apiService, 'post').mockReturnValue(of(transaction));
    const items: CartItem[] = [
      { product, quantity: 2, subtotal: product.sellingPrice * 2 },
    ];

    service.checkoutServer(items, 2, 'retry-key').subscribe();

    const fields = post.mock.calls[0][1];
    expect(post).toHaveBeenCalledWith(
      'checkout.php',
      expect.any(URLSearchParams),
    );
    expect(fields.get('branchId')).toBe('2');
    expect(fields.get('requestId')).toBe('retry-key');
    expect(JSON.parse(fields.get('items')!)).toEqual([
      { productId: 1, quantity: 2 },
    ]);
  });

  it('groups server transactions by Asia/Jakarta date and retains profit snapshots', () => {
    const previousDayTransaction: ApiTransaction = {
      id: '2d4c3212-91b4-4c69-8cd9-84e26dc073bf',
      branchId: 1,
      createdAt: '2026-12-09T16:59:59.999Z',
      lines: [
        {
          productId: 1,
          productName: 'Nama pada hari sebelumnya',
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
    const transaction: ApiTransaction = {
      id: '1d4c3212-91b4-4c69-8cd9-84e26dc073bf',
      branchId: 1,
      createdAt: '2026-12-09T17:00:00.000Z',
      lines: [
        {
          productId: 1,
          productName: 'Nama pada saat transaksi',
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
    service.syncFromServer([transaction, previousDayTransaction]);
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-09T17:00:00.000Z'));

    const dayGroups = service.getDailyGroups();
    const [dayGroup] = dayGroups;

    expect(dayGroup.dateKey).toBe('2026-12-10');
    expect(dayGroup.totalProfit).toBe(7000);
    expect(dayGroups[1].dateKey).toBe('2026-12-09');
    expect(service.getTodayCount()).toBe(1);
    expect(service.getTodayTotal()).toBe(75000);
    expect(dayGroup.transactions[0].lines[0].productName).toBe(
      'Nama pada saat transaksi',
    );
    expect(dayGroup.transactions[0].lines[0].profit).toBe(7000);
  });

  it('ignores valid UTS transactions while retaining an exact server snapshot across reloads', () => {
    const transaction: ApiTransaction = {
      id: 'server-transaction', branchId: 2, createdAt: '2026-12-14T05:00:00.000Z',
      lines: [{ productId: 1, productName: 'Nama lama', purchasePrice: 68000, price: 75000, quantity: 1, subtotal: 75000, profit: 7000 }],
      total: 75000, profit: 7000,
    };
    localStorage.setItem('simobile-transactions', JSON.stringify([{ ...transaction, id: 'uts-only' }]));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    service = TestBed.inject(TransactionService);
    expect(service.getAll()).toEqual([]);
    service.recordServerTransaction(transaction);
    const copy = service.getAll();
    copy[0].lines[0].purchasePrice = 99999;
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    expect(TestBed.inject(TransactionService).getAll()).toEqual([transaction]);
    expect(localStorage.getItem('simobile-transactions')).toContain('uts-only');
  });

  it('ignores invalid server cache data and storage access failures', () => {
    localStorage.setItem('simobile-server-transactions.v1', JSON.stringify({ version: 1, transactions: [{ id: 'invalid' }] }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    expect(TestBed.inject(TransactionService).getAll()).toEqual([]);
    TestBed.resetTestingModule();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('Storage denied'); });
    TestBed.configureTestingModule({});
    expect(() => TestBed.inject(TransactionService)).not.toThrow();
    vi.restoreAllMocks();
  });

  it('rejects malformed API transactions before rendering or replacing cached history', async () => {
    vi.spyOn(TestBed.inject(ApiService), 'get').mockReturnValue(of([{ id: 'invalid' }]));
    await expect(firstValueFrom(service.getAllFromServer())).rejects.toThrow('tidak valid');
    expect(service.getAll()).toEqual([]);
  });
});
