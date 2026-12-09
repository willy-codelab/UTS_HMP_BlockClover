import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertController, ToastController } from '@ionic/angular/lazy';
import { Subscription } from 'rxjs';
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

  private readonly subscriptions = new Subscription();

  private readonly rupiahFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  });

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly productService: ProductService,
    private readonly cartService: CartService,
    private readonly alertController: AlertController,
    private readonly toastController: ToastController,
  ) {}

  get productImageUrl(): string {
    return this.product?.imageUrl && !this.imageUnavailable
      ? this.product.imageUrl
      : this.product
        ? createProductImageDataUrl(this.product)
        : '';
  }

  ngOnInit(): void {
    this.subscriptions.add(
      this.route.paramMap.subscribe((params) => {
        const id = Number(params.get('id'));
        this.product =
          Number.isSafeInteger(id) && id > 0
            ? this.productService.getById(id)
            : undefined;
        this.imageUnavailable = false;
      }),
    );

    this.subscriptions.add(
      this.cartService.itemCount$.subscribe((count) => {
        this.cartItemCount = count;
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

  async confirmDelete(): Promise<void> {
    if (!this.product) {
      return;
    }

    const alert = await this.alertController.create({
      header: 'Hapus produk?',
      message: `“${this.product.name}” akan dihapus dari katalog.`,
      buttons: [
        { text: 'Batal', role: 'cancel' },
        { text: 'Hapus', role: 'confirm' },
      ],
    });

    await alert.present();

    const { role } = await alert.onDidDismiss();

    if (role !== 'confirm') {
      return;
    }

    this.productService.deleteFromApi(this.product.id).subscribe({
      next: () => {
        this.productService.loadFromApi();
        void this.router.navigateByUrl('/tabs/products');
      },
      error: (error: unknown) => {
        console.error('Produk gagal dihapus:', error);
        void this.showDeleteError();
      },
    });
  }

  private async showDeleteError(): Promise<void> {
    const toast = await this.toastController.create({
      message: 'Produk gagal dihapus. Periksa koneksi backend.',
      color: 'danger',
      duration: 2500,
      position: 'top',
    });

    await toast.present();
  }
}