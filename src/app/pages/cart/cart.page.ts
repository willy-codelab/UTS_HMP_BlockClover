import { ChangeDetectorRef, Component, OnDestroy, OnInit, signal } from '@angular/core';
import { CartItem } from '../../models/cart-item.model';
import { Product } from '../../models/product.model';
import {
  CartCatalogPhase,
  CartDraftIssue,
  CartService,
} from '../../services/cart.service';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular/lazy';
import { TransactionService } from '../../services/transaction.service';
import { ApiTransaction, Branch } from '../../models/api.model';
import { firstValueFrom, Subscription, finalize, timeout, TimeoutError } from 'rxjs';
import { ApiService } from '../../services/api.service';
import { createProductImageDataUrl } from '../../utils/product-image.util';
import { HttpErrorResponse } from '@angular/common/http';
import { ProductService } from '../../services/product.service';

@Component({
  selector: 'app-cart',
  templateUrl: './cart.page.html',
  styleUrls: ['./cart.page.scss'],
  standalone: false,
})
export class CartPage implements OnInit, OnDestroy {
  items: CartItem[] = [];
  total = 0;
  errorMessage = '';
  feedbackMessage = '';
  feedbackProductId: number | null = null;
  feedbackActive = false;
  errorFeedbackActive = false;
  isCheckingOut = false;
  catalogPhase: CartCatalogPhase = 'unavailable';
  draftIssues: CartDraftIssue[] = [];
  pendingDraftItemCount = 0;
  readonly branches = signal<Branch[]>([]);
  readonly branchesLoading = signal(false);
  readonly branchesError = signal('');
  readonly selectedBranchId = signal<number | undefined>(undefined);
  private branchSubscription?: Subscription;

  private cartHasLoaded = false;
  private readonly knownProductIds = new Set<number>();
  private readonly unavailableProductImageIds = new Set<number>();
  private feedbackStartTimer?: ReturnType<typeof setTimeout>;
  private feedbackDismissTimer?: ReturnType<typeof setTimeout>;
  private errorFeedbackTimer?: ReturnType<typeof setTimeout>;
  private cartSubscription?: Subscription;

  constructor(
    private readonly cartService: CartService,
    private readonly transactionService: TransactionService,
    private readonly router: Router,
    private readonly toastController: ToastController,
    private readonly apiService: ApiService,
    private readonly productService: ProductService,
    private readonly changeDetector: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.loadBranches();
    this.cartSubscription = this.cartService.items$.subscribe(() => {
      this.refreshCart();
    });
  }

  ngOnDestroy(): void {
    this.cartSubscription?.unsubscribe();
    this.branchSubscription?.unsubscribe();
    this.clearTimers();
  }

  ionViewWillEnter(): void {
    this.refreshCart();
  }

  get isCartEmpty(): boolean {
    return this.pendingDraftItemCount === 0;
  }

  get hasPendingCheckout(): boolean {
    return Boolean(this.cartService.getPendingCheckout());
  }

  loadBranches(): void {
    if (this.branchesLoading()) return;
    this.branchesLoading.set(true);
    this.branchesError.set('');
    this.branchSubscription = this.apiService.get<Branch[]>('branches.php')
      .pipe(timeout(15000), finalize(() => this.branchesLoading.set(false)))
      .subscribe({
        next: branches => {
          this.branches.set(branches);
          const pending = this.cartService.getPendingCheckout();
          const selected = pending?.branchId ?? this.selectedBranchId();
          this.selectedBranchId.set(pending?.branchId ??
            branches.find(branch => branch.id === selected)?.id ?? branches[0]?.id);
        },
        error: () => this.branchesError.set('Daftar cabang gagal dimuat. Coba lagi sebelum checkout.'),
      });
  }

  selectBranch(value: unknown): void {
    if (this.hasPendingCheckout || this.isCheckingOut) return;
    const id = Number(value);
    if (this.branches().some(branch => branch.id === id)) {
      this.selectedBranchId.set(id);
    }
  }

  get hasStockConflict(): boolean {
    return (
      this.draftIssues.length > 0 ||
      this.items.some((item) => item.quantity > item.product.stock)
    );
  }

  increase(item: CartItem): void {
    this.setQuantity(item, item.quantity + 1);
  }

