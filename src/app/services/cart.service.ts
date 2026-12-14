import { inject, OnDestroy, Service } from '@angular/core';
import { BehaviorSubject, combineLatest, distinctUntilChanged, Subscription } from 'rxjs';
import { CartItem } from '../models/cart-item.model';
import { Product } from '../models/product.model';
import { ProductService } from './product.service';

export type CartCatalogPhase = 'unavailable' | 'ready';
export type CartDraftIssueReason =
  | 'missing'
  | 'out-of-stock'
  | 'quantity-exceeds-stock';

export interface CartDraftIssue {
  productId: number;
  quantity: number;
  reason: CartDraftIssueReason;
  productName?: string;
  availableStock?: number;
}

export interface CartDraftStatus {
  phase: CartCatalogPhase;
  pendingItemCount: number;
  issues: CartDraftIssue[];
}

export interface CheckoutAttempt {
  requestId: string;
  branchId: number;
  items: CartItem[];
}

@Service()
export class CartService implements OnDestroy {
  private readonly productService = inject(ProductService);
  private readonly storageKey = 'simobile-cart.v1';
  private readonly quantities = new Map<number, number>();
  private readonly itemsSubject = new BehaviorSubject<CartItem[]>([]);
  private readonly itemCountSubject = new BehaviorSubject<number>(0);
  private catalogPhase: CartCatalogPhase = 'unavailable';
  private draftIssues: CartDraftIssue[] = [];
  private checkoutAttempt?: CheckoutAttempt;
  private readonly catalogSubscription: Subscription;

  readonly items$ = this.itemsSubject.asObservable();
  readonly itemCount$ = this.itemCountSubject
    .asObservable()
    .pipe(distinctUntilChanged());

  constructor() {
    this.loadQuantities();
    this.catalogSubscription = combineLatest([
      this.productService.catalogReady$,
      this.productService.products$,
    ]).subscribe(([ready]) => {
      this.catalogPhase = ready ? 'ready' : 'unavailable';
      this.publishItems();
    });
  }

  ngOnDestroy(): void {
    this.catalogSubscription.unsubscribe();
  }

  getItems(): CartItem[] {
    if (this.catalogPhase === 'unavailable') {
      this.draftIssues = [];
      return [];
    }

    const items: CartItem[] = [];
    const issues: CartDraftIssue[] = [];

    for (const [productId, quantity] of this.quantities) {
      const product = this.productService.getById(productId);

      if (!product) {
        issues.push({ productId, quantity, reason: 'missing' });
        continue;
      }

      if (product.stock <= 0) {
        issues.push({
          productId,
          quantity,
          reason: 'out-of-stock',
          productName: product.name,
          availableStock: product.stock,
        });
      } else if (quantity > product.stock) {
        issues.push({
          productId,
          quantity,
          reason: 'quantity-exceeds-stock',
          productName: product.name,
          availableStock: product.stock,
        });
      }

      items.push(this.toCartItem(product, quantity));
    }

    this.draftIssues = issues;
    return items;
  }

  add(productId: number): CartItem {
    const item = this.setQuantity(
      productId,
      (this.quantities.get(productId) ?? 0) + 1,
    );

    if (!item) {
      throw new Error('Cart item gagal ditambahkan.');
    }

    return item;
  }

  setQuantity(productId: number, quantity: number): CartItem | undefined {
    this.assertDraftEditable();
    this.assertProductId(productId);
    this.assertValidQuantity(quantity);

    if (quantity === 0) {
      this.quantities.delete(productId);
      this.persistQuantities();
      this.publishItems();
      return undefined;
    }

    const product = this.getProduct(productId);
    const availableStock = this.getAvailableStock(product);

    if (quantity > availableStock) {
      throw new RangeError(
        `Quantity ${quantity} melebihi stok ${availableStock} untuk produk "${product.name}".`,
      );
    }

    this.quantities.set(productId, quantity);
    this.persistQuantities();
    this.publishItems();
    return this.toCartItem(product, quantity);
  }

