import { inject, Service } from '@angular/core';
import { BehaviorSubject, map, Observable, timeout } from 'rxjs';
import { ApiTransaction, CheckoutPayload, isApiTransaction } from '../models/api.model';
import { CartItem } from '../models/cart-item.model';
import {
  TransactionDayGroup,
  TransactionLine,
} from '../models/transaction.model';
import { ApiService } from './api.service';
import { getJakartaDateKey } from '../utils/transaction-date.util';

@Service()
export class TransactionService {
  private readonly storageKey = 'simobile-server-transactions.v1';
  private readonly apiService = inject(ApiService);
  private transactions: ApiTransaction[] = this.loadTransactions();
  private readonly transactionsSubject = new BehaviorSubject<ApiTransaction[]>(
    this.getAll(),
  );
  readonly transactions$ = this.transactionsSubject.asObservable();

  getAllFromServer(): Observable<ApiTransaction[]> {
    return this.apiService.get<unknown>('transactions.php').pipe(timeout(15000), map(value => {
      if (!Array.isArray(value) || !value.every(isApiTransaction)) {
        throw new Error('Respons riwayat server tidak valid.');
      }
      return value.map(transaction => this.cloneTransaction(transaction));
    }));
  }

  getByIdFromServer(id: string): Observable<ApiTransaction> {
    return this.apiService.get<unknown>('transaction_detail.php', { id }).pipe(
      timeout(15000), map(value => this.readServerTransaction(value)),
    );
  }

  checkoutServer(
    items: CartItem[],
    branchId: number,
    requestId: string,
  ): Observable<ApiTransaction> {
    const payload: CheckoutPayload = {
      branchId,
      requestId,
      items: items.map((item) => ({ productId: item.product.id, quantity: item.quantity })),
    };
    const fields = new URLSearchParams();
    fields.set('branchId', String(payload.branchId));
    fields.set('requestId', payload.requestId);
    fields.set('items', JSON.stringify(payload.items));
    return this.apiService.post<unknown>('checkout.php', fields).pipe(
      timeout(15000), map(value => this.readServerTransaction(value)),
    );
  }

  syncFromServer(transactions: ApiTransaction[]): void {
    this.transactions = transactions.map((transaction) => this.cloneTransaction(transaction));
    this.persistTransactions(this.transactions);
    this.publishTransactions();
  }

  recordServerTransaction(transaction: ApiTransaction): void {
    const updatedTransactions = [
      this.cloneTransaction(transaction),
      ...this.transactions.filter((item) => item.id !== transaction.id),
    ].sort((first, second) =>
      second.createdAt.localeCompare(first.createdAt),
    );
    this.transactions = updatedTransactions;
    this.persistTransactions(this.transactions);
    this.publishTransactions();
  }

  getAll(): ApiTransaction[] {
    return this.transactions.map((transaction) =>
      this.cloneTransaction(transaction)
    );
  }

  getById(id: string): ApiTransaction | undefined {
    const transaction = this.transactions.find(
      (transaction) => transaction.id === id
    );

    return transaction ? this.cloneTransaction(transaction) : undefined;
  }

  getTodayCount(): number {
    return this.transactions.filter((transaction) =>
      this.isToday(transaction.createdAt)
    ).length;
  }

  getTodayTotal(): number {
    return this.transactions
      .filter((transaction) => this.isToday(transaction.createdAt))
      .reduce((total, transaction) => total + transaction.total, 0);
  }

  getTodayProfit(): number {
    return this.transactions
      .filter((transaction) => this.isToday(transaction.createdAt))
      .reduce((total, transaction) => total + transaction.profit, 0);
  }

  getDailyGroups(): TransactionDayGroup[] {
    const groups = new Map<string, ApiTransaction[]>();

    for (const transaction of this.getAll()) {
      const dateKey = this.toJakartaDateKey(transaction.createdAt);
      const transactions = groups.get(dateKey) ?? [];
      transactions.push(transaction);
      groups.set(dateKey, transactions);
    }

    return [...groups.entries()]
      .sort(([first], [second]) => second.localeCompare(first))
      .map(([dateKey, transactions]) => ({
        dateKey,
        transactions,
        totalSales: transactions.reduce(
          (total, transaction) => total + transaction.total,
          0,
        ),
        totalProfit: transactions.reduce(
          (total, transaction) => total + transaction.profit,
          0,
        ),
      }));
  }

  getTodayBestSeller(): TransactionLine | undefined {
    const soldToday = new Map<number, TransactionLine>();

    for (const transaction of this.transactions) {
      if (!this.isToday(transaction.createdAt)) {
        continue;
      }

      for (const line of transaction.lines) {
        const existing = soldToday.get(line.productId);

        soldToday.set(line.productId, {
          ...line,
          quantity: (existing?.quantity ?? 0) + line.quantity,
          subtotal: (existing?.subtotal ?? 0) + line.subtotal,
          profit: (existing?.profit ?? 0) + line.profit,
        });
      }
    }

    return [...soldToday.values()].sort(
      (first, second) => second.quantity - first.quantity
    )[0];
  }

  private loadTransactions(): ApiTransaction[] {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return [];
      const snapshot: unknown = JSON.parse(raw);
      if (typeof snapshot !== 'object' || snapshot === null) return [];
      const value = snapshot as { version?: unknown; transactions?: unknown };
      if (value.version !== 1 || !Array.isArray(value.transactions) ||
          !value.transactions.every(isApiTransaction)) return [];
      return value.transactions.map(transaction => this.cloneTransaction(transaction));
    } catch {
      return [];
    }
  }

  private persistTransactions(transactions: ApiTransaction[]): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify({ version: 1, transactions }));
    } catch {
      // A confirmed server transaction remains available in memory if browser storage fails.
    }
  }

  private isToday(dateValue: string): boolean {
    return getJakartaDateKey(dateValue) === getJakartaDateKey(new Date().toISOString());
  }

  private toJakartaDateKey(dateValue: string): string {
    return getJakartaDateKey(dateValue);
  }

  private readServerTransaction(value: unknown): ApiTransaction {
    if (!isApiTransaction(value)) throw new Error('Respons transaksi server tidak valid.');
    return this.cloneTransaction(value);
  }

  private cloneTransaction(transaction: ApiTransaction): ApiTransaction {
    return {
      ...transaction,
      lines: transaction.lines.map((line) => ({ ...line })),
    };
  }

  private publishTransactions(): void {
    this.transactionsSubject.next(this.getAll());
  }
}