  decrease(item: CartItem): void {
    this.setQuantity(item, item.quantity - 1);
  }

  setQuantity(item: CartItem, quantity: number): void {
    try {
      const updatedItem = this.cartService.setQuantity(item.product.id, quantity);

      this.errorMessage = '';
      this.refreshCart();

      if (updatedItem) {
        this.showFeedback(
          `Quantity ${updatedItem.product.name} diperbarui.`,
          updatedItem.product.id
        );
      }
    } catch (error) {
      this.showError(this.toMessage(error));
      this.refreshCart();
    }
  }

  onQuantityChange(
    item: CartItem,
    event: CustomEvent<{ value?: string | number | null }>
  ): void {
    const value = event.detail.value;

    if (value === undefined || value === null || String(value).trim() === '') {
      this.showError('Quantity harus diisi.');
      this.refreshCart();
      return;
    }

    this.setQuantity(item, Number(value));
  }

  remove(item: CartItem): void {
    try {
      const removed = this.cartService.remove(item.product.id);

      this.errorMessage = '';
      this.refreshCart();

      if (removed) {
        this.showFeedback(`${item.product.name} dihapus dari keranjang.`);
      }
    } catch (error) {
      this.showError(this.toMessage(error));
      this.refreshCart();
    }
  }

  removeDraftIssue(issue: CartDraftIssue): void {
    if (this.cartService.remove(issue.productId)) {
      this.showFeedback('Item draft dihapus dari keranjang.');
    }
  }

  getDraftIssueMessage(issue: CartDraftIssue): string {
    return this.cartService.getDraftIssueMessage(issue);
  }

  async checkout(): Promise<void> {
    if (this.isCheckingOut) {
      return;
    }

    const pending = this.cartService.getPendingCheckout();
    const branchId = pending?.branchId ?? this.selectedBranchId();
    if (!branchId || (!pending && !this.branches().some(branch => branch.id === branchId))) {
      this.showError('Pilih cabang aktif sebelum checkout.');
      return;
    }
    if (!pending && this.catalogPhase === 'unavailable') {
      this.showError('Katalog belum siap. Tunggu pemulihan draft selesai.');
      return;
    }

    const cartSnapshot = pending?.items ?? this.cartService.getItems();

    if (cartSnapshot.length === 0) {
      this.showError(
        'Keranjang kosong. Tambahkan produk sebelum mengonfirmasi transaksi.'
      );
      return;
    }

    if (!pending && this.hasStockConflict) {
      this.showError(
        'Stok salah satu produk berubah. Perbarui quantity sebelum mengonfirmasi transaksi.'
      );
      return;
    }

    let attempt;
    try {
      attempt = this.cartService.prepareCheckout(cartSnapshot, branchId);
    } catch (error) {
      this.showError(this.toMessage(error));
      return;
    }

    this.isCheckingOut = true;
    this.errorMessage = '';
    let transaction: ApiTransaction;

    try {
      transaction = await firstValueFrom(
        this.transactionService.checkoutServer(
          attempt.items,
          attempt.branchId,
          attempt.requestId,
        ).pipe(timeout(15000)),
      );
    } catch (error) {
      if (error instanceof HttpErrorResponse && [400, 404, 409].includes(error.status)) {
        try {
          this.cartService.rejectCheckout();
          void this.productService.refresh();
        } catch {
          this.showError('Gagal memperbarui draft. Coba ulang untuk memastikan hasil checkout.');
          this.isCheckingOut = false;
          return;
        }
      }
      this.showError(this.getCheckoutErrorMessage(error));
      this.refreshCart();
      this.isCheckingOut = false;
      return;
    }

    this.transactionService.recordServerTransaction(transaction);
    try {
      this.cartService.completeCheckout();
    } catch {
      this.showError('Transaksi tersimpan di server. Coba ulang untuk menyelesaikan pembersihan draft.');
      this.isCheckingOut = false;
      return;
    }
    void this.productService.refresh();
    this.refreshCart();
    void this.presentCheckoutSuccess(transaction.total);
    this.isCheckingOut = false;

    try {
      const navigated = await this.router.navigateByUrl('/tabs/transactions');

      if (!navigated) {
        this.showFeedback('Transaksi berhasil. Buka Riwayat untuk melihat detailnya.');
      }
    } catch (error) {
      this.showFeedback(
        'Transaksi berhasil, tetapi halaman Riwayat tidak dapat dibuka.',
      );
      console.error('Gagal membuka riwayat setelah checkout.', error);
    }
  }

