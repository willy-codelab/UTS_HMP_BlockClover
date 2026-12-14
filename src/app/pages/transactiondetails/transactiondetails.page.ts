import { ChangeDetectorRef, Component } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ActivatedRoute } from '@angular/router';
import { Transaction } from '../../models/transaction.model';
import { TransactionService } from '../../services/transaction.service';
import { ProductService } from '../../services/product.service';

@Component({
  selector: 'app-transaction-detail',
  templateUrl: './transactiondetails.page.html',
  styleUrls: ['./transactiondetails.page.scss'],
  standalone: false,
})
export class TransactionDetailPage {
  transaction: Transaction | undefined;
  isLoading = false;
  errorMessage = '';
  isNotFound = false;

  private readonly rupiahFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

  private readonly dateFormatter = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  });

  constructor(
    private readonly route: ActivatedRoute,
    private readonly transactionService: TransactionService,
    private readonly productService: ProductService,
    private readonly changeDetector: ChangeDetectorRef,
  ) {}

  ionViewWillEnter(): Promise<void> {
    return this.loadTransaction();
  }

  private async loadTransaction(): Promise<void> {
    const id = this.getRouteId();
    this.isLoading = Boolean(id);
    this.errorMessage = '';
    this.isNotFound = false;
    if (!id) {
      this.transaction = undefined;
      this.isNotFound = true;
      this.isLoading = false;
      return;
    }

    const cachedTransaction = this.transactionService.getById(id);
    this.transaction = cachedTransaction;
    try {
      this.transaction = await firstValueFrom(this.transactionService.getByIdFromServer(id));
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 404) {
        this.transaction = undefined;
        this.isNotFound = true;
        this.errorMessage = 'Transaksi tidak ditemukan di server.';
      } else {
        this.errorMessage = cachedTransaction
          ? 'Detail server gagal dimuat. Menampilkan data terakhir.'
          : 'Detail transaksi gagal dimuat dari server.';
      }
    } finally {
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

  isOutOfStock(productId: number): boolean {
    return this.productService.getById(productId)?.stock === 0;
  }

  private getRouteId(): string | null {
    for (const snapshot of
      this.route.snapshot.pathFromRoot ?? [this.route.snapshot]) {
      const id = snapshot.paramMap.get('id');

      if (id) {
        return id;
      }
    }

    const lastPathSegment = globalThis.location?.pathname
      .split('/')
      .filter(Boolean)
      .at(-1);

    return lastPathSegment ? decodeURIComponent(lastPathSegment) : null;
  }
}
