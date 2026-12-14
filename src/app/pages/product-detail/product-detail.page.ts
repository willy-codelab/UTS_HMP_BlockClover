import { ChangeDetectorRef, Component, OnDestroy, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertController, ToastController } from '@ionic/angular/lazy';
import { combineLatest, Subscription } from 'rxjs';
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

  private readonly subscriptions = new Subscription();

  get productImageUrl(): string {
    return this.product?.imageUrl && !this.imageUnavailable
      ? this.product.imageUrl
      : this.product
        ? createProductImageDataUrl(this.product)
        : '';
  }

  async requestPurchase(): Promise<void> {
    if (!this.product || this.product.stock <= 0) {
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
      combineLatest([this.route.paramMap, this.productService.products$]).subscribe(([params]) => {
        const id = Number(params.get('id'));
        this.product =
          Number.isSafeInteger(id) && id > 0
            ? this.productService.getById(id)
            : undefined;
        this.imageUnavailable = false;
        this.changeDetector.markForCheck();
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
    this.subscriptions.unsubscribe();
  }

  formatRupiah(amount: number): string {
    return this.rupiahFormatter.format(amount);
  }

  onImageError(): void {
    this.imageUnavailable = true;
  }

  async confirmDelete(): Promise<void> {
    if (!this.product || this.deleting()) return;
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
