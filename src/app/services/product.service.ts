import { inject, OnDestroy, Service, signal } from '@angular/core';
import { BehaviorSubject, concatMap, defer, firstValueFrom, Observable, timeout } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { Product, ProductPayload, isProduct } from '../models/product.model';
import { ApiService } from './api.service';
import { CATALOG_CACHE } from './catalog-cache.token';

@Service()
export class ProductService implements OnDestroy {
    private readonly api = inject(ApiService);
    private readonly cache = inject(CATALOG_CACHE, { optional: true });
    readonly loading = signal(false);
    readonly error = signal('');
    readonly cacheError = signal('');
    readonly savedAt = signal<string | undefined>(undefined);
    readonly offline = signal(!navigator.onLine);
    private readonly readySubject = new BehaviorSubject(false);
    readonly catalogReady$ = this.readySubject.asObservable();
    private activeRefresh?: Promise<void>;
    private retryTimer?: ReturnType<typeof setTimeout>;
    private initialized = false;
    private destroyed = false;
    private revision = 0;
    private readonly mutationRevisions = new Map<number, number>();
    private readonly onOnline = () => { this.offline.set(false); void this.refresh(); };
    private readonly onOffline = () => { this.offline.set(true); };
    private products: Product[] = [];
    private readonly productsSubject = new BehaviorSubject<Product[]>([]);
    readonly products$ = this.productsSubject.asObservable();

    async initialize(): Promise<void> {
        if (this.initialized) return;
        this.initialized = true;
        this.products = [];
        this.publishProducts();
        try {
            const snapshot = await this.cache?.read();
            if (snapshot && snapshot.products.every(isProduct)) {
                this.products = snapshot.products;
                this.savedAt.set(snapshot.savedAt);
                this.publishProducts();
                this.readySubject.next(true);
            }
        } catch {
            this.cacheError.set('Cache offline belum dapat dibaca.');
        }
        window.addEventListener('online', this.onOnline);
        window.addEventListener('offline', this.onOffline);
        await this.refresh();
    }

    refresh(): Promise<void> {
        if (this.activeRefresh) return this.activeRefresh;
        this.activeRefresh = this.fetchCatalog().finally(() => { this.activeRefresh = undefined; });
        return this.activeRefresh;
    }

    private async fetchCatalog(): Promise<void> {
        clearTimeout(this.retryTimer);
        this.offline.set(!navigator.onLine);
        if (this.destroyed || !navigator.onLine) return;
        const revision = this.revision;
        this.loading.set(true);
        this.error.set('');
        try {
            const products = await firstValueFrom(this.api.get<Product[]>('products.php').pipe(timeout(15000)));
            if (!Array.isArray(products) || !products.every(isProduct)) {
                throw new Error('Katalog server tidak valid.');
            }
            if (revision !== this.revision) return;
            this.products = products.map(product => ({ ...product }));
            this.publishProducts();
            this.readySubject.next(true);
            await this.cacheCurrentCatalog();
        } catch {
            if (revision === this.revision) {
                this.error.set('Katalog server gagal dimuat. Data terakhir tetap tersedia.');
                if (!this.destroyed) this.retryTimer = setTimeout(() => { void this.refresh(); }, 15000);
            }
        } finally {
            this.loading.set(false);
        }
    }

    ngOnDestroy(): void {
        this.destroyed = true;
        clearTimeout(this.retryTimer);
        window.removeEventListener('online', this.onOnline);
        window.removeEventListener('offline', this.onOffline);
    }

    private async cacheCurrentCatalog(): Promise<void> {
        if (!this.readySubject.value) return;
        const savedAt = new Date().toISOString();
        try {
            await this.cache?.replace({ version: 1, savedAt, products: this.getAll() });
            this.savedAt.set(savedAt);
            this.cacheError.set('');
        } catch {
            this.cacheError.set('Katalog berhasil dimuat, tetapi cache offline gagal disimpan.');
        }
    }

