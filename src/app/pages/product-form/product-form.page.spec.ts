import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router, RouterModule } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { Camera, CameraDirection, CameraResultType, CameraSource } from '@capacitor/camera';
import { ApiService } from '../../services/api.service';
import { ProductService } from '../../services/product.service';

import { ProductFormPageModule } from './product-form.module';
import { ProductFormPage } from './product-form.page';
import { createCatalogFixture } from '../../../testing/catalog.fixture';

vi.mock('@capacitor/camera', () => ({
  Camera: { getPhoto: vi.fn() },
  CameraResultType: { Base64: 'base64' },
  CameraSource: { Camera: 'CAMERA' },
  CameraDirection: { Rear: 'REAR' },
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
    expect(fixture.nativeElement.textContent).toContain('Pengambilan foto dibatalkan');
  });

  it('captures Base64 from the camera and builds the preview using the real format', async () => {
    vi.mocked(Camera.getPhoto).mockResolvedValueOnce({ base64String: 'cG5n', format: 'png', saved: false });
    await component.selectPhoto();
    expect(Camera.getPhoto).toHaveBeenLastCalledWith(expect.objectContaining({
      resultType: CameraResultType.Base64, source: CameraSource.Camera, direction: CameraDirection.Rear,
    }));
    expect(component.selectedPhotoDataUrl).toBe('data:image/png;base64,cG5n');
    expect(component.selectedImagePreview).toBe('data:image/png;base64,cG5n');
  });

  it('keeps the previous photo and form values when permission is denied', async () => {
    component.productForm.controls.name.setValue('Draft produk');
    component.selectedPhotoDataUrl = 'data:image/png;base64,bGFtYQ==';
    component.selectedImagePreview = component.selectedPhotoDataUrl;
    vi.mocked(Camera.getPhoto).mockRejectedValueOnce(new Error('User denied access to camera'));
    await component.selectPhoto();
    await fixture.whenStable();
    expect(component.productForm.controls.name.value).toBe('Draft produk');
    expect(component.selectedPhotoDataUrl).toBe('data:image/png;base64,bGFtYQ==');
    expect(fixture.nativeElement.textContent).toContain('Izin kamera ditolak');
    expect(component.selectingPhoto()).toBe(false);
  });

  it('rejects unsupported photo formats without replacing a previous preview', async () => {
    component.selectedImagePreview = 'foto-sebelumnya';
    vi.mocked(Camera.getPhoto).mockResolvedValueOnce({ base64String: 'Z2lm', format: 'gif', saved: false });
    await component.selectPhoto();
    expect(component.photoError()).toContain('JPG, PNG, atau WebP');
    expect(component.selectedImagePreview).toBe('foto-sebelumnya');
  });

  it('does not open another camera while a capture is already pending', async () => {
    let resolvePhoto!: (photo: Awaited<ReturnType<typeof Camera.getPhoto>>) => void;
    vi.mocked(Camera.getPhoto).mockClear().mockReturnValueOnce(new Promise(resolve => { resolvePhoto = resolve; }));
    const capture = component.selectPhoto();
    await component.selectPhoto();
    expect(Camera.getPhoto).toHaveBeenCalledTimes(1);
    resolvePhoto({ base64String: 'anBlZw==', format: 'jpeg', saved: false });
    await capture;
    expect(component.selectedPhotoDataUrl).toBe('data:image/jpeg;base64,anBlZw==');
  });
});
