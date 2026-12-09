import { HttpErrorResponse } from '@angular/common/http';
import {
  Camera,
  CameraResultType,
  CameraSource,
} from '@capacitor/camera';
import { Component, OnInit } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ToastController } from '@ionic/angular/lazy';
import { ActivatedRoute, Router } from '@angular/router';
import { Product, ProductPayload } from '../../models/product.model';
import { ApiService } from '../../services/api.service';
import { ProductService } from '../../services/product.service';

@Component({
  selector: 'app-product-form',
  templateUrl: './product-form.page.html',
  styleUrls: ['./product-form.page.scss'],
  standalone: false,
})
export class ProductFormPage implements OnInit {
  isEditMode = false;
  productNotFound = false;
  isSaving = false;
  selectedPhotoDataUrl: string | null = null;
  selectedImagePreview = '';

  private productId: number | null = null;
  private currentSold = 0;

  readonly productForm = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.pattern(/\S/)]],
    category: ['', [Validators.required, Validators.pattern(/\S/)]],
    purchasePrice: [0, [Validators.required, Validators.min(1)]],
    sellingPrice: [0, [Validators.required, Validators.min(1)]],
    stock: [
      0,
      [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)],
    ],
    imageUrl: [''],
  });

  constructor(
    private readonly formBuilder: FormBuilder,
    private readonly productService: ProductService,
    private readonly apiService: ApiService,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly toastController: ToastController,
  ) {}

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const idParam = params.get('id');
      this.isEditMode = idParam !== null;
      this.productNotFound = false;
      this.productId = null;
      this.selectedPhotoDataUrl = null;
      this.selectedImagePreview = '';
      this.currentSold = 0;

      if (idParam === null) {
        this.productForm.reset({
          name: '',
          category: '',
          purchasePrice: 0,
          sellingPrice: 0,
          stock: 0,
          imageUrl: '',
        });
        return;
      }

      const id = Number(idParam);
      const product: Product | undefined =
        Number.isSafeInteger(id) && id > 0
          ? this.productService.getById(id)
          : undefined;

      if (!product) {
        this.productNotFound = true;
        return;
      }

      this.productId = product.id;
      this.currentSold = product.sold;
      this.selectedImagePreview = product.imageUrl ?? '';

      this.productForm.patchValue({
        name: product.name,
        category: product.category,
        purchasePrice: product.purchasePrice,
        sellingPrice: product.sellingPrice,
        stock: product.stock,
        imageUrl: product.imageUrl ?? '',
      });
    });
  }

  async selectPhoto(): Promise<void> {
    try {
      const photo = await Camera.getPhoto({
        quality: 75,
        width: 1200,
        height: 1200,
        allowEditing: true,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Prompt,
        webUseInput: true,
      });

      if (!photo.dataUrl) {
        throw new Error('Foto tidak menghasilkan data yang bisa di-upload.');
      }

      this.selectedPhotoDataUrl = photo.dataUrl;
      this.selectedImagePreview = photo.dataUrl;
    } catch (error) {
      console.error('Pemilihan foto dibatalkan atau gagal:', error);
    }
  }

  submit(): void {
    if (this.productNotFound || this.productForm.invalid || this.isSaving) {
      this.productForm.markAllAsTouched();
      return;
    }

    const value = this.productForm.getRawValue();
    const payload: ProductPayload = {
      name: value.name.trim(),
      category: value.category.trim(),
      purchasePrice: value.purchasePrice,
      sellingPrice: value.sellingPrice,
      stock: value.stock,
      imageUrl: value.imageUrl.trim() || undefined,
    };

    this.isSaving = true;

    if (this.selectedPhotoDataUrl) {
      const imageFields = new URLSearchParams();
      imageFields.set('base64', this.selectedPhotoDataUrl);

      this.apiService
        .post<{ imageUrl: string }>('upload_image.php', imageFields)
        .subscribe({
          next: (result) => this.saveProduct(payload, result.imageUrl),
          error: (error: unknown) => {
            this.isSaving = false;
            console.error('Foto gagal di-upload:', error);
            void this.showSaveError(error);
          },
        });

      return;
    }

    this.saveProduct(payload, payload.imageUrl);
  }

  private saveProduct(
    payload: ProductPayload,
    imageUrl: string | undefined,
  ): void {
    const fields = new URLSearchParams();
    fields.set('name', payload.name);
    fields.set('category', payload.category);
    fields.set('purchasePrice', String(payload.purchasePrice));
    fields.set('sellingPrice', String(payload.sellingPrice));
    fields.set('stock', String(payload.stock));
    fields.set('imageUrl', imageUrl ?? '');

    let endpoint: string;

    if (this.isEditMode) {
      if (this.productId === null) {
        this.isSaving = false;
        this.productNotFound = true;
        return;
      }

      endpoint = 'update_product.php';
      fields.set('id', String(this.productId));
      fields.set('sold', String(this.currentSold));
    } else {
      endpoint = 'new_product.php';
      fields.set('sold', '0');
    }

    this.apiService.post<Product>(endpoint, fields).subscribe({
      next: () => {
        this.productService.loadFromApi();
        void this.router.navigateByUrl('/tabs/products');
      },
      error: (error: unknown) => {
        this.isSaving = false;
        console.error('Produk gagal disimpan:', error);
        void this.showSaveError(error);
      },
    });
  }

  private async showSaveError(error: unknown): Promise<void> {
    const message =
      error instanceof HttpErrorResponse && error.error?.message
        ? error.error.message
        : 'Produk gagal disimpan. Periksa koneksi backend.';

    const toast = await this.toastController.create({
      message,
      color: 'danger',
      duration: 2500,
      position: 'top',
    });

    await toast.present();
  }
}