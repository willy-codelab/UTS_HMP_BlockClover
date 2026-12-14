import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, RouterModule } from '@angular/router';
import { AlertController, ToastController } from '@ionic/angular/lazy';
import { Router } from '@angular/router';
import { vi } from 'vitest';
import { ProductService } from '../../services/product.service';
import { of } from 'rxjs';

import { ProductDetailPageModule } from './product-detail.module';
import { ProductDetailPage } from './product-detail.page';
import { initializeCatalog } from '../../../testing/initialize-catalog';

describe('ProductDetailPage', () => {
  let component: ProductDetailPage;
  let fixture: ComponentFixture<ProductDetailPage>;

  beforeEach(async () => {
    localStorage.clear();

    await TestBed.configureTestingModule({
      imports: [ProductDetailPageModule, RouterModule.forRoot([])],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ id: '1' })),
          },
        },
        {
          provide: ToastController,
          useValue: {
            create: async () => ({
              present: async () => undefined,
            }),
          },
        },
      ],
    }).compileComponents();
    await initializeCatalog();

    fixture = TestBed.createComponent(ProductDetailPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and load the product from the route ID', () => {
    expect(component).toBeTruthy();
    expect(component.product?.id).toBe(1);
  });

  it('should use the fallback image after an image error', () => {
    component.onImageError();

    expect(component.productImageUrl).toContain('data:image/svg+xml');
  });

  it('does not delete a product when confirmation is cancelled', async () => {
    vi.spyOn(TestBed.inject(AlertController), 'create').mockResolvedValue({
      present: async () => undefined,
      onDidDismiss: async () => ({ role: 'cancel' }),
    } as unknown as HTMLIonAlertElement);
    const remove = vi.spyOn(TestBed.inject(ProductService), 'deleteFromApi').mockResolvedValue(undefined);
    await component.confirmDelete();
    expect(remove).not.toHaveBeenCalled();
    expect(component.deleting()).toBe(false);
  });

  it('retains the detail on delete failure and navigates after a successful retry', async () => {
    vi.spyOn(TestBed.inject(AlertController), 'create').mockResolvedValue({
      present: async () => undefined,
      onDidDismiss: async () => ({ role: 'confirm' }),
    } as unknown as HTMLIonAlertElement);
    const remove = vi.spyOn(TestBed.inject(ProductService), 'deleteFromApi')
      .mockRejectedValueOnce(new Error('Offline'))
      .mockResolvedValue(undefined);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await component.confirmDelete();
    await fixture.whenStable();
    expect(component.product?.id).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('Produk gagal dihapus');
    expect(component.deleting()).toBe(false);
    await component.confirmDelete();
    expect(remove).toHaveBeenCalledTimes(2);
    expect(navigate).toHaveBeenCalledWith('/tabs/products');
  });
});
