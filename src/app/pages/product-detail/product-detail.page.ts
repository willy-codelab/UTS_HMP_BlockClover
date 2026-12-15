import { ChangeDetectorRef, Component, OnDestroy, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertController, ToastController } from '@ionic/angular/lazy';
import { finalize, Subscription } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { Product } from '../../models/product.model';
import { CartService } from '../../services/cart.service';
import { ProductService } from '../../services/product.service';
import { createProductImageDataUrl } from '../../utils/product-image.util';

@Component({
  selector: 'app-product-detail',
  templateUrl: './product-detail.page.html',
  styleUrls: ['./product-detail.page.scss'],
  standalone: false,
})
export class ProductDetailPage implements OnInit, OnDestroy {
  product?: Product;
  imageUnavailable = false;
  cartItemCount = 0;
  readonly deleting = signal(false);
  readonly deleteError = signal('');
  readonly loading = signal(false);
  readonly loadError = signal('');
  readonly notFound = signal(false);
  readonly usingCached = signal(false);

  private readonly subscriptions = new Subscription();
  private detailRequest?: Subscription;
  private productId?: number;
  private hasEntered = false;

  get productImageUrl(): string {
    return this.product?.imageUrl && !this.imageUnavailable
      ? this.product.imageUrl
      : this.product
        ? createProductImageDataUrl(this.product)
        : '';
  }

  async requestPurchase(): Promise<void> {
    if (this.loading() || !this.product || this.product.stock <= 0) {
      return;
    }

    try {
      const item = this.cartService.add(this.product.id);
      const toast = await this.toastController.create({
        message: `${item.product.name} ditambahkan ke keranjang.`,
        color: 'success',
        duration: 2200,
        position: 'top',
      });

      await toast.present();
    } catch (error) {
      const toast = await this.toastController.create({
        message:
          error instanceof Error ? error.message : 'Gagal menambahkan produk.',
        color: 'danger',
        duration: 2200,
        position: 'top',
      });

      await toast.present();
    }
  }

  private readonly rupiahFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });

  constructor(
    private readonly route: ActivatedRoute,
    private readonly productService: ProductService,
    private readonly cartService: CartService,
    private readonly toastController: ToastController,
    private readonly changeDetector: ChangeDetectorRef,
    private readonly router: Router,
    private readonly alertController: AlertController,
  ) {}

  ngOnInit(): void {
    this.subscriptions.add(
      this.route.paramMap.subscribe(params => {
        this.productId = Number(params.get('id'));
        this.loadProduct();
      }),
    );
    this.subscriptions.add(
      this.productService.products$.subscribe(() => {
        if (this.productId && !this.notFound()) {
          this.product = this.productService.getById(this.productId);
          this.changeDetector.markForCheck();
        }
      }),
    );
    this.subscriptions.add(
      this.cartService.itemCount$.subscribe((count) => {
        this.cartItemCount = count;
        this.changeDetector.markForCheck();
      }),
    );
  }

  ngOnDestroy(): void {
    this.detailRequest?.unsubscribe();
    this.subscriptions.unsubscribe();
  }

  ionViewWillEnter(): void {
    if (this.hasEntered && !this.loading()) this.loadProduct();
    this.hasEntered = true;
  }

  loadProduct(): void {
    this.detailRequest?.unsubscribe();
    this.loading.set(false);
    this.loadError.set('');
    this.notFound.set(false);
    this.usingCached.set(false);
    this.deleteError.set('');
    this.imageUnavailable = false;
    const id = this.productId;
    if (!id || !Number.isSafeInteger(id) || id <= 0) {
      this.product = undefined;
      this.notFound.set(true);
      this.changeDetector.markForCheck();
      return;
    }
    this.product = this.productService.getById(id);
    if (!navigator.onLine) {
      this.usingCached.set(Boolean(this.product));
      this.loadError.set(this.product
        ? 'Mode offline. Menampilkan detail dari katalog terakhir.'
        : 'Detail belum tersimpan untuk mode offline. Hubungkan perangkat lalu coba lagi.');
      this.changeDetector.markForCheck();
      return;
    }
    this.loading.set(true);
    this.detailRequest = this.productService.getByIdFromServer(id)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: product => {
          this.product = product;
          this.usingCached.set(false);
          this.changeDetector.markForCheck();
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            this.product = undefined;
            this.notFound.set(true);
            this.usingCached.set(false);
          } else {
            this.usingCached.set(Boolean(this.product));
            this.loadError.set(this.product
              ? 'Detail server gagal dimuat. Menampilkan katalog terakhir; coba lagi untuk memperbarui.'
              : 'Detail produk gagal dimuat. Periksa koneksi lalu coba lagi.');
          }
          this.changeDetector.markForCheck();
        },
      });
  }

  formatRupiah(amount: number): string {
    return this.rupiahFormatter.format(amount);
  }

  onImageError(): void {
    this.imageUnavailable = true;
  }

  async confirmDelete(): Promise<void> {
    if (!this.product || this.loading() || this.deleting()) return;
    const product = this.product;
    this.deleting.set(true);
    this.deleteError.set('');
    try {
      const alert = await this.alertController.create({
        header: 'Hapus produk?',
        message: `“${product.name}” akan dihapus dari katalog.`,
        buttons: [
          { text: 'Batal', role: 'cancel' },
          { text: 'Hapus', role: 'confirm' },
        ],
      });
      await alert.present();
      const { role } = await alert.onDidDismiss();
      if (role !== 'confirm') return;
      await this.productService.deleteFromApi(product.id);
      await this.router.navigateByUrl('/tabs/products');
    } catch {
      this.deleteError.set('Produk gagal dihapus. Periksa koneksi backend lalu coba lagi.');
    } finally {
      this.deleting.set(false);
    }
  }
}
