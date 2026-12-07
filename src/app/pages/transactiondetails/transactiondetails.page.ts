import { Component, OnInit } from '@angular/core';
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
export class TransactionDetailPage implements OnInit {
  transaction: Transaction | undefined;
  isLoading = false;
  errorMessage = '';

  private readonly rupiahFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

  private readonly dateFormatter = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'full',
    timeStyle: 'short',
  });

  constructor(
    private readonly route: ActivatedRoute,
    private readonly transactionService: TransactionService,
    private readonly productService: ProductService,
  ) {}

  ngOnInit(): void {
    this.loadTransaction();
  }

  ionViewWillEnter(): void {
    void this.loadTransaction();
  }

  private async loadTransaction(): Promise<void> {
    const id = this.getRouteId();
    this.isLoading = Boolean(id);
    this.errorMessage = '';
    if (!id) { this.transaction = undefined; this.isLoading = false; return; }
    try {
      this.transaction = await firstValueFrom(this.transactionService.getByIdFromServer(id));
    } catch {
      this.transaction = this.transactionService.getById(id);
      this.errorMessage = this.transaction ? 'Detail server gagal dimuat. Menampilkan data terakhir.' : 'Transaksi tidak ditemukan.';
    } finally {
      this.isLoading = false;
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
