import { inject, OnDestroy, Service, signal } from '@angular/core';
import { BehaviorSubject, firstValueFrom, timeout } from 'rxjs';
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
    private readonly onOnline = () => { this.offline.set(false); void this.refresh(); };
    private readonly onOffline = () => { this.offline.set(true); };
    private readonly storageKey = 'simobile.products.v1';
    private canPersist = true;
    //seeder
    private products: Product[] = [
        {
            id: 1,
            name: 'Beras Ramos 5 kg',
            category: 'Sembako',
            purchasePrice: 68000,
            sellingPrice: 75000,
            stock: 14,
            imageUrl: 'assets/products/beras.jpg',
            sold: 18
        },
        {
            id: 2,
            name: 'Minyak Goreng 1 L',
            category: 'Sembako',
            purchasePrice: 15500,
            sellingPrice: 18000,
            stock: 22,
            imageUrl: 'assets/products/minyak.jpg',
            sold: 25
        },
        {
            id: 3,
            name: 'Gula Pasir 1 kg',
            category: 'Sembako',
            purchasePrice: 16000,
            sellingPrice: 18500,
            stock: 16,
            sold: 20
        },
        {
            id: 4,
            name: 'Mi Instan Goreng',
            category: 'Makanan',
            purchasePrice: 2800,
            sellingPrice: 3500,
            stock: 48,
            imageUrl: 'assets/products/mi.jpg',
            sold: 34
        },
        {
            id: 5,
            name: 'Teh Celup Melati',
            category: 'Minuman',
            purchasePrice: 6500,
            sellingPrice: 8000,
            stock: 10,
            sold: 9
        },
        {
            id: 6,
            name: 'Kopi Sachet',
            category: 'Minuman',
            purchasePrice: 1700,
            sellingPrice: 2500,
            stock: 0,
            sold: 28
        },
        {
            id: 7,
            name: 'Susu UHT Cokelat',
            category: 'Minuman',
            purchasePrice: 5200,
            sellingPrice: 7000,
            stock: 19,
            sold: 15
        },
        {
            id: 8,
            name: 'Biskuit Kelapa',
            category: 'Makanan',
            purchasePrice: 7500,
            sellingPrice: 9500,
            stock: 8,
            sold: 12
        },
        {
            id: 9,
            name: 'Sabun Mandi',
            category: 'Kebersihan',
            purchasePrice: 3400,
            sellingPrice: 5000,
            stock: 27,
            sold: 11
        },
        {
            id: 10,
            name: 'Pasta Gigi',
            category: 'Kebersihan',
            purchasePrice: 8200,
            sellingPrice: 11000,
            stock: 13,
            sold: 7
        },
        {
            id: 11,
            name: 'Air Mineral 600 ml',
            category: 'Minuman',
            purchasePrice: 2200,
            sellingPrice: 3500,
            stock: 36,
            sold: 31
        },
        {
            id: 12,
            name: 'Telur Ayam 1 kg',
            category: 'Sembako',
            purchasePrice: 26000,
            sellingPrice: 30000,
            stock: 6,
            sold: 16
        }
    ];
    private readonly productsSubject = new BehaviorSubject<Product[]>([]);
    readonly products$ = this.productsSubject.asObservable();

    constructor() {
        this.loadSavedProducts();
        this.publishProducts();
    }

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
        this.loading.set(true);
        this.error.set('');
        try {
            const products = await firstValueFrom(this.api.get<Product[]>('products.php').pipe(timeout(15000)));
            if (!Array.isArray(products) || !products.every(isProduct)) {
                throw new Error('Katalog server tidak valid.');
            }
            this.products = products.map(product => ({ ...product }));
            this.publishProducts();
            this.readySubject.next(true);
            await this.cacheCurrentCatalog();
        } catch {
            this.error.set('Katalog server gagal dimuat. Data terakhir tetap tersedia.');
            if (!this.destroyed) this.retryTimer = setTimeout(() => { void this.refresh(); }, 15000);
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
        await firstValueFrom(this.api.post<{ id: number }>('delete_product.php', fields).pipe(timeout(15000)));
        this.products = this.products.filter(product => product.id !== id);
        this.publishProducts();
        await this.cacheCurrentCatalog();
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
        this.products = [...this.products.filter(item => item.id !== product.id), product].sort((a, b) => a.id - b.id);
        this.publishProducts();
        await this.cacheCurrentCatalog();
        await this.refresh();
        return { ...product };
    }

    //kurangi qty stok produk
    reduceStock(id: number, quantity: number): boolean {
        const product = this.products.find(item => item.id === id);

        if (!product || product.stock < quantity) {
            return false;
        }

        product.stock -= quantity;
        product.sold += quantity;
        this.saveProducts();
        this.publishProducts();

        return true;
    }

    private loadSavedProducts(): void {
    let savedValue: string | null;

    try {
        savedValue = localStorage.getItem(this.storageKey);
    } catch {
        this.canPersist = false;
        return;
    }

    if (savedValue === null) {
        return;
    }

    let parsedValue: unknown;

    try {
        parsedValue = JSON.parse(savedValue);
    } catch {
        this.preserveInvalidData(savedValue);
        return;
    }

    if (!this.isStoredProducts(parsedValue)) {
        this.preserveInvalidData(savedValue);
        return;
    }

    this.products = parsedValue.products;
}

private isStoredProducts(
    value: unknown
): value is { version: 1; products: Product[] } {
    if (typeof value !== 'object' || value === null) {
        return false;
    }

    const storedValue = value as {
        version?: unknown;
        products?: unknown;
    };

    return (
        storedValue.version === 1 &&
        Array.isArray(storedValue.products) &&
        storedValue.products.every(isProduct)
    );
}

private preserveInvalidData(rawValue: string): void {
    try {
        const recoveryKey = `${this.storageKey}.recovery.${Date.now()}`;
        localStorage.setItem(recoveryKey, rawValue);
    } catch {
        this.canPersist = false;
    }
}

private saveProducts(): void {
    if (!this.canPersist) {
        return;
    }

    try {
        localStorage.setItem(
            this.storageKey,
            JSON.stringify({
                version: 1,
                products: this.products
            })
        );
    } catch {
        // Keep the in-memory changes without crashing the app.
    }
}

private publishProducts(): void {
    this.productsSubject.next(this.getAll());
}
}
