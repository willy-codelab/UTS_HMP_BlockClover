import { Component, OnInit, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ProductPayload } from '../../models/product.model';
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
  readonly saving = signal(false);
  readonly saveError = signal('');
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
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const idParam = params.get('id');
      this.isEditMode = idParam !== null;
      this.productNotFound = false;
      this.productId = null;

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
    if (this.saving()) return;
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
    try {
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
      this.saving.set(false);
    }
  }
}
