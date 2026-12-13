import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { firstValueFrom } from 'rxjs';
import {
  Transaction,
  TransactionDayGroup,
} from '../../models/transaction.model';
import { TransactionService } from '../../services/transaction.service';
import { formatJakartaDay } from '../../utils/transaction-date.util';

@Component({
  selector: 'app-transactions',
  templateUrl: 'transactions.page.html',
  styleUrls: ['transactions.page.scss'],
  standalone: false,
})
export class TransactionsPage implements OnInit, OnDestroy {
  transactions: Transaction[] = [];
  dayGroups: TransactionDayGroup[] = [];
  isLoading = false;
  errorMessage = '';
  private transactionSubscription?: Subscription;

  private readonly rupiahFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

  private readonly dateFormatter = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  });

  constructor(
    private readonly transactionService: TransactionService,
    private readonly changeDetector: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.transactionSubscription = this.transactionService.transactions$.subscribe(
      (transactions) => {
        this.transactions = transactions;
        this.dayGroups = this.transactionService.getDailyGroups();
        this.changeDetector.markForCheck();
      },
    );
  }

  ngOnDestroy(): void {
    this.transactionSubscription?.unsubscribe();
  }

  async ionViewWillEnter(): Promise<void> {
    this.isLoading = true;
    this.errorMessage = '';
    try {
      const serverTransactions = await firstValueFrom(this.transactionService.getAllFromServer());
      this.transactionService.syncFromServer(serverTransactions);
    } catch {
      this.errorMessage = 'Riwayat server gagal dimuat. Menampilkan data terakhir.';
    } finally {
      this.transactions = this.transactionService.getAll();
      this.dayGroups = this.transactionService.getDailyGroups();
      this.isLoading = false;
      this.changeDetector.markForCheck();
    }
  }

  formatRupiah(amount: number): string {
    return this.rupiahFormatter.format(amount);
  }

  formatDate(dateValue: string): string {
    return this.dateFormatter.format(new Date(dateValue));
  }

  formatDay(dateKey: string): string {
    return formatJakartaDay(dateKey);
  }

  getItemSummary(transaction: Transaction): string {
    const totalItems = transaction.lines.reduce(
      (total, line) => total + line.quantity,
      0
    );

    return `${transaction.lines.length} jenis produk • ${totalItems} barang`;
  }

  trackById(_: number, transaction: Transaction): string {
    return transaction.id;
  }

  trackByDate(_: number, group: TransactionDayGroup): string {
    return group.dateKey;
  }
}
