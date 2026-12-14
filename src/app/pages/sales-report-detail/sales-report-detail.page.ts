import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Transaction, TransactionLine } from '../../models/transaction.model';
import { ProductService } from '../../services/product.service';
import { TransactionService } from '../../services/transaction.service';
import { createProductImageDataUrl } from '../../utils/product-image.util';

@Component({
  selector: 'app-sales-report-detail',
  templateUrl: './sales-report-detail.page.html',
  styleUrls: ['./sales-report-detail.page.scss'],
  standalone: false,
})
export class SalesReportDetailPage {
  transaction?: Transaction;
  isLoading = false;
  errorMessage = '';
  isNotFound = false;

  private readonly unavailableImageIds = new Set<number>();

  private readonly rupiahFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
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
    this.unavailableImageIds.clear();
    const id = this.getRouteId();
    this.errorMessage = '';
    this.isNotFound = false;

    if (!id) {
      this.transaction = undefined;
      this.isNotFound = true;
      return;
    }

    const cachedTransaction = this.transactionService.getById(id);
    this.transaction = cachedTransaction;
    this.isLoading = true;

    try {
      this.transaction = await firstValueFrom(
        this.transactionService.getByIdFromServer(id),
      );
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 404) {
        this.transaction = undefined;
        this.isNotFound = true;
        this.errorMessage = 'Transaksi tidak ditemukan di server.';
      } else {
        this.errorMessage = cachedTransaction
          ? 'Detail server gagal dimuat. Menampilkan data terakhir.'
          : 'Detail laporan gagal dimuat dari server.';
      }
    } finally {
      this.isLoading = false;
      this.changeDetector.markForCheck();
    }
  }

  formatRupiah(value: number): string {
    return this.rupiahFormatter.format(value);
  }

  formatDate(value: string): string {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'full',
      timeStyle: 'short',
      timeZone: 'Asia/Jakarta',
    }).format(new Date(value));
  }

  isOutOfStock(productId: number): boolean {
    return this.productService.getById(productId)?.stock === 0;
  }

  getProductImageUrl(line: TransactionLine): string {
    const product = this.productService.getById(line.productId);

    return product?.imageUrl && !this.unavailableImageIds.has(line.productId)
      ? product.imageUrl
      : createProductImageDataUrl({
          id: line.productId,
          name: line.productName,
        });
  }

  onProductImageError(productId: number): void {
    this.unavailableImageIds.add(productId);
  }

  private getRouteId(): string | null {
    for (const snapshot of this.route.snapshot.pathFromRoot ?? [
      this.route.snapshot,
    ]) {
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