  formatPrice(value: number): string {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(value);
  }

  trackByProductId(_: number, item: CartItem): number {
    return item.product.id;
  }

  getProductImageUrl(product: Product): string {
    return product.imageUrl && !this.unavailableProductImageIds.has(product.id)
      ? product.imageUrl
      : createProductImageDataUrl(product);
  }

  onProductImageError(productId: number): void {
    this.unavailableProductImageIds.add(productId);
  }

  private refreshCart(): void {
    const draftStatus = this.cartService.getDraftStatus();
    const nextItems = this.cartService.getItems();
    const addedItems = this.cartHasLoaded
      ? nextItems.filter((item) => !this.knownProductIds.has(item.product.id))
      : [];

    this.items = nextItems;
    this.total = this.cartService.getTotal();
    this.catalogPhase = draftStatus.phase;
    this.pendingDraftItemCount = draftStatus.pendingItemCount;
    this.draftIssues = draftStatus.issues;

    this.knownProductIds.clear();
    this.items.forEach((item) => this.knownProductIds.add(item.product.id));
    this.cartHasLoaded = true;
    this.changeDetector.markForCheck();

    if (addedItems.length > 0) {
      const [addedItem] = addedItems;
      this.showFeedback(
        `${addedItem.product.name} ditambahkan ke keranjang.`,
        addedItem.product.id
      );
    }
  }

  private async presentCheckoutSuccess(total: number): Promise<void> {
    try {
      const toast = await this.toastController.create({
        message: `Transaksi berhasil: ${this.formatPrice(total)}`,
        color: 'success',
        duration: 2200,
        position: 'top',
      });

      await toast.present();
    } catch {
      this.showFeedback('Transaksi berhasil dicatat.');
    }
  }

  private getCheckoutErrorMessage(error: unknown): string {
    if (error instanceof TimeoutError) {
      return 'Server belum memberi konfirmasi. Keranjang tetap disimpan; coba ulang untuk memeriksa hasil checkout.';
    }
    if (error instanceof HttpErrorResponse) {
      const payload: unknown = error.error;

      if (
        typeof payload === 'object' &&
        payload !== null &&
        'message' in payload &&
        typeof payload.message === 'string'
      ) {
        return payload.message;
      }

      return 'Checkout gagal terhubung ke server. Keranjang tetap dipertahankan; coba lagi.';
    }

    return error instanceof Error
      ? error.message
      : 'Checkout gagal. Keranjang tetap dipertahankan; coba lagi.';
  }

  private showFeedback(message: string, productId: number | null = null): void {
    this.feedbackMessage = message;
    this.feedbackProductId = productId;
    this.feedbackActive = false;
    this.changeDetector.markForCheck();

    if (this.feedbackStartTimer) {
      clearTimeout(this.feedbackStartTimer);
    }

    if (this.feedbackDismissTimer) {
      clearTimeout(this.feedbackDismissTimer);
    }

    this.feedbackStartTimer = setTimeout(() => {
      this.feedbackActive = true;
      this.changeDetector.markForCheck();

      this.feedbackDismissTimer = setTimeout(() => {
        this.feedbackActive = false;
        this.feedbackMessage = '';
        this.feedbackProductId = null;
        this.changeDetector.markForCheck();
      }, 2200);
    }, 0);
  }

  private showError(message: string): void {
    this.errorMessage = message;
    this.errorFeedbackActive = false;
    this.changeDetector.markForCheck();

    if (this.errorFeedbackTimer) {
      clearTimeout(this.errorFeedbackTimer);
    }

    this.errorFeedbackTimer = setTimeout(() => {
      this.errorFeedbackActive = true;
      this.changeDetector.markForCheck();
    }, 0);
  }

  private clearTimers(): void {
    if (this.feedbackStartTimer) {
      clearTimeout(this.feedbackStartTimer);
    }

    if (this.feedbackDismissTimer) {
      clearTimeout(this.feedbackDismissTimer);
    }

    if (this.errorFeedbackTimer) {
      clearTimeout(this.errorFeedbackTimer);
    }
  }

  private toMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Terjadi kesalahan pada cart.';
  }
}
