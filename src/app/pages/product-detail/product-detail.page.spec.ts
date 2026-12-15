import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, RouterModule } from '@angular/router';
import { AlertController, ToastController } from '@ionic/angular/lazy';
import { Router } from '@angular/router';
import { vi } from 'vitest';
import { ProductService } from '../../services/product.service';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { Product } from '../../models/product.model';
import { createCatalogFixture } from '../../../testing/catalog.fixture';

import { ProductDetailPageModule } from './product-detail.module';
import { ProductDetailPage } from './product-detail.page';
import { initializeCatalog } from '../../../testing/initialize-catalog';

describe('ProductDetailPage', () => {
  let component: ProductDetailPage;
  let fixture: ComponentFixture<ProductDetailPage>;
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  beforeEach(async () => {
    localStorage.clear();
    params = new BehaviorSubject(convertToParamMap({ id: '1' }));

    await TestBed.configureTestingModule({
      imports: [ProductDetailPageModule, RouterModule.forRoot([])],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: params.asObservable(),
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
    vi.spyOn(TestBed.inject(ProductService), 'getByIdFromServer').mockImplementation(id =>
      of(createCatalogFixture().find(product => product.id === id)!),
    );

    fixture = TestBed.createComponent(ProductDetailPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and load the product from the route ID', () => {
    expect(component).toBeTruthy();
    expect(component.product?.id).toBe(1);
    expect(TestBed.inject(ProductService).getByIdFromServer).toHaveBeenCalledWith(1);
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

  it('shows loading until the server detail arrives', async () => {
    const response = new Subject<Product>();
    vi.mocked(TestBed.inject(ProductService).getByIdFromServer).mockReturnValue(response);
    component.loadProduct();
    await fixture.whenStable();
    expect(component.loading()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Memuat detail produk');
    const purchase = [...fixture.nativeElement.querySelectorAll('ion-button')]
      .find((element: unknown) => (element as HTMLElement).textContent?.trim() === 'Beli') as HTMLIonButtonElement;
    expect(purchase.disabled).toBe(true);
    response.next({ ...createCatalogFixture()[0], stock: 2 });
    response.complete();
    await fixture.whenStable();
    expect(component.loading()).toBe(false);
    expect(component.product?.stock).toBe(2);
  });

  it('does not display cached data as a valid product after server 404', async () => {
    vi.mocked(TestBed.inject(ProductService).getByIdFromServer)
      .mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    component.loadProduct();
    await fixture.whenStable();
    expect(component.notFound()).toBe(true);
    expect(component.product).toBeUndefined();
    expect(fixture.nativeElement.textContent).toContain('Produk tidak ditemukan');
    expect(component.loading()).toBe(false);
  });

  it('retains the cached detail on server failure and replaces it after retry', async () => {
    vi.mocked(TestBed.inject(ProductService).getByIdFromServer)
      .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 503 })))
      .mockReturnValueOnce(of({ ...createCatalogFixture()[0], name: 'Nama terbaru' }));
    component.loadProduct();
    await fixture.whenStable();
    expect(component.usingCached()).toBe(true);
    expect(component.notFound()).toBe(false);
    expect(component.product?.id).toBe(1);
    component.loadProduct();
    await fixture.whenStable();
    expect(component.usingCached()).toBe(false);
    expect(component.loadError()).toBe('');
    expect(component.product?.name).toBe('Nama terbaru');
  });

  it('uses the offline snapshot without requesting the detail endpoint', () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const get = vi.mocked(TestBed.inject(ProductService).getByIdFromServer);
    get.mockClear();
    try {
      component.loadProduct();
      expect(get).not.toHaveBeenCalled();
      expect(component.product?.id).toBe(1);
      expect(component.usingCached()).toBe(true);
      expect(component.loadError()).toContain('Mode offline');
    } finally {
      online.mockRestore();
    }
  });

  it('cancels the previous detail request when the route ID changes', () => {
    const first = new Subject<Product>();
    const second = new Subject<Product>();
    vi.mocked(TestBed.inject(ProductService).getByIdFromServer)
      .mockReturnValueOnce(first).mockReturnValueOnce(second);
    component.loadProduct();
    params.next(convertToParamMap({ id: '2' }));
    second.next(createCatalogFixture()[1]);
    second.complete();
    first.next(createCatalogFixture()[0]);
    first.complete();
    expect(component.product?.id).toBe(2);
    expect(component.loading()).toBe(false);
  });

  it('rejects an invalid route ID without calling the API', () => {
    const get = vi.mocked(TestBed.inject(ProductService).getByIdFromServer);
    get.mockClear();
    params.next(convertToParamMap({ id: 'invalid' }));
    expect(get).not.toHaveBeenCalled();
    expect(component.notFound()).toBe(true);
  });
});
