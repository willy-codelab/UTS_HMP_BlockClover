import { Component, OnInit, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ProductPayload } from '../../models/product.model';
import { ProductService } from '../../services/product.service';
import { ApiService } from '../../services/api.service';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { firstValueFrom, timeout } from 'rxjs';

@Component({
  selector: 'app-product-form',
  templateUrl: './product-form.page.html',
  styleUrls: ['./product-form.page.scss'],
  standalone: false,
})
export class ProductFormPage implements OnInit {
  isEditMode = false;
  productNotFound = false;
  readonly saving = signal(false);
  readonly saveError = signal('');
  readonly selectingPhoto = signal(false);
  readonly photoError = signal('');
  selectedPhotoDataUrl: string | null = null;
  selectedImagePreview = '';
  private productId: number | null = null;

  readonly productForm = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.pattern(/\S/)]],
    category: ['', [Validators.required, Validators.pattern(/\S/)]],
    purchasePrice: [0, [Validators.required, Validators.min(1)]],
    sellingPrice: [0, [Validators.required, Validators.min(1)]],
    stock: [
      0,
      [
        Validators.required,
        Validators.min(0),
        Validators.pattern(/^\d+$/),
      ],
    ],
    imageUrl: [''],
  });

  constructor(
    private readonly formBuilder: FormBuilder,
    private readonly productService: ProductService,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly apiService: ApiService,
  ) {}

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const idParam = params.get('id');
      this.isEditMode = idParam !== null;
      this.productNotFound = false;
      this.productId = null;
      this.selectedPhotoDataUrl = null;
      this.selectedImagePreview = '';
      this.photoError.set('');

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
      const product =
        Number.isSafeInteger(id) && id > 0
          ? this.productService.getById(id)
          : undefined;

      if (!product) {
        this.productNotFound = true;
        return;
      }

      this.productId = product.id;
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

  async submit(): Promise<void> {
    if (this.saving() || this.selectingPhoto()) return;
    if (this.productNotFound || this.productForm.invalid) {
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

    this.saving.set(true);
    this.saveError.set('');
    this.productForm.disable({ emitEvent: false });
    try {
      if (this.selectedPhotoDataUrl) {
        const fields = new URLSearchParams();
        fields.set('base64', this.selectedPhotoDataUrl);
        const result = await firstValueFrom(
          this.apiService.post<{ imageUrl: string }>('upload_image.php', fields).pipe(timeout(15000)),
        );
        if (typeof result.imageUrl !== 'string' || !result.imageUrl.trim()) {
          throw new Error('Upload tidak mengembalikan URL foto yang valid.');
        }
        payload.imageUrl = result.imageUrl;
        this.productForm.patchValue({ imageUrl: result.imageUrl });
        this.selectedPhotoDataUrl = null;
        this.selectedImagePreview = result.imageUrl;
      }
      if (this.isEditMode) {
        if (this.productId === null) {
          this.productNotFound = true;
          return;
        }
        await this.productService.update(this.productId, payload);
      } else {
        await this.productService.add(payload);
      }
      await this.router.navigateByUrl('/tabs/products');
    } catch (error) {
      let message = 'Produk gagal disimpan. Isian tetap tersedia.';
      if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
        message = error.error.message;
      } else if (error instanceof Error) {
        message = error.message;
      }
      this.saveError.set(message);
    } finally {
      this.productForm.enable({ emitEvent: false });
      this.saving.set(false);
    }
  }

  async selectPhoto(): Promise<void> {
    if (this.saving() || this.selectingPhoto()) return;
    this.selectingPhoto.set(true);
    this.photoError.set('');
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
      if (!photo.dataUrl) throw new Error('Data foto tidak tersedia.');
      this.selectedPhotoDataUrl = photo.dataUrl;
      this.selectedImagePreview = photo.dataUrl;
    } catch {
      this.photoError.set('Pemilihan foto dibatalkan atau tidak dapat diakses. Isian tetap tersimpan; coba lagi.');
    } finally {
      this.selectingPhoto.set(false);
    }
  }
}