  remove(productId: number): boolean {
    this.assertDraftEditable();
    this.assertProductId(productId);
    const removed = this.quantities.delete(productId);

    if (removed) {
      this.persistQuantities();
      this.publishItems();
    }

    return removed;
  }

  getTotal(): number {
    return this.getItems().reduce((total, item) => total + item.subtotal, 0);
  }

  getItemCount(): number {
    return [...this.quantities.values()].reduce(
      (total, quantity) => total + quantity,
      0,
    );
  }

  clear(): void {
    this.assertDraftEditable();
    this.quantities.clear();
    this.persistQuantities();
    this.publishItems();
  }

  getPendingCheckout(): CheckoutAttempt | undefined {
    const attempt = this.checkoutAttempt;
    return attempt && {
      ...attempt,
      items: attempt.items.map(item => ({ ...item, product: { ...item.product } })),
    };
  }

  private assertDraftEditable(): void {
    if (this.checkoutAttempt) {
      throw new Error('Checkout sedang menunggu konfirmasi. Coba ulang checkout sebelum mengubah keranjang.');
    }
  }

  prepareCheckout(items: CartItem[], branchId: number): CheckoutAttempt {
    if (this.checkoutAttempt) {
      return this.getPendingCheckout()!;
    }

    this.checkoutAttempt = {
      requestId: globalThis.crypto.randomUUID(),
      branchId,
      items: items.map(item => ({ ...item, product: { ...item.product } })),
    };
    try {
      this.persistQuantities(true);
    } catch {
      this.checkoutAttempt = undefined;
      throw new Error('Upaya checkout gagal disimpan. Aktifkan penyimpanan browser lalu coba lagi.');
    }
    return this.getPendingCheckout()!;
  }

  rejectCheckout(): void {
    const attempt = this.checkoutAttempt;
    this.checkoutAttempt = undefined;
    try {
      this.persistQuantities(true);
    } catch (error) {
      this.checkoutAttempt = attempt;
      throw error;
    }
  }

  completeCheckout(): void {
    const quantities = new Map(this.quantities);
    const attempt = this.checkoutAttempt;
    this.quantities.clear();
    this.checkoutAttempt = undefined;
    try {
      this.persistQuantities(true);
    } catch (error) {
      this.checkoutAttempt = attempt;
      quantities.forEach((quantity, id) => this.quantities.set(id, quantity));
      throw error;
    }
    this.publishItems();
  }

  markCatalogUnavailable(): void {
    this.catalogPhase = 'unavailable';
    this.draftIssues = [];
    this.publishItems();
  }

  reconcileCatalog(): CartDraftStatus {
    this.catalogPhase = 'ready';
    this.publishItems();
    return this.getDraftStatus();
  }

  getDraftStatus(): CartDraftStatus {
    this.getItems();
    return {
      phase: this.catalogPhase,
      pendingItemCount: this.getItemCount(),
      issues: this.draftIssues.map((issue) => ({ ...issue })),
    };
  }

  getDraftIssueMessage(issue: CartDraftIssue): string {
    switch (issue.reason) {
      case 'missing':
        return `Produk ID ${issue.productId} sudah tidak tersedia di katalog.`;
      case 'out-of-stock':
        return `${issue.productName ?? `Produk ID ${issue.productId}`} sedang habis.`;
      case 'quantity-exceeds-stock':
        return `${issue.productName ?? `Produk ID ${issue.productId}`} tersisa ${issue.availableStock ?? 0}.`;
    }
  }

  private getProduct(productId: number): Product {
    this.assertProductId(productId);
    const product = this.productService.getById(productId);

    if (!product) {
      throw new Error(`Produk dengan ID ${productId} tidak ditemukan.`);
    }

    return product;
  }

  private getAvailableStock(product: Product): number {
    if (
      !Number.isFinite(product.stock) ||
      !Number.isInteger(product.stock) ||
      product.stock < 0
    ) {
      throw new RangeError(`Stok produk "${product.name}" tidak valid.`);
    }

    return product.stock;
  }

  private assertProductId(productId: number): void {
    if (!Number.isSafeInteger(productId) || productId <= 0) {
      throw new TypeError('Product ID harus berupa bilangan bulat yang valid.');
    }
  }

