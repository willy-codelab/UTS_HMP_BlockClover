import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router, RouterModule } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { Camera } from '@capacitor/camera';
import { ApiService } from '../../services/api.service';
import { ProductService } from '../../services/product.service';

import { ProductFormPageModule } from './product-form.module';
import { ProductFormPage } from './product-form.page';
import { createCatalogFixture } from '../../../testing/catalog.fixture';

vi.mock('@capacitor/camera', () => ({
  Camera: { getPhoto: vi.fn() },
  CameraResultType: { DataUrl: 'dataUrl' },
  CameraSource: { Prompt: 'PROMPT' },
}));

describe('ProductFormPage', () => {
  let component: ProductFormPage;
  let fixture: ComponentFixture<ProductFormPage>;

  beforeEach(async () => {
    localStorage.clear();

    await TestBed.configureTestingModule({
      imports: [ProductFormPageModule, RouterModule.forRoot([])],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({})),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductFormPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create in add mode with an invalid empty form', () => {
    expect(component).toBeTruthy();
    expect(component.isEditMode).toBe(false);
    expect(component.productForm.invalid).toBe(true);
  });

  it('keeps the photo and draft on upload failure and reuses a successful upload after save failure', async () => {
    component.productForm.patchValue({ name: 'Produk Foto', category: 'Uji', purchasePrice: 1000, sellingPrice: 2000, stock: 5 });
    component.selectedPhotoDataUrl = 'data:image/png;base64,dGVzdA==';
    const imageUrl = '/uploads/products/' + 'a'.repeat(32) + '.png';
    const upload = vi.spyOn(TestBed.inject(ApiService), 'post')
      .mockReturnValueOnce(throwError(() => new Error('Upload gagal')))
      .mockReturnValueOnce(of({ imageUrl }));
    const service = TestBed.inject(ProductService);
    const add = vi.spyOn(service, 'add')
      .mockRejectedValueOnce(new Error('Simpan gagal'))
      .mockResolvedValue({ ...createCatalogFixture()[0], imageUrl });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    await component.submit();
    expect(add).not.toHaveBeenCalled();
    expect(component.selectedPhotoDataUrl).toContain('data:image/png');
    expect(component.productForm.controls.name.value).toBe('Produk Foto');
    expect(component.productForm.enabled).toBe(true);

    await component.submit();
    expect(component.saveError()).toBe('Simpan gagal');
    expect(component.selectedPhotoDataUrl).toBeNull();
    expect(component.productForm.controls.imageUrl.value).toBe(imageUrl);
    await component.submit();
    expect(upload).toHaveBeenCalledTimes(2);
    expect(add).toHaveBeenLastCalledWith(expect.objectContaining({ imageUrl, name: 'Produk Foto' }));
    expect(navigate).toHaveBeenCalledWith('/tabs/products');
  });

  it('keeps form values and shows a message when photo selection is cancelled', async () => {
    component.productForm.controls.name.setValue('Draft produk');
    vi.mocked(Camera.getPhoto).mockRejectedValueOnce(new Error('User cancelled'));
    await component.selectPhoto();
    await fixture.whenStable();
    expect(component.productForm.controls.name.value).toBe('Draft produk');
    expect(component.selectingPhoto()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Pemilihan foto dibatalkan');
  });
});
