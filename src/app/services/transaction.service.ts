import { inject, Service } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { ApiTransaction, CheckoutPayload } from '../models/api.model';
import { CartItem } from '../models/cart-item.model';
import {
  Transaction,
  TransactionDayGroup,
  TransactionLine,
} from '../models/transaction.model';
import { ProductService } from './product.service';
import { ApiService } from './api.service';
import { getJakartaDateKey } from '../utils/transaction-date.util';

@Service()
export class TransactionService {
  private readonly storageKey = 'simobile-transactions';
  private readonly productService = inject(ProductService);
  private readonly apiService = inject(ApiService);
  private transactions: Transaction[] = this.loadTransactions();
  private readonly transactionsSubject = new BehaviorSubject<Transaction[]>(
    this.getAll(),
  );
  readonly transactions$ = this.transactionsSubject.asObservable();

  getAllFromServer(): Observable<ApiTransaction[]> {
    return this.apiService.get<ApiTransaction[]>('transactions.php');
  }

  getByIdFromServer(id: string): Observable<ApiTransaction> {
    return this.apiService.get<ApiTransaction>('transaction_detail.php', { id });
  }

  checkoutServer(
    items: CartItem[],
    branchId = 1,
    requestId: string = crypto.randomUUID(),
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
    return this.apiService.post<ApiTransaction>('checkout.php', fields);
  }

  syncFromServer(transactions: Transaction[]): void {
    this.transactions = transactions.map((transaction) => this.cloneTransaction(transaction));
    this.persistTransactions(this.transactions);
    this.publishTransactions();
  }

  recordServerTransaction(transaction: Transaction): void {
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

  getAll(): Transaction[] {
    return this.transactions.map((transaction) =>
      this.cloneTransaction(transaction)
    );
  }

  getById(id: string): Transaction | undefined {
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
    const groups = new Map<string, Transaction[]>();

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

  private loadTransactions(): Transaction[] {
    const savedTransactions = this.getStorage()?.getItem(this.storageKey);

    if (!savedTransactions) {
      return [];
    }

    try {
      const parsedTransactions: unknown = JSON.parse(savedTransactions);

      if (
        !Array.isArray(parsedTransactions) ||
        !parsedTransactions.every((transaction) =>
          this.isStoredTransaction(transaction),
        )
      ) {
        return [];
      }

      return parsedTransactions.map((transaction) =>
        this.normalizeTransaction(transaction),
      );
    } catch {
      return [];
    }
  }

  private persistTransactions(transactions: Transaction[]): boolean {
    const storage = this.getStorage();

    if (!storage) {
      return true;
    }

    try {
      storage.setItem(this.storageKey, JSON.stringify(transactions));
      return true;
    } catch {
      return false;
    }
  }

  private getStorage(): Storage | undefined {
    try {
      return typeof localStorage === 'undefined' ? undefined : localStorage;
    } catch {
      return undefined;
    }
  }

  private isToday(dateValue: string): boolean {
    return getJakartaDateKey(dateValue) === getJakartaDateKey(new Date().toISOString());
  }

  private toJakartaDateKey(dateValue: string): string {
    return getJakartaDateKey(dateValue);
  }

  private isStoredTransaction(value: unknown): boolean {
    if (typeof value !== 'object' || value === null) {
      return false;
    }

    const transaction = value as Record<string, unknown>;

    return (
      typeof transaction['id'] === 'string' &&
      transaction['id'].length > 0 &&
      typeof transaction['createdAt'] === 'string' &&
      Number.isFinite(Date.parse(transaction['createdAt'])) &&
      Array.isArray(transaction['lines']) &&
      transaction['lines'].length > 0 &&
      transaction['lines'].every((line) =>
        this.isStoredTransactionLine(line),
      ) &&
      typeof transaction['total'] === 'number' &&
      Number.isFinite(transaction['total']) &&
      transaction['total'] >= 0
    );
  }

  private isStoredTransactionLine(value: unknown): boolean {
    if (typeof value !== 'object' || value === null) {
      return false;
    }

    const line = value as Record<string, unknown>;

    return (
      Number.isSafeInteger(line['productId']) &&
      typeof line['productName'] === 'string' &&
      line['productName'].length > 0 &&
      typeof line['price'] === 'number' &&
      Number.isFinite(line['price']) &&
      line['price'] > 0 &&
      Number.isSafeInteger(line['quantity']) &&
      (line['quantity'] as number) > 0 &&
      typeof line['subtotal'] === 'number' &&
      Number.isFinite(line['subtotal']) &&
      line['subtotal'] > 0 &&
      (line['purchasePrice'] === undefined ||
        (typeof line['purchasePrice'] === 'number' &&
          Number.isFinite(line['purchasePrice']) &&
          line['purchasePrice'] >= 0)) &&
      (line['profit'] === undefined ||
        (typeof line['profit'] === 'number' &&
          Number.isFinite(line['profit'])))
    );
  }

  private normalizeTransaction(value: unknown): Transaction {
    const storedTransaction = value as Record<string, unknown>;
    const storedLines = storedTransaction['lines'] as Array<
      Record<string, unknown>
    >;
    const lines = storedLines.map((storedLine): TransactionLine => {
      const productId = storedLine['productId'] as number;
      const price = storedLine['price'] as number;
      const quantity = storedLine['quantity'] as number;
      const currentProduct = this.productService.getById(productId);
      const purchasePrice =
        typeof storedLine['purchasePrice'] === 'number'
          ? storedLine['purchasePrice']
          : currentProduct?.purchasePrice ?? price;

      return {
        productId,
        productName: storedLine['productName'] as string,
        purchasePrice,
        price,
        quantity,
        subtotal: price * quantity,
        profit: (price - purchasePrice) * quantity,
      };
    });

    return {
      id: storedTransaction['id'] as string,
      createdAt: storedTransaction['createdAt'] as string,
      branchId: typeof storedTransaction['branchId'] === 'number'
        ? storedTransaction['branchId']
        : undefined,
      lines,
      total: lines.reduce((total, line) => total + line.subtotal, 0),
      profit: lines.reduce((total, line) => total + line.profit, 0),
    };
  }

  private cloneTransaction(transaction: Transaction): Transaction {
    return {
      ...transaction,
      lines: transaction.lines.map((line) => ({ ...line })),
    };
  }

  private publishTransactions(): void {
    this.transactionsSubject.next(this.getAll());
  }
}