  private assertValidQuantity(quantity: number): void {
    if (
      !Number.isFinite(quantity) ||
      !Number.isSafeInteger(quantity) ||
      quantity < 0
    ) {
      throw new RangeError(
        'Quantity harus berupa bilangan bulat, tidak negatif, dan finite.',
      );
    }
  }

  private toCartItem(product: Product, quantity: number): CartItem {
    return {
      product: { ...product },
      quantity,
      subtotal: product.sellingPrice * quantity,
    };
  }

  private publishItems(): void {
    this.itemsSubject.next(this.getItems());
    this.itemCountSubject.next(this.getItemCount());
  }

  private loadQuantities(): void {
    try {
      const rawValue = localStorage.getItem(this.storageKey);

      if (!rawValue) {
        return;
      }

      const parsedDraft = this.readStoredDraft(JSON.parse(rawValue) as unknown);

      for (const [productId, quantity] of parsedDraft.quantities) {
        this.quantities.set(productId, quantity);
      }

      if (parsedDraft.shouldMigrate) {
        this.persistQuantities();
      }
    } catch {
      this.quantities.clear();
    }
  }

  private readStoredDraft(value: unknown): {
    quantities: Map<number, number>;
    shouldMigrate: boolean;
  } {
    if (typeof value !== 'object' || value === null) {
      return { quantities: new Map(), shouldMigrate: false };
    }

    const storedDraft = value as {
      version?: unknown;
      quantities?: unknown;
      items?: unknown;
    };

    if (storedDraft.version === 1 && Array.isArray(storedDraft.quantities)) {
      return {
        quantities: this.readQuantityEntries(storedDraft.quantities),
        shouldMigrate: true,
      };
    }

    if ((storedDraft.version === 2 || storedDraft.version === 3) && Array.isArray(storedDraft.items)) {
      const attempt = (value as { checkoutAttempt?: CheckoutAttempt }).checkoutAttempt;
      if (storedDraft.version === 3 && attempt &&
          typeof attempt.requestId === 'string' && attempt.requestId.length > 0 &&
          Number.isSafeInteger(attempt.branchId) && attempt.branchId > 0 &&
          Array.isArray(attempt.items) && attempt.items.length > 0 &&
          attempt.items.every(item => item && Number.isSafeInteger(item.product?.id) &&
            item.product.id > 0 && Number.isSafeInteger(item.quantity) && item.quantity > 0)) {
        this.checkoutAttempt = attempt;
      }
      return {
        quantities: this.readQuantityEntries(
          storedDraft.items.map((item) => {
            if (typeof item !== 'object' || item === null) {
              return [];
            }

            const draftItem = item as {
              productId?: unknown;
              quantity?: unknown;
            };
            return [draftItem.productId, draftItem.quantity];
          }),
        ),
        shouldMigrate: false,
      };
    }

    return { quantities: new Map(), shouldMigrate: false };
  }

  private readQuantityEntries(entries: unknown[]): Map<number, number> {
    const quantities = new Map<number, number>();

    for (const entry of entries) {
      if (
        !Array.isArray(entry) ||
        entry.length !== 2 ||
        !Number.isSafeInteger(entry[0]) ||
        !Number.isSafeInteger(entry[1]) ||
        entry[0] <= 0 ||
        entry[1] <= 0
      ) {
        continue;
      }

      quantities.set(entry[0], entry[1]);
    }

    return quantities;
  }

  private persistQuantities(required = false): void {
    try {
      if (this.quantities.size === 0 && !this.checkoutAttempt) {
        localStorage.removeItem(this.storageKey);
        return;
      }

      localStorage.setItem(
        this.storageKey,
        JSON.stringify({
          version: 3,
          checkoutAttempt: this.checkoutAttempt,
          items: [...this.quantities.entries()].map(
            ([productId, quantity]) => ({ productId, quantity }),
          ),
        }),
      );
    } catch (error) {
      if (required) {
        throw error;
      }
      // Cart tetap berfungsi di memori bila Local Storage tidak tersedia.
    }
  }
}