    async deleteFromApi(id: number): Promise<void> {
        if (!navigator.onLine) throw new Error('Hubungkan perangkat ke internet untuk menghapus produk.');
        const fields = new URLSearchParams();
        fields.set('id', String(id));
        const result = await firstValueFrom(this.api.post<{ id: number }>('delete_product.php', fields).pipe(timeout(15000)));
        if (result.id !== id) throw new Error('Respons hapus produk tidak valid.');
        this.revision++;
        this.mutationRevisions.set(id, this.revision);
        this.products = this.products.filter(product => product.id !== id);
        this.publishProducts();
        await this.cacheCurrentCatalog();
        await this.refreshAfterMutation();
    }

    private async refreshAfterMutation(): Promise<void> {
        await this.activeRefresh;
        await this.refresh();
    }

    //get all produk
    getAll(): Product[] {
        return this.products.map(product => ({ ...product }));
    }

    //search produk by id
    getById(id: number): Product | undefined {
        const product = this.products.find(item => item.id === id);

        return product ? { ...product } : undefined;
    }

    getByIdFromServer(id: number): Observable<Product> {
        return defer(() => {
            const mutation = this.mutationRevisions.get(id);
            return this.api.get<unknown>('product_detail.php', { id }).pipe(
            timeout(15000),
            concatMap(async value => {
                if (!isProduct(value) || value.id !== id) {
                    throw new Error('Respons detail produk tidak valid.');
                }
                if (mutation !== this.mutationRevisions.get(id)) {
                    const current = this.getById(id);
                    if (current) return current;
                    throw new HttpErrorResponse({ status: 404, error: { message: 'Produk sudah dihapus.' } });
                }
                // Keep cart prices/stock and the offline snapshot consistent with the detail.
                this.revision++;
                this.products = [...this.products.filter(product => product.id !== id), { ...value }]
                    .sort((first, second) => first.id - second.id);
                this.publishProducts();
                await this.cacheCurrentCatalog();
                return { ...value };
            }),
            );
        });
    }

    //get total produk yg avail
    getTotalProducts(): number {
        return this.products.length;
    }

    getAvailableProductsCount(): number {
        return this.products.filter(product => product.stock > 0).length;
    }

    //get bestseller produk
    getBestSeller(): Product | undefined {
        return this.getTopSelling(1)[0];
    }

    getTopSelling(limit = 3): Product[] {
        return [...this.products]
            .sort((first, second) => second.sold - first.sold)
            .slice(0, Math.max(0, limit))
            .map(product => ({ ...product }));
    }

    //tambah produk
    add(payload: ProductPayload): Promise<Product> {
        return this.saveToServer('new_product.php', payload);
    }

    //update or edit produk
    update(id: number, payload: ProductPayload): Promise<Product> {
        return this.saveToServer('update_product.php', payload, id);
    }

    private async saveToServer(endpoint: string, payload: ProductPayload, id?: number): Promise<Product> {
        if (!navigator.onLine) throw new Error('Hubungkan perangkat ke internet untuk menyimpan produk.');
        const fields = new URLSearchParams();
        Object.entries(payload).forEach(([key, value]) => fields.set(key, String(value ?? '')));
        if (id !== undefined) fields.set('id', String(id));
        const product = await firstValueFrom(this.api.post<Product>(endpoint, fields).pipe(timeout(15000)));
        if (!isProduct(product)) throw new Error('Respons produk server tidak valid.');
        this.revision++;
        this.mutationRevisions.set(product.id, this.revision);
        this.products = [...this.products.filter(item => item.id !== product.id), product].sort((a, b) => a.id - b.id);
        this.publishProducts();
        await this.cacheCurrentCatalog();
        await this.refreshAfterMutation();
        return { ...product };
    }

    private publishProducts(): void {
        this.productsSubject.next(this.getAll());
    }
}
